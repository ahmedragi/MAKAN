/**
 * Payment controller logic tests.
 * Tests the resolveStatuses helper and the initiate endpoint guard.
 */

require('dotenv').config();
process.env.PAYMOB_HMAC_SECRET = 'test-hmac-secret';

// Never call Paymob from tests; everything else in the service is real
jest.mock('../src/lib/paymob.service', () => ({
  ...jest.requireActual('../src/lib/paymob.service'),
  createIntention: jest.fn(),
}));

const request = require('supertest');
const app     = require('../src/index');
const prisma  = require('../src/lib/prisma');
const bcrypt  = require('bcryptjs');
const crypto  = require('crypto');
const paymob  = require('../src/lib/paymob.service');
const { releaseStaleHolds } = require('../src/lib/bookingRules');

async function createUser(overrides = {}) {
  return prisma.user.create({
    data: {
      name:         overrides.name  ?? 'Pay User',
      email:        overrides.email ?? `paytest_${Date.now()}@smartstay.test`,
      passwordHash: await bcrypt.hash('password123', 10),
      role:         overrides.role  ?? 'GUEST',
    },
  });
}

async function loginUser(email) {
  const res = await request(app).post('/api/auth/login').send({ email, password: 'password123' });
  return res.body.token;
}

const sign = (txn) =>
  crypto.createHmac('sha512', process.env.PAYMOB_HMAC_SECRET).update(paymob.hmacString(txn)).digest('hex');

function sendWebhook(txn) {
  return request(app)
    .post(`/api/webhooks/paymob?hmac=${sign(txn)}`)
    .set('Content-Type', 'application/json')
    .send(JSON.stringify({ type: 'TRANSACTION', obj: txn }));
}

let testUserIds     = [];
let testPropertyIds = [];
let testBookingIds  = [];

afterAll(async () => {
  await prisma.payment.deleteMany({ where: { bookingId: { in: testBookingIds } } });
  await prisma.booking.deleteMany({ where: { id: { in: testBookingIds } } });
  await prisma.property.deleteMany({ where: { id: { in: testPropertyIds } } });
  await prisma.user.deleteMany({ where: { id: { in: testUserIds } } });
  await prisma.$disconnect();
});

// ── resolveStatuses helper (tested via webhook) ────────────

describe('HMAC webhook', () => {
  test('rejects webhook with missing HMAC', async () => {
    const res = await request(app)
      .post('/api/webhooks/paymob')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ type: 'TRANSACTION', obj: {} }));
    expect(res.status).toBe(401);
  });

  test('rejects webhook with wrong HMAC', async () => {
    const body = JSON.stringify({ type: 'TRANSACTION', obj: {} });
    const res = await request(app)
      .post('/api/webhooks/paymob?hmac=BADHMACSIGNATURE')
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.from(body));
    expect(res.status).toBe(401);
  });

  test('accepts webhook with correct HMAC and ignores unknown order', async () => {
    const body = JSON.stringify({
      type: 'TRANSACTION',
      obj: { success: true, pending: false, order: { id: 'nonexistent_order_999' } },
    });
    const hmac = sign(JSON.parse(body).obj);

    const res = await request(app)
      .post(`/api/webhooks/paymob?hmac=${hmac}`)
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.from(body));

    // Should be 200 (received=true, unknown order gracefully ignored)
    expect(res.status).toBe(200);
    expect(res.body.received).toBe(true);
  });
});

// ── Initiate payment guards ────────────────────────────────

describe('POST /api/payments/initiate', () => {
  let guestToken, guest2Token;
  let bookingId;

  beforeAll(async () => {
    const guest  = await createUser({ email: `pg_${Date.now()}@t.com` });
    const guest2 = await createUser({ email: `pg2_${Date.now()}@t.com` });
    const host   = await createUser({ email: `ph_${Date.now()}@t.com`, role: 'HOST' });
    testUserIds.push(guest.id, guest2.id, host.id);

    const prop = await prisma.property.create({
      data: {
        hostId: host.id, title: 'Pay Test Property', description: 'test',
        location: 'Test', pricePerNight: 500, amenities: [], photos: [],
      },
    });
    testPropertyIds.push(prop.id);

    guestToken  = await loginUser(guest.email);
    guest2Token = await loginUser(guest2.email);

    const bRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ propertyId: prop.id, checkIn: '2032-03-01', checkOut: '2032-03-04' });
    bookingId = bRes.body.booking.id;
    testBookingIds.push(bookingId);
  });

  test('rejects unauthenticated request', async () => {
    const res = await request(app).post('/api/payments/initiate').send({ bookingId });
    expect(res.status).toBe(401);
  });

  test('rejects payment by a different guest', async () => {
    const res = await request(app)
      .post('/api/payments/initiate')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({ bookingId });
    expect(res.status).toBe(403);
  });

  test('rejects payment for missing bookingId', async () => {
    const res = await request(app)
      .post('/api/payments/initiate')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({});
    expect(res.status).toBe(400);
  });
});

// ── Signature ──────────────────────────────────────────────

test('signs the fields in Paymob\'s documented example', () => {
  const txn = {
    amount_cents: 100000, created_at: '2024-06-13T11:33:44.592345', currency: 'EGP',
    error_occured: false, has_parent_transaction: false, id: 192036465, integration_id: 4097558,
    is_3d_secure: true, is_auth: false, is_capture: false, is_refunded: false,
    is_standalone_payment: true, is_voided: false, order: { id: 217503754 }, owner: 302852,
    pending: false, source_data: { pan: '2346', sub_type: 'MasterCard', type: 'card' }, success: true,
  };
  expect(paymob.hmacString(txn)).toBe(
    '1000002024-06-13T11:33:44.592345EGPfalsefalse1920364654097558truefalsefalsefalsetruefalse217503754302852false2346MasterCardcardtrue'
  );
});

// ── Full payment lifecycle ─────────────────────────────────

describe('payment lifecycle', () => {
  let guest, other, host, propertyId, month = 0, orders = 0;
  let errorLog;

  beforeAll(async () => {
    const make = async (tag, role) => {
      const user = await createUser({ email: `life_${tag}_${Date.now()}@t.com`, role });
      testUserIds.push(user.id);
      return { id: user.id, token: await loginUser(user.email) };
    };
    guest = await make('guest'); other = await make('other'); host = await make('host', 'HOST');
    const prop = await prisma.property.create({
      data: { hostId: host.id, title: 'Lifecycle', description: 't', location: 'Cairo', pricePerNight: 500, amenities: [], photos: [] },
    });
    propertyId = prop.id;
    testPropertyIds.push(prop.id);
  });

  beforeEach(() => {
    month += 1; // every test gets its own dates
    errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
    paymob.createIntention.mockReset().mockImplementation(async ({ bookingId }) => {
      const n = `${Date.now()}${++orders}`;
      return { paymobOrderId: n, intentionId: `pi_${n}`, clientSecret: 's', redirectUrl: 'https://pay.test', bookingId };
    });
  });
  afterEach(() => errorLog.mockRestore());

  const as = (user, method, url, body) =>
    request(app)[method](url).set('Authorization', `Bearer ${user.token}`).send(body);

  async function book(user = guest) {
    const mm = String(month).padStart(2, '0');
    const res = await as(user, 'post', '/api/bookings', { propertyId, checkIn: `2033-${mm}-10`, checkOut: `2033-${mm}-12` });
    testBookingIds.push(res.body.booking.id);
    return res.body.booking.id;
  }
  const pay    = (id, user = guest) => as(user, 'post', '/api/payments/initiate', { bookingId: id });
  const cancel = (id, user = guest) => as(user, 'patch', `/api/bookings/${id}/status`, { status: 'EXPIRED' });
  const load   = (id) => prisma.booking.findUnique({ where: { id }, include: { payment: true } });
  const age    = (id, minutes) =>
    prisma.$executeRaw`UPDATE bookings SET updated_at = (now() at time zone 'utc') - ${minutes} * interval '1 minute' WHERE id = ${id}`;
  async function txnFor(id, overrides = {}) {
    const { payment } = await load(id);
    return {
      id: 1, amount_cents: 100000, currency: 'EGP', success: true, pending: false,
      order: { id: payment.paymobOrderId, merchant_order_id: `${id}_1` }, source_data: { type: 'card' }, ...overrides,
    };
  }
  const needsReview = () => errorLog.mock.calls.some(([m]) => String(m).includes('PAYMENT NEEDS REVIEW'));

  test('a paid booking is confirmed, and a repeat or late decline changes nothing', async () => {
    const id = await book();
    expect((await pay(id)).status).toBe(200);
    expect((await load(id)).status).toBe('PAYMENT_PROCESSING');
    const txn = await txnFor(id);
    expect((await sendWebhook(txn)).status).toBe(200);
    await sendWebhook(txn);
    await sendWebhook({ ...txn, success: false });
    const after = await load(id);
    expect([after.status, after.payment.status, after.payment.method]).toEqual(['CONFIRMED', 'PAID', 'card']);
    expect(needsReview()).toBe(false);
  });

  test('simultaneous duplicate notifications are handled once', async () => {
    const id = await book();
    await pay(id);
    const txn = await txnFor(id);
    const all = await Promise.all([sendWebhook(txn), sendWebhook(txn), sendWebhook(txn)]);
    expect(all.map(r => r.status)).toEqual([200, 200, 200]);
    expect((await load(id)).status).toBe('CONFIRMED');
    expect(needsReview()).toBe(false);
  });

  test('a tampered notification is rejected', async () => {
    const id = await book();
    await pay(id);
    const txn = await txnFor(id, { success: false });
    const res = await request(app).post(`/api/webhooks/paymob?hmac=${sign(txn)}`)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ type: 'TRANSACTION', obj: { ...txn, success: true } }));
    expect(res.status).toBe(401);
    expect((await load(id)).status).toBe('PAYMENT_PROCESSING');
  });

  test('guest can retry after abandoning or being declined', async () => {
    const id = await book();
    await pay(id);
    await sendWebhook(await txnFor(id, { success: false }));
    expect((await load(id)).payment.status).toBe('FAILED');
    expect((await pay(id)).status).toBe(200);
    expect((await load(id)).payment.status).toBe('PROCESSING');
    await sendWebhook(await txnFor(id));
    expect((await load(id)).status).toBe('CONFIRMED');
    expect((await pay(id)).status).toBe(409);
  });

  test('paying in an earlier checkout tab still confirms; paying both is flagged', async () => {
    const id = await book();
    await pay(id);
    const first = await txnFor(id);
    await pay(id);
    const second = await txnFor(id);
    expect(second.order.id).not.toBe(first.order.id);
    await sendWebhook(first);
    expect((await load(id)).status).toBe('CONFIRMED');
    expect(needsReview()).toBe(false);
    await sendWebhook(second);
    expect(needsReview()).toBe(true);
  });

  test('guest can cancel after starting payment; money arriving later is flagged', async () => {
    const id = await book();
    await pay(id);
    expect((await cancel(id)).status).toBe(200);
    await sendWebhook(await txnFor(id));
    const after = await load(id);
    expect([after.status, after.payment.status]).toEqual(['EXPIRED', 'PAID']);
    expect(needsReview()).toBe(true);
  });

  test('dates are held during payment and released after the hold ends', async () => {
    const id = await book();
    await pay(id);
    const rival = await book(other);
    const blocked = await pay(rival, other);
    expect(blocked.status).toBe(409);
    expect(paymob.createIntention).toHaveBeenCalledTimes(1);

    await age(id, 61);
    expect((await pay(rival, other)).status).toBe(200);
    expect((await load(id)).status).toBe('PENDING');

    // The first guest pays late, once the dates belong to someone else
    await sendWebhook(await txnFor(rival));
    await sendWebhook(await txnFor(id));
    expect((await load(rival)).status).toBe('CONFIRMED');
    const late = await load(id);
    expect([late.status, late.payment.status]).toEqual(['EXPIRED', 'PAID']);
    expect(needsReview()).toBe(true);
  });

  test('a pending kiosk payment keeps its hold for longer', async () => {
    const id = await book();
    await pay(id);
    await sendWebhook(await txnFor(id, { success: false, pending: true, source_data: { type: 'AGGREGATOR' } }));
    await age(id, 120);
    await releaseStaleHolds();
    expect((await load(id)).status).toBe('PAYMENT_PROCESSING');
    await age(id, 24 * 60 + 1);
    await releaseStaleHolds();
    expect((await load(id)).status).toBe('PENDING');
  });

  test('wrong amount does not confirm', async () => {
    const id = await book();
    await pay(id);
    await sendWebhook(await txnFor(id, { amount_cents: 100 }));
    expect((await load(id)).status).toBe('PAYMENT_PROCESSING');
    expect(needsReview()).toBe(true);
  });

  test('a Paymob outage gives a clear error and frees the dates', async () => {
    const id = await book();
    paymob.createIntention.mockRejectedValueOnce(Object.assign(new Error('Request failed'), { status: 401 }));
    const res = await pay(id);
    expect(res.status).toBe(502);
    expect((await load(id)).status).toBe('PENDING');
  });

  test('nobody can confirm a booking by hand', async () => {
    const id = await book();
    for (const status of ['PAYMENT_PROCESSING', 'CONFIRMED']) {
      expect((await as(host,  'patch', `/api/bookings/${id}/status`, { status })).status).toBe(403);
      expect((await as(guest, 'patch', `/api/bookings/${id}/status`, { status })).status).toBe(403);
    }
    await pay(id);
    expect((await cancel(id, host)).status).toBe(422);
  });

  test('only the guest can look up a booking by order', async () => {
    const id = await book();
    await pay(id);
    const { payment } = await load(id);
    const url = `/api/payments/by-order/${payment.paymobOrderId}`;
    expect((await as(guest, 'get', url)).body.bookingId).toBe(id);
    expect((await as(other, 'get', url)).status).toBe(404);
  });
});

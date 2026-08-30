/**
 * Payment controller logic tests.
 * Tests the resolveStatuses helper and the initiate endpoint guard.
 */

require('dotenv').config();
const request = require('supertest');
const app     = require('../src/index');
const prisma  = require('../src/lib/prisma');
const bcrypt  = require('bcryptjs');
const crypto  = require('crypto');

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
    const hmac = crypto
      .createHmac('sha512', process.env.PAYMOB_HMAC_SECRET)
      .update(body)
      .digest('hex')
      .toUpperCase();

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

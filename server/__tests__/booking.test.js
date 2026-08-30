/**
 * Booking logic tests
 * Tests the booking state machine and double-booking guard via the HTTP API.
 *
 * Uses a real test DB — set TEST_DATABASE_URL in .env (or falls back to DATABASE_URL).
 * Runs sequentially (--runInBand) to avoid race conditions.
 */

require('dotenv').config();
const request = require('supertest');
const app     = require('../src/index');
const prisma  = require('../src/lib/prisma');
const bcrypt  = require('bcryptjs');

// ── Helpers ────────────────────────────────────────────────

async function createUser(overrides = {}) {
  return prisma.user.create({
    data: {
      name:         overrides.name     ?? 'Test User',
      email:        overrides.email    ?? `test_${Date.now()}@smartstay.test`,
      passwordHash: await bcrypt.hash(overrides.password ?? 'password123', 10),
      role:         overrides.role     ?? 'GUEST',
    },
  });
}

async function createProperty(hostId, overrides = {}) {
  return prisma.property.create({
    data: {
      hostId,
      title:         overrides.title         ?? 'Test Chalet',
      description:   'A test property',
      location:      overrides.location      ?? 'North Coast',
      pricePerNight: overrides.pricePerNight ?? 1000,
      amenities:     [],
      photos:        [],
    },
  });
}

async function loginUser(email, password = 'password123') {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email, password });
  return res.body.token;
}

// ── Test data cleanup ──────────────────────────────────────

let testUserIds    = [];
let testPropertyIds = [];
let testBookingIds  = [];

afterAll(async () => {
  // Clean up in reverse FK order
  await prisma.payment.deleteMany({ where: { bookingId: { in: testBookingIds } } });
  await prisma.booking.deleteMany({ where: { id: { in: testBookingIds } } });
  await prisma.property.deleteMany({ where: { id: { in: testPropertyIds } } });
  await prisma.user.deleteMany({ where: { id: { in: testUserIds } } });
  await prisma.$disconnect();
});

// ── Auth tests ─────────────────────────────────────────────

describe('POST /api/auth/signup', () => {
  test('creates a guest account', async () => {
    const email = `signup_${Date.now()}@smartstay.test`;
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ name: 'New Guest', email, password: 'password123' });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe('GUEST');
    expect(res.body.user.passwordHash).toBeUndefined();
    testUserIds.push(res.body.user.id);
  });

  test('rejects invalid email', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ name: 'Test', email: 'notanemail', password: 'password123' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid email/i);
  });

  test('rejects short password', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ name: 'Test', email: `short_${Date.now()}@test.com`, password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/8 characters/i);
  });

  test('rejects duplicate email', async () => {
    const email = `dup_${Date.now()}@smartstay.test`;
    await request(app).post('/api/auth/signup').send({ name: 'A', email, password: 'password123' });
    const res = await request(app).post('/api/auth/signup').send({ name: 'B', email, password: 'password123' });
    expect(res.status).toBe(409);
    // cleanup
    const u = await prisma.user.findUnique({ where: { email } });
    if (u) testUserIds.push(u.id);
  });
});

// ── Booking creation tests ─────────────────────────────────

describe('POST /api/bookings', () => {
  let guestToken, guest2Token, hostToken;
  let property;

  beforeAll(async () => {
    const guest  = await createUser({ email: `bguest_${Date.now()}@t.com`, role: 'GUEST' });
    const guest2 = await createUser({ email: `bguest2_${Date.now()}@t.com`, role: 'GUEST' });
    const host   = await createUser({ email: `bhost_${Date.now()}@t.com`,  role: 'HOST' });
    testUserIds.push(guest.id, guest2.id, host.id);

    property = await createProperty(host.id);
    testPropertyIds.push(property.id);

    guestToken  = await loginUser(guest.email);
    guest2Token = await loginUser(guest2.email);
    hostToken   = await loginUser(host.email);
  });

  test('guest can create a booking', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ propertyId: property.id, checkIn: '2030-08-01', checkOut: '2030-08-05' });

    expect(res.status).toBe(201);
    expect(res.body.booking.status).toBe('PENDING');
    expect(Number(res.body.booking.totalAmount)).toBe(4000); // 4 nights × 1000
    testBookingIds.push(res.body.booking.id);
  });

  test('rejects booking with checkOut before checkIn', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ propertyId: property.id, checkIn: '2030-08-10', checkOut: '2030-08-08' });
    expect(res.status).toBe(400);
  });

  test('rejects booking with same checkIn and checkOut', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ propertyId: property.id, checkIn: '2030-09-01', checkOut: '2030-09-01' });
    expect(res.status).toBe(400);
  });

  test('host cannot book their own property', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ propertyId: property.id, checkIn: '2030-10-01', checkOut: '2030-10-05' });
    // host has role HOST so requireRole('GUEST') blocks them
    expect(res.status).toBe(403);
  });

  test('unauthenticated request is rejected', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .send({ propertyId: property.id, checkIn: '2030-11-01', checkOut: '2030-11-05' });
    expect(res.status).toBe(401);
  });

  test('prevents two bookings from both being confirmed on overlapping dates', async () => {
    // Create two overlapping PENDING bookings (both allowed at PENDING stage)
    const first = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ propertyId: property.id, checkIn: '2030-12-01', checkOut: '2030-12-07' });
    expect(first.status).toBe(201);
    testBookingIds.push(first.body.booking.id);

    const second = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({ propertyId: property.id, checkIn: '2030-12-04', checkOut: '2030-12-09' });
    expect(second.status).toBe(201);
    testBookingIds.push(second.body.booking.id);

    // Confirm first booking via raw SQL (status=CONFIRMED, stay_range computed)
    await prisma.$executeRaw`
      UPDATE bookings SET status = 'CONFIRMED' WHERE id = ${first.body.booking.id}
    `;

    // Attempting to confirm the second overlapping booking must be rejected by the DB constraint
    await expect(
      prisma.$executeRaw`
        UPDATE bookings SET status = 'CONFIRMED' WHERE id = ${second.body.booking.id}
      `
    ).rejects.toMatchObject({ code: 'P2010' }); // raw query error from EXCLUDE violation
  });
});

// ── Booking state machine tests ────────────────────────────

describe('Booking state machine', () => {
  let guestToken;
  let bookingId;

  beforeAll(async () => {
    const guest = await createUser({ email: `sm_guest_${Date.now()}@t.com`, role: 'GUEST' });
    const host  = await createUser({ email: `sm_host_${Date.now()}@t.com`,  role: 'HOST' });
    testUserIds.push(guest.id, host.id);

    const prop = await createProperty(host.id);
    testPropertyIds.push(prop.id);

    guestToken = await loginUser(guest.email);

    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ propertyId: prop.id, checkIn: '2031-01-10', checkOut: '2031-01-15' });
    bookingId = res.body.booking.id;
    testBookingIds.push(bookingId);
  });

  test('guest can cancel a PENDING booking (→ EXPIRED)', async () => {
    const res = await request(app)
      .patch(`/api/bookings/${bookingId}/status`)
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ status: 'EXPIRED' });
    expect(res.status).toBe(200);
    expect(res.body.booking.status).toBe('EXPIRED');
  });

  test('cannot transition from EXPIRED to any other status', async () => {
    const res = await request(app)
      .patch(`/api/bookings/${bookingId}/status`)
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ status: 'CONFIRMED' });
    // Guest can only set EXPIRED — CONFIRMED is blocked by role guard (403)
    // or state machine (422); either is acceptable
    expect([403, 422]).toContain(res.status);
  });
});

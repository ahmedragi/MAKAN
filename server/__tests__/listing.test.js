/** Listings, uploads, past dates and sign-in. */

require('dotenv').config();
jest.mock('../src/lib/cloudinary', () => ({
  uploader: { upload: jest.fn(async () => ({ secure_url: 'https://img.test/a.jpg', public_id: 'a' })) },
}));
const request = require('supertest');
const app     = require('../src/index');
const prisma  = require('../src/lib/prisma');

const users = {};
let propertyId;

const as = (user, method, url, body) => {
  const req = request(app)[method](url);
  if (user) req.set('Authorization', `Bearer ${user.token}`);
  return req.send(body);
};

beforeAll(async () => {
  for (const [name, role] of [['host', 'HOST'], ['rival', 'HOST'], ['guest', 'GUEST']]) {
    const email = `list_${name}_${Date.now()}@t.com`;
    const res = await request(app).post('/api/auth/signup').send({ name, email, password: 'password123', role });
    users[name] = { id: res.body.user.id, email, token: res.body.token };
  }
  const res = await as(users.host, 'post', '/api/properties', {
    title: 'T', description: 'd', location: 'Cairo', pricePerNight: 100,
  });
  propertyId = res.body.property.id;
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: { in: Object.values(users).map(u => u.id) } } }); // cascades
  await prisma.$disconnect();
});

test('sign-in ignores capitals and spaces in the email', async () => {
  const email = ` ${users.guest.email.toUpperCase()} `;
  const res = await request(app).post('/api/auth/login').send({ email, password: 'password123' });
  expect(res.status).toBe(200);
});

test('rejects a check-in in the past', async () => {
  const res = await as(users.guest, 'post', '/api/bookings', { propertyId, checkIn: '2020-01-01', checkOut: '2020-01-03' });
  expect(res.status).toBe(400);
  expect(res.body.error).toMatch(/past/i);
});

test('a hidden listing is visible to its own host only', async () => {
  const url = `/api/properties/${propertyId}`;
  await as(users.host, 'patch', url, { isActive: false });
  expect((await as(users.host, 'get', url)).status).toBe(200);
  for (const user of [null, users.guest, users.rival]) expect((await as(user, 'get', url)).status).toBe(404);
  await as(users.host, 'patch', url, { isActive: true });
  expect((await as(null, 'get', url)).status).toBe(200);
});

describe('photo upload', () => {
  const photo = (bytes) => ({ data: `data:image/jpeg;base64,${'A'.repeat(bytes)}` });
  const upload = (user, body) => as(user, 'post', '/api/properties/upload', body);

  test('accepts a phone-sized photo', async () => {
    const res = await upload(users.host, photo(8_000_000));
    expect(res.status).toBe(200);
    expect(res.body.url).toBe('https://img.test/a.jpg');
  });

  test('explains when a photo is too large', async () => {
    const res = await upload(users.host, photo(16_000_000));
    expect(res.status).toBe(413);
    expect(res.body.error).toMatch(/under 10 MB/);
  });

  test('only takes inline images, from hosts', async () => {
    expect((await upload(users.host, { data: '/etc/passwd' })).status).toBe(400);
    expect((await upload(users.guest, photo(10))).status).toBe(403);
  });
});

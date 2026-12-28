const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../lib/prisma');

// ── Helpers ────────────────────────────────────────────────

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function safeUser(user) {
  const { passwordHash, ...rest } = user;
  return rest;
}

// ── Controllers ────────────────────────────────────────────

/**
 * POST /api/auth/signup
 * Body: { name, email, password, role? }
 */
// Simple email format check — no external dep needed
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function signup(req, res) {
  const name     = req.body.name?.toString().trim();
  const email    = req.body.email?.toString().trim().toLowerCase();
  const password = req.body.password?.toString();
  const role     = req.body.role;

  if (!name || !email || !password) {
    const err = new Error('name, email and password are required');
    err.statusCode = 400;
    throw err;
  }
  if (!EMAIL_RE.test(email)) {
    const err = new Error('Invalid email address');
    err.statusCode = 400;
    throw err;
  }
  if (password.length < 8) {
    const err = new Error('Password must be at least 8 characters');
    err.statusCode = 400;
    throw err;
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const err = new Error('Email already registered');
    err.statusCode = 409;
    throw err;
  }

  const allowedRoles = ['HOST', 'GUEST'];
  const userRole = allowedRoles.includes(role?.toUpperCase()) ? role.toUpperCase() : 'GUEST';

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: { name, email, passwordHash, role: userRole },
  });

  const token = signToken(user);
  res.status(201).json({ token, user: safeUser(user) });
}

/**
 * POST /api/auth/login
 * Body: { email, password }
 */
async function login(req, res) {
  // Same normalisation as signup, so capitals and stray spaces don't lock people out
  const email    = req.body.email?.toString().trim().toLowerCase();
  const password = req.body.password?.toString();

  if (!email || !password) {
    const err = new Error('email and password are required');
    err.statusCode = 400;
    throw err;
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    const err = new Error('Invalid credentials');
    err.statusCode = 401;
    throw err;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    const err = new Error('Invalid credentials');
    err.statusCode = 401;
    throw err;
  }

  const token = signToken(user);
  res.json({ token, user: safeUser(user) });
}

/**
 * GET /api/auth/me  (protected)
 * Returns the currently authenticated user.
 */
async function me(req, res) {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });
  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }
  res.json({ user });
}

module.exports = { signup, login, me };

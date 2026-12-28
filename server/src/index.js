require('dotenv').config();
require('express-async-errors');

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const authRoutes     = require('./routes/auth.routes');
const userRoutes     = require('./routes/user.routes');
const propertyRoutes = require('./routes/property.routes');
const bookingRoutes  = require('./routes/booking.routes');
const paymentRoutes  = require('./routes/payment.routes');
const errorHandler = require('./middleware/errorHandler');
const { releaseStaleHolds } = require('./lib/bookingRules');

const app = express();

// ── Middleware ─────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Raw body needed for Paymob HMAC webhook — keep before json()
app.use('/api/webhooks', express.raw({ type: '*/*' }));
// Photo uploads need a bigger limit; their route parses the body itself, after checking the user is a host
const parseJson = express.json();
app.use((req, res, next) => (req.path === '/api/properties/upload' ? next() : parseJson(req, res, next)));

// ── Routes ─────────────────────────────────────────────────
app.use('/api/auth',       authRoutes);
app.use('/api/users',      userRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/bookings',   bookingRoutes);
app.use('/api/payments',   paymentRoutes);
app.use('/api/webhooks',   paymentRoutes);

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

// ── Error handler (must be last) ───────────────────────────
app.use(errorHandler);

const PORT = process.env.PORT || 4000;

// Don't start listening when imported by tests
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`SmartStay API running on port ${PORT}`);
  });

  // Give back dates from abandoned checkouts
  const sweep = () => releaseStaleHolds().catch(err => console.error('Releasing holds failed:', err.message));
  sweep();
  setInterval(sweep, 60_000);
}

module.exports = app;

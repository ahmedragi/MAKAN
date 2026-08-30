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

const app = express();

// ── Middleware ─────────────────────────────────────────────
app.use(helmet());
app.use(cors());
app.use(morgan('dev'));

// Raw body needed for Paymob HMAC webhook — keep before json()
app.use('/api/webhooks', express.raw({ type: '*/*' }));
app.use(express.json());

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
}

module.exports = app;

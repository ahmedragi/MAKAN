const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth.middleware');
const {
  createBooking,
  getBooking,
  updateBookingStatus,
  hostBookings,
} = require('../controllers/booking.controller');

const router = express.Router();

// All booking routes require authentication
router.use(authenticate);

// Specific paths before /:id to avoid param shadowing
router.get('/host/mine', requireRole('HOST'), hostBookings);

router.post('/',             requireRole('GUEST'), createBooking);
router.get('/:id',           getBooking);
router.patch('/:id/status',  updateBookingStatus);

module.exports = router;

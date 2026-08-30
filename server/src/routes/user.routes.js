const express = require('express');
const { authenticate } = require('../middleware/auth.middleware');
const prisma = require('../lib/prisma');

const router = express.Router();

/**
 * GET /api/users/me/bookings
 * Returns bookings for the authenticated guest.
 */
router.get('/me/bookings', authenticate, async (req, res) => {
  const bookings = await prisma.booking.findMany({
    where: { guestId: req.user.id },
    include: {
      property: {
        select: { id: true, title: true, location: true, photos: true, pricePerNight: true },
      },
      payment: { select: { status: true, method: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ bookings });
});

module.exports = router;

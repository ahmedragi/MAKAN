const prisma = require('../lib/prisma');
const { httpError, todayInEgypt } = require('../lib/bookingRules');

// ── State machine ──────────────────────────────────────────
// PENDING ⇄ PAYMENT_PROCESSING → CONFIRMED
//       ↘          ↙
//         EXPIRED (cancelled)
//
// Only a verified Paymob webhook confirms a booking. Through this API people can
// only cancel, and only from these statuses.
const CANCELLABLE = {
  guest: ['PENDING', 'PAYMENT_PROCESSING'],
  host:  ['PENDING'], // not while the guest may be paying
};

// ── Helpers ────────────────────────────────────────────────

function nightsBetween(checkIn, checkOut) {
  return Math.round((new Date(checkOut) - new Date(checkIn)) / 86_400_000);
}

/**
 * Convert a Prisma "unique constraint" error from the EXCLUDE constraint
 * into a clean 409 response.
 */
function isDoubleBookingError(err) {
  // Postgres error code P2002 = unique / exclusion constraint violation
  return (
    err.code === 'P2002' ||
    (err.message && err.message.includes('no_overlapping_active_bookings'))
  );
}

// ── Controllers ────────────────────────────────────────────

/**
 * POST /api/bookings
 * Guest creates a booking.
 * Status starts as PENDING — payment flow (Phase 4) will advance it.
 */
async function createBooking(req, res) {
  const { propertyId, checkIn, checkOut } = req.body;

  if (!propertyId || !checkIn || !checkOut) {
    const err = new Error('propertyId, checkIn and checkOut are required');
    err.statusCode = 400;
    throw err;
  }

  const inDate  = new Date(checkIn);
  const outDate = new Date(checkOut);

  if (isNaN(inDate) || isNaN(outDate)) {
    const err = new Error('Invalid date format. Use YYYY-MM-DD.');
    err.statusCode = 400;
    throw err;
  }

  const nights = nightsBetween(inDate, outDate);
  if (nights < 1) {
    const err = new Error('Check-out must be at least one day after check-in');
    err.statusCode = 400;
    throw err;
  }

  if (inDate.toISOString().slice(0, 10) < todayInEgypt()) {
    throw httpError(400, 'Check-in cannot be in the past');
  }

  // Verify property exists and is active
  const property = await prisma.property.findUnique({ where: { id: propertyId } });
  if (!property || !property.isActive) {
    const err = new Error('Property not found');
    err.statusCode = 404;
    throw err;
  }

  // Guests cannot book their own property
  if (property.hostId === req.user.id) {
    const err = new Error('Hosts cannot book their own property');
    err.statusCode = 400;
    throw err;
  }

  const totalAmount = parseFloat(property.pricePerNight) * nights;

  try {
    const booking = await prisma.booking.create({
      data: {
        propertyId,
        guestId: req.user.id,
        checkIn:  inDate,
        checkOut: outDate,
        totalAmount,
        status: 'PENDING',
      },
      include: {
        property: {
          select: { id: true, title: true, location: true, photos: true, pricePerNight: true },
        },
      },
    });

    res.status(201).json({ booking });
  } catch (err) {
    if (isDoubleBookingError(err)) {
      const e = new Error('These dates are no longer available for this property');
      e.statusCode = 409;
      throw e;
    }
    throw err;
  }
}

/**
 * GET /api/bookings/:id
 * Returns a single booking. Only the guest or the property host may view it.
 */
async function getBooking(req, res) {
  const booking = await prisma.booking.findUnique({
    where: { id: req.params.id },
    include: {
      property: {
        select: { id: true, title: true, location: true, photos: true, pricePerNight: true, hostId: true },
      },
      payment: true,
    },
  });

  if (!booking) {
    const err = new Error('Booking not found');
    err.statusCode = 404;
    throw err;
  }

  const isGuest = booking.guestId === req.user.id;
  const isHost  = booking.property.hostId === req.user.id;

  if (!isGuest && !isHost) {
    const err = new Error('Forbidden');
    err.statusCode = 403;
    throw err;
  }

  res.json({ booking });
}

/**
 * PATCH /api/bookings/:id/status
 * Cancel a booking that hasn't been paid for: { status: 'EXPIRED' }.
 */
async function updateBookingStatus(req, res) {
  const { status } = req.body;
  if (!status) throw httpError(400, 'status is required');

  const booking = await prisma.booking.findUnique({
    where: { id: req.params.id },
    include: { property: { select: { hostId: true } } },
  });
  if (!booking) throw httpError(404, 'Booking not found');

  const isGuest = booking.guestId === req.user.id;
  const isHost  = booking.property.hostId === req.user.id;
  if (!isGuest && !isHost) throw httpError(403, 'Forbidden');
  if (status !== 'EXPIRED') throw httpError(403, 'Bookings can only be cancelled (set to EXPIRED) here');

  // Conditional update, so a payment confirmed at this very moment wins over the cancel
  const { count } = await prisma.booking.updateMany({
    where: { id: booking.id, status: { in: CANCELLABLE[isGuest ? 'guest' : 'host'] } },
    data:  { status: 'EXPIRED' },
  });
  if (count === 0) throw httpError(422, 'This booking can no longer be cancelled');

  res.json({ booking: await prisma.booking.findUnique({ where: { id: booking.id } }) });
}

/**
 * GET /api/bookings/host/mine
 * Host fetches all bookings across their properties.
 */
async function hostBookings(req, res) {
  const bookings = await prisma.booking.findMany({
    where: { property: { hostId: req.user.id } },
    include: {
      property: { select: { id: true, title: true, location: true } },
      payment:  { select: { status: true, method: true, amount: true } },
      guest:    { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ bookings });
}

module.exports = { createBooking, getBooking, updateBookingStatus, hostBookings };

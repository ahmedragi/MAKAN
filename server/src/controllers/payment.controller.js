const prisma = require('../lib/prisma');
const { createIntention, verifyHmac } = require('../lib/paymob.service');

// ── Helpers ────────────────────────────────────────────────

/**
 * Map Paymob transaction success/pending states → our PaymentStatus + BookingStatus.
 */
function resolveStatuses(txn) {
  const success = txn.success === true  || txn.success === 'true';
  const pending = txn.pending === true  || txn.pending === 'true';
  const voided  = txn.is_void === true  || txn.is_void === 'true';
  const refunded = txn.is_refund === true || txn.is_refund === 'true';

  if (refunded || voided) return { payment: 'REFUNDED', booking: null };
  if (success)  return { payment: 'PAID',      booking: 'CONFIRMED' };
  if (pending)  return { payment: 'PROCESSING', booking: 'PAYMENT_PROCESSING' };
  return         { payment: 'FAILED',     booking: 'FAILED' };
}

// ── Controllers ────────────────────────────────────────────

/**
 * POST /api/payments/initiate
 * Guest initiates payment for a PENDING booking.
 * Creates a Paymob Intention and returns the redirect URL.
 */
async function initiatePayment(req, res) {
  const { bookingId } = req.body;

  if (!bookingId) {
    const err = new Error('bookingId is required');
    err.statusCode = 400;
    throw err;
  }

  // Fetch booking + property + guest
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      property: { select: { title: true, hostId: true } },
      payment:  true,
    },
  });

  if (!booking) {
    const err = new Error('Booking not found');
    err.statusCode = 404;
    throw err;
  }

  // Only the guest who made the booking can pay
  if (booking.guestId !== req.user.id) {
    const err = new Error('Forbidden');
    err.statusCode = 403;
    throw err;
  }

  if (booking.status !== 'PENDING') {
    const err = new Error(`Cannot initiate payment for a booking with status ${booking.status}`);
    err.statusCode = 400;
    throw err;
  }

  // Fetch guest details for billing
  const guest = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { name: true, email: true },
  });

  // Create Paymob intention
  const intention = await createIntention({
    bookingId:     booking.id,
    amountEGP:     parseFloat(booking.totalAmount),
    guestEmail:    guest.email,
    guestName:     guest.name,
    propertyTitle: booking.property.title,
  });

  // Upsert payment record
  await prisma.payment.upsert({
    where:  { bookingId: booking.id },
    update: {
      paymobOrderId:  intention.paymobOrderId,
      paymobIntentId: intention.intentionId,
      status: 'PROCESSING',
    },
    create: {
      bookingId:      booking.id,
      paymobOrderId:  intention.paymobOrderId,
      paymobIntentId: intention.intentionId,
      amount:         booking.totalAmount,
      status:         'PROCESSING',
    },
  });

  // Advance booking to PAYMENT_PROCESSING
  await prisma.booking.update({
    where: { id: booking.id },
    data:  { status: 'PAYMENT_PROCESSING' },
  });

  res.json({ redirectUrl: intention.redirectUrl, clientSecret: intention.clientSecret });
}

/**
 * POST /api/webhooks/paymob
 * Receives HMAC-signed transaction notifications from Paymob.
 * Must be idempotent — Paymob may retry the same event.
 */
async function paymobWebhook(req, res) {
  const receivedHmac = req.query.hmac;

  // Verify signature — reject if invalid
  if (!verifyHmac(req.body, receivedHmac)) {
    console.warn('Paymob webhook: invalid HMAC — rejected');
    return res.status(401).json({ error: 'Invalid HMAC' });
  }

  let event;
  try {
    event = JSON.parse(req.body.toString());
  } catch {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }

  // We only care about transaction events
  if (event.type !== 'TRANSACTION') {
    return res.status(200).json({ received: true });
  }

  const txn = event.obj;
  if (!txn) return res.status(200).json({ received: true });

  // Locate our payment record via Paymob order ID
  const paymobOrderId = txn.order?.id?.toString();
  if (!paymobOrderId) return res.status(200).json({ received: true });

  const payment = await prisma.payment.findUnique({
    where:   { paymobOrderId },
    include: { booking: true },
  });

  if (!payment) {
    // Not our booking — ignore (Paymob may send events for other integrations)
    return res.status(200).json({ received: true });
  }

  const { payment: newPaymentStatus, booking: newBookingStatus } = resolveStatuses(txn);

  // Idempotency: skip if already in this state
  if (payment.status === newPaymentStatus) {
    return res.status(200).json({ received: true, skipped: 'already_processed' });
  }

  // Update payment
  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: newPaymentStatus,
      method: txn.source_data?.type ?? txn.payment_key_claims?.integration_id?.toString() ?? null,
    },
  });

  // Update booking only if we have a target booking status
  if (newBookingStatus) {
    await prisma.booking.update({
      where: { id: payment.bookingId },
      data:  { status: newBookingStatus },
    });
  }

  console.log(`Webhook processed: booking ${payment.bookingId} → ${newBookingStatus ?? 'no change'}, payment → ${newPaymentStatus}`);
  res.status(200).json({ received: true });
}

module.exports = { initiatePayment, paymobWebhook };

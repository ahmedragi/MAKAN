const prisma = require('../lib/prisma');
const { createIntention, verifyHmac, bookingIdFromReference } = require('../lib/paymob.service');
const { httpError, todayInEgypt, isDatesTakenError, releaseStaleHolds } = require('../lib/bookingRules');

const DATES_TAKEN = 'These dates have just been taken. Please choose other dates.';

// ── Helpers ────────────────────────────────────────────────

const isTrue = (value) => value === true || value === 'true';

/** What a Paymob transaction means for our payment record. */
function paymentStatusFor(txn) {
  if (['is_refunded', 'is_refund', 'is_voided', 'is_void'].some(k => isTrue(txn[k]))) return 'REFUNDED';
  if (isTrue(txn.success)) return 'PAID';
  if (isTrue(txn.pending)) return 'PROCESSING';
  return 'FAILED';
}

/** Money arrived but can't be matched to a stay. Someone has to act on this line. */
function flagForReview(reason, payment, txn) {
  console.error(`PAYMENT NEEDS REVIEW: ${reason} (booking ${payment.bookingId}, Paymob transaction ${txn.id}, order ${txn.order?.id})`);
}

// ── Controllers ────────────────────────────────────────────

/**
 * POST /api/payments/initiate
 * Guest starts, or restarts, payment. Holds the dates first, so nobody is sent
 * to checkout for dates that are already gone.
 */
async function initiatePayment(req, res) {
  const { bookingId } = req.body;
  if (!bookingId) throw httpError(400, 'bookingId is required');

  await releaseStaleHolds();

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      property: { select: { title: true } },
      guest:    { select: { name: true, email: true } },
      payment:  true,
    },
  });

  if (!booking) throw httpError(404, 'Booking not found');
  if (booking.guestId !== req.user.id) throw httpError(403, 'Forbidden');
  if (booking.payment?.status === 'PAID') throw httpError(409, 'This booking has already been paid for');
  if (!['PENDING', 'PAYMENT_PROCESSING'].includes(booking.status)) {
    throw httpError(400, `Cannot initiate payment for a booking with status ${booking.status}`);
  }
  if (booking.checkIn.toISOString().slice(0, 10) < todayInEgypt()) {
    throw httpError(400, 'The check-in date has passed. Please make a new booking.');
  }

  // Hold the dates (the EXCLUDE constraint decides). Also restarts the hold timer on a retry.
  try {
    const { count } = await prisma.booking.updateMany({
      where: { id: booking.id, status: { in: ['PENDING', 'PAYMENT_PROCESSING'] } },
      data:  { status: 'PAYMENT_PROCESSING' },
    });
    if (count === 0) throw httpError(409, 'This booking has changed. Refresh the page and try again.');
  } catch (err) {
    if (isDatesTakenError(err)) throw httpError(409, DATES_TAKEN);
    throw err;
  }

  let intention;
  try {
    intention = await createIntention({
      bookingId:     booking.id,
      amountEGP:     Number(booking.totalAmount),
      guestEmail:    booking.guest.email,
      guestName:     booking.guest.name,
      propertyTitle: booking.property.title,
    });
  } catch (err) {
    // Log Paymob's reason but never the request, which carries the secret key
    console.error('Paymob intention failed:', err.response?.status ?? err.code, err.response?.data ?? err.message);
    // A first attempt that never reached checkout shouldn't block the dates
    if (booking.status === 'PENDING') {
      await prisma.booking.updateMany({
        where: { id: booking.id, status: 'PAYMENT_PROCESSING' },
        data:  { status: 'PENDING' },
      });
    }
    throw httpError(502, 'The payment service is not responding. Please try again in a moment.');
  }

  const attempt = {
    paymobOrderId:  intention.paymobOrderId,
    paymobIntentId: intention.intentionId,
    status: 'PROCESSING',
    method: null,
  };
  if (booking.payment) {
    // Don't overwrite an earlier attempt that was paid while we were talking to Paymob
    const { count } = await prisma.payment.updateMany({
      where: { bookingId: booking.id, status: { not: 'PAID' } },
      data:  attempt,
    });
    if (count === 0) throw httpError(409, 'This booking has already been paid for');
  } else {
    await prisma.payment.create({
      data: { ...attempt, bookingId: booking.id, amount: booking.totalAmount },
    });
  }

  res.json({ redirectUrl: intention.redirectUrl, clientSecret: intention.clientSecret });
}

/**
 * GET /api/payments/by-order/:orderId
 * Booking for a Paymob order, used when the guest returns from checkout.
 */
async function bookingByOrder(req, res) {
  const payment = await prisma.payment.findUnique({
    where:  { paymobOrderId: req.params.orderId },
    select: { bookingId: true, booking: { select: { guestId: true } } },
  });
  if (!payment || payment.booking.guestId !== req.user.id) throw httpError(404, 'Not found');
  res.json({ bookingId: payment.bookingId });
}

/**
 * POST /api/webhooks/paymob
 * Signed transaction notifications: the only thing that can confirm a booking.
 * Idempotent, because Paymob may send the same event more than once.
 */
async function paymobWebhook(req, res) {
  let event;
  try {
    event = JSON.parse(req.body.toString());
  } catch {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }

  // Other event types are signed differently and we don't use them
  if (event?.type !== 'TRANSACTION') return res.json({ received: true });

  const txn = event.obj;
  if (!txn || !verifyHmac(txn, req.query.hmac)) {
    console.warn('Paymob webhook: invalid HMAC — rejected');
    return res.status(401).json({ error: 'Invalid HMAC' });
  }

  const orderId = txn.order?.id?.toString();
  // Fall back to our own reference, so an earlier checkout tab that gets paid
  // after the guest started a new attempt is still recognised
  const bookingRef = bookingIdFromReference(txn.order?.merchant_order_id);
  const payment =
    (orderId    && await prisma.payment.findUnique({ where: { paymobOrderId: orderId }, include: { booking: true } })) ||
    (bookingRef && await prisma.payment.findUnique({ where: { bookingId: bookingRef },  include: { booking: true } }));

  // Paymob may send events for other integrations
  if (!payment) return res.json({ received: true });

  const status    = paymentStatusFor(txn);
  const method    = txn.source_data?.type ?? null;
  const isCurrent = payment.paymobOrderId === orderId;

  if (status === 'PAID') {
    await recordPaid(payment, txn, orderId, method);
  } else if (isCurrent && status === 'REFUNDED') {
    await prisma.payment.update({ where: { id: payment.id }, data: { status } });
  } else if (isCurrent) {
    // Pending or declined. The guest can retry, so the booking keeps its hold until it
    // times out. Late or repeated events never undo a payment that already succeeded.
    await prisma.payment.updateMany({
      where: { id: payment.id, status: { notIn: ['PAID', 'REFUNDED'] } },
      data:  { status, method },
    });
  }

  res.json({ received: true });
}

async function recordPaid(payment, txn, orderId, method) {
  if (payment.status === 'PAID' || payment.status === 'REFUNDED') {
    if (payment.paymobOrderId !== orderId) flagForReview('booking paid twice, refund one', payment, txn);
    return; // repeat notification
  }

  const expected = Math.round(Number(payment.amount) * 100);
  if (Number(txn.amount_cents) !== expected || txn.currency !== 'EGP') {
    flagForReview(`expected ${expected} EGP piastres, got ${txn.amount_cents} ${txn.currency}`, payment, txn);
    return;
  }

  const paid = { status: 'PAID', method, paymobOrderId: orderId };
  try {
    const confirmed = await prisma.$transaction(async (tx) => {
      // Simultaneous duplicates queue on this row; only the first gets through
      const first = await tx.payment.updateMany({ where: { id: payment.id, status: { notIn: ['PAID', 'REFUNDED'] } }, data: paid });
      if (first.count === 0) return true;
      const { count } = await tx.booking.updateMany({
        // EXPIRED means the guest cancelled: take note of the money, don't revive the stay
        where: { id: payment.bookingId, status: { in: ['PENDING', 'PAYMENT_PROCESSING', 'FAILED'] } },
        data:  { status: 'CONFIRMED' },
      });
      return count > 0;
    });
    if (!confirmed) flagForReview('paid after the booking was cancelled, refund the guest', payment, txn);
  } catch (err) {
    if (!isDatesTakenError(err)) throw err; // 500, so Paymob sends it again
    // The hold had ended and someone else booked the dates
    await prisma.$transaction([
      prisma.payment.update({ where: { id: payment.id }, data: paid }),
      prisma.booking.update({ where: { id: payment.bookingId }, data: { status: 'EXPIRED' } }),
    ]);
    flagForReview('paid after the dates were taken, refund the guest', payment, txn);
  }
}

module.exports = { initiatePayment, bookingByOrder, paymobWebhook };

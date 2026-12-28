const prisma = require('./prisma');

/** Error with an HTTP status, understood by errorHandler. */
function httpError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

/** Today's calendar date in Egypt as YYYY-MM-DD, whatever time zone the server runs in. */
function todayInEgypt() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
}

/** True when Postgres refused an update because the dates are already held or booked. */
function isDatesTakenError(err) {
  return Boolean(err?.message?.includes('no_overlapping_active_bookings'));
}

const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60_000);

/**
 * Starting payment holds the dates. If the guest walks away, give the dates back:
 * the booking returns to PENDING so it can still be paid for while they are free.
 *
 * Payments Paymob has reported as pending (e.g. a Fawry reference) get a longer hold.
 * A payment that lands after its hold ended is handled by the webhook.
 */
async function releaseStaleHolds() {
  const hold    = Number(process.env.PAYMENT_HOLD_MINUTES) || 60;
  const kiosk   = Number(process.env.KIOSK_HOLD_MINUTES) || 24 * 60;
  const { count } = await prisma.booking.updateMany({
    where: {
      status: 'PAYMENT_PROCESSING',
      OR: [
        { updatedAt: { lt: minutesAgo(kiosk) } },
        {
          updatedAt: { lt: minutesAgo(hold) },
          // `method` is only set once Paymob reports on the transaction
          NOT: { payment: { is: { status: 'PROCESSING', method: { not: null } } } },
        },
      ],
    },
    data: { status: 'PENDING' },
  });
  return count;
}

module.exports = { httpError, todayInEgypt, isDatesTakenError, releaseStaleHolds };

/**
 * paymob.service.js
 * Wraps the Paymob Payment Intentions API (v3).
 * Docs: https://developers.paymob.com/egypt/payment-intention
 */

const axios = require('axios');
const crypto = require('crypto');

const BASE = 'https://accept.paymob.com';

/**
 * Create a Paymob Payment Intention.
 * Returns { clientSecret, redirectUrl } — redirect the guest to redirectUrl.
 *
 * @param {object} opts
 * @param {string} opts.bookingId
 * @param {number} opts.amountEGP        — total in EGP (we convert to piastres internally)
 * @param {string} opts.guestEmail
 * @param {string} opts.guestName
 * @param {string} opts.propertyTitle
 */
async function createIntention({ bookingId, amountEGP, guestEmail, guestName, propertyTitle }) {
  const amountCents = Math.round(amountEGP * 100); // Paymob uses piastres (cents)

  // Integration IDs come from env — comma-separated for multiple methods
  const integrationIds = (process.env.PAYMOB_INTEGRATION_IDS || '')
    .split(',')
    .map(id => parseInt(id.trim(), 10))
    .filter(Boolean);

  const payload = {
    amount:   amountCents,
    currency: 'EGP',
    payment_methods: integrationIds,
    items: [
      {
        name:     propertyTitle.slice(0, 100),
        amount:   amountCents,
        description: `SmartStay booking ${bookingId}`,
        quantity: 1,
      },
    ],
    billing_data: {
      email:        guestEmail,
      first_name:   guestName.split(' ')[0]  || guestName,
      last_name:    guestName.split(' ').slice(1).join(' ') || '.',
      phone_number: 'NA',   // optional — guest can enter on Paymob page
      street:       'NA',
      country:      'EG',
    },
    customer: {
      first_name: guestName.split(' ')[0]  || guestName,
      last_name:  guestName.split(' ').slice(1).join(' ') || '.',
      email:      guestEmail,
    },
    metadata: { booking_id: bookingId },
    redirection_url: `${process.env.FRONTEND_URL}/payment/return`,
    notification_url: `${process.env.BACKEND_URL || 'http://localhost:4000'}/api/webhooks/paymob`,
  };

  const response = await axios.post(
    `${BASE}/v1/intention/`,
    payload,
    {
      headers: {
        Authorization: `Token ${process.env.PAYMOB_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
    }
  );

  const { client_secret } = response.data;

  // Paymob hosted checkout URL
  const redirectUrl = `${BASE}/unifiedcheckout/?publicKey=${process.env.PAYMOB_PUBLIC_KEY}&clientSecret=${client_secret}`;

  return {
    clientSecret:   client_secret,
    paymobOrderId:  response.data.id?.toString() ?? null,
    intentionId:    response.data.id?.toString() ?? null,
    redirectUrl,
  };
}

/**
 * Verify Paymob HMAC signature on incoming webhook.
 * Paymob sends the signature in the `hmac` query param.
 *
 * For the Intentions webhook, the concatenation string is built from
 * specific fields in the transaction object, in a fixed order defined
 * in the Paymob dashboard (Security → HMAC field order).
 *
 * We verify by recomputing and comparing with the received HMAC.
 *
 * @param {Buffer|string} rawBody   — raw request body (must NOT be JSON-parsed)
 * @param {string}        receivedHmac — value from ?hmac= query param
 * @returns {boolean}
 */
function verifyHmac(rawBody, receivedHmac) {
  if (!receivedHmac) return false;

  // Paymob HMAC is computed over the raw JSON body string
  const computed = crypto
    .createHmac('sha512', process.env.PAYMOB_HMAC_SECRET)
    .update(rawBody)
    .digest('hex')
    .toUpperCase();

  return computed === receivedHmac.toUpperCase();
}

module.exports = { createIntention, verifyHmac };

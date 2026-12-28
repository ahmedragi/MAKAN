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
        name:     propertyTitle.slice(0, 50) /* Paymob's limit */,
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
    special_reference: `${bookingId}_${Date.now()}`, // comes back as order.merchant_order_id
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
      timeout: 15_000,
    }
  );

  const { client_secret } = response.data;

  // Paymob hosted checkout URL
  const redirectUrl = `${BASE}/unifiedcheckout/?publicKey=${process.env.PAYMOB_PUBLIC_KEY}&clientSecret=${client_secret}`;

  return {
    clientSecret:   client_secret,
    paymobOrderId:  response.data.intention_order_id?.toString() ?? null, // webhooks identify payments by this
    intentionId:    response.data.id?.toString() ?? null,
    redirectUrl,
  };
}

/** Our reference is "<bookingId>_<timestamp>": unique per attempt, traceable to the booking. */
function bookingIdFromReference(reference) {
  return reference ? String(reference).split('_')[0] : null;
}

// Fields Paymob signs, in the order it documents:
// https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/hmac/hmac-transaction-callback
const HMAC_FIELDS = [
  'amount_cents', 'created_at', 'currency', 'error_occured', 'has_parent_transaction',
  'id', 'integration_id', 'is_3d_secure', 'is_auth', 'is_capture', 'is_refunded',
  'is_standalone_payment', 'is_voided', 'order.id', 'owner', 'pending',
  'source_data.pan', 'source_data.sub_type', 'source_data.type', 'success',
];

/** The string Paymob signs for a transaction (`obj` in the webhook body). */
function hmacString(txn) {
  return HMAC_FIELDS
    .map(path => path.split('.').reduce((value, key) => value?.[key], txn) ?? '')
    .join('');
}

/** Check the signature Paymob sends as ?hmac= with a transaction webhook. */
function verifyHmac(txn, receivedHmac) {
  const secret = process.env.PAYMOB_HMAC_SECRET;
  if (!secret || typeof receivedHmac !== 'string') return false;

  const computed = crypto.createHmac('sha512', secret).update(hmacString(txn)).digest();
  const received = Buffer.from(receivedHmac, 'hex');
  return received.length === computed.length && crypto.timingSafeEqual(received, computed);
}

module.exports = { createIntention, verifyHmac, hmacString, bookingIdFromReference };

const express = require('express');
const { authenticate } = require('../middleware/auth.middleware');
const { initiatePayment, paymobWebhook } = require('../controllers/payment.controller');
const prisma = require('../lib/prisma');

const router = express.Router();

// Webhook — uses raw body (mounted at /api/webhooks in index.js)
router.post('/paymob', paymobWebhook);

// Guest initiates payment — authenticated
router.post('/initiate', authenticate, initiatePayment);

// Lookup booking by Paymob intention ID (used by PaymentReturnPage)
router.get('/by-intention/:intentionId', authenticate, async (req, res) => {
  const payment = await prisma.payment.findFirst({
    where: { paymobIntentId: req.params.intentionId },
    select: { bookingId: true },
  });
  if (!payment) { const e = new Error('Not found'); e.statusCode = 404; throw e; }
  res.json({ bookingId: payment.bookingId });
});

module.exports = router;

const express = require('express');
const { authenticate } = require('../middleware/auth.middleware');
const { initiatePayment, bookingByOrder, paymobWebhook } = require('../controllers/payment.controller');

const router = express.Router();

// Webhook — uses raw body (mounted at /api/webhooks in index.js)
router.post('/paymob', paymobWebhook);

// Guest initiates payment — authenticated
router.post('/initiate', authenticate, initiatePayment);

// Lookup booking by Paymob order ID (used by PaymentReturnPage)
router.get('/by-order/:orderId', authenticate, bookingByOrder);

module.exports = router;

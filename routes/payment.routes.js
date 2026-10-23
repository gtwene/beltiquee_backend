const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/payment.controller');
const { authenticate, authorize } = require('../middlewares/auth');

// Public routes
router.get('/channels', paymentController.getPaymentChannels);
router.post('/callback', paymentController.handleCallback); // Webhook from Paystack

// Protected routes
router.post('/initialize/:orderId', authenticate, paymentController.initializePayment);
router.get('/verify/:reference', authenticate, paymentController.verifyPayment);

// Admin routes
router.post('/refund/:reference', authenticate, authorize('ADMIN'), paymentController.refundPayment);

module.exports = router;
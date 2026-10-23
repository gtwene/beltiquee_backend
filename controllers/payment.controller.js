const { asyncHandler } = require('../middlewares/errorhandler');
const paymentService = require('../services/payment.service');
const { sendSuccess } = require('../utils/response');
// const { asyncHandler } = require('../middlewares/errorHandler');

class PaymentController {
  /**
   * Initialize payment for an order
   * POST /api/payments/initialize/:orderId
   */
  initializePayment = asyncHandler(async (req, res) => {
    const paymentData = await paymentService.processOrderPayment(req.user.id, req.params.orderId);
    
    sendSuccess(res, 200, 'Payment initialized successfully', paymentData);
  });

  /**
   * Verify payment
   * GET /api/payments/verify/:reference
   */
  verifyPayment = asyncHandler(async (req, res) => {
    const result = await paymentService.verifyAndUpdateOrder(req.params.reference);
    
    sendSuccess(res, 200, 'Payment verified successfully', result);
  });

  /**
   * Payment callback/webhook
   * POST /api/payments/callback
   */
  handleCallback = asyncHandler(async (req, res) => {
    const result = await paymentService.handlePaymentCallback(req.body);
    
    sendSuccess(res, 200, 'Payment processed successfully', result);
  });

  /**
   * Get available payment channels
   * GET /api/payments/channels
   */
  getPaymentChannels = asyncHandler(async (req, res) => {
    const channels = await paymentService.getPaymentChannels();
    
    sendSuccess(res, 200, 'Payment channels retrieved successfully', channels);
  });

  /**
   * Refund payment
   * POST /api/payments/refund/:reference
   */
  refundPayment = asyncHandler(async (req, res) => {
    const { amount } = req.body;
    const refund = await paymentService.refundPayment(req.params.reference, amount);
    
    sendSuccess(res, 200, 'Refund processed successfully', refund);
  });
}

module.exports = new PaymentController();
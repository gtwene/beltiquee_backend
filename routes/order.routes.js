const express = require('express');
const router = express.Router();
const orderController = require('../controllers/order.controller');
const { authenticate, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const {
  createOrderValidator,
  getOrderValidator,
  updateOrderStatusValidator,
  updatePaymentStatusValidator,
  orderQueryValidator,
} = require('../validators/order.validator');

// Admin routes - use /admin prefix to avoid conflicts
router.get('/admin/all', authenticate, authorize('ADMIN'), orderQueryValidator, validate, orderController.getAllOrders);
router.get('/admin/:id', authenticate, authorize('ADMIN'), getOrderValidator, validate, orderController.getOrderByIdAdmin);
router.patch('/admin/:id/status', authenticate, authorize('ADMIN'), updateOrderStatusValidator, validate, orderController.updateOrderStatus);
router.patch('/admin/:id/payment-status', authenticate, authorize('ADMIN'), updatePaymentStatusValidator, validate, orderController.updatePaymentStatus);

// Customer routes (authenticated)
router.post('/', authenticate, createOrderValidator, validate, orderController.createOrder);
router.get('/', authenticate, orderQueryValidator, validate, orderController.getUserOrders);
router.get('/:id', authenticate, getOrderValidator, validate, orderController.getOrderById);
router.post('/:id/cancel', authenticate, getOrderValidator, validate, orderController.cancelOrder);

module.exports = router;
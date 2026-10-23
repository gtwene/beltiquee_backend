const { asyncHandler } = require('../middlewares/errorhandler');
const orderService = require('../services/order.service');
const { sendSuccess, sendPaginated } = require('../utils/response');
// const { asyncHandler } = require('../middlewares/errorHandler');

class OrderController {
  /**
   * Create a new order
   * POST /api/orders
   */
  createOrder = asyncHandler(async (req, res) => {
    const order = await orderService.createOrder(req.user.id, req.body);
    
    sendSuccess(res, 201, 'Order created successfully', order);
  });

  /**
   * Get user's orders
   * GET /api/orders
   */
  getUserOrders = asyncHandler(async (req, res) => {
    const { orders, total, page, limit } = await orderService.getUserOrders(req.user.id, req.query);
    
    sendPaginated(res, orders, page, limit, total);
  });

  /**
   * Get all orders (admin)
   * GET /api/orders/all
   */
  getAllOrders = asyncHandler(async (req, res) => {
    const { orders, total, page, limit } = await orderService.getAllOrders(req.query);
    
    sendPaginated(res, orders, page, limit, total);
  });

  /**
   * Get order by ID
   * GET /api/orders/:id
   */
  getOrderById = asyncHandler(async (req, res) => {
    const order = await orderService.getOrderById(req.user.id, req.params.id);
    
    sendSuccess(res, 200, 'Order retrieved successfully', order);
  });

  /**
   * Get order by ID (admin)
   * GET /api/orders/:id/admin
   */
  getOrderByIdAdmin = asyncHandler(async (req, res) => {
    const order = await orderService.getOrderById(null, req.params.id);
    
    sendSuccess(res, 200, 'Order retrieved successfully', order);
  });

  /**
   * Update order status
   * PATCH /api/orders/:id/status
   */
  updateOrderStatus = asyncHandler(async (req, res) => {
    const order = await orderService.updateOrderStatus(req.params.id, req.body.status);
    
    sendSuccess(res, 200, 'Order status updated successfully', order);
  });

  /**
   * Update payment status
   * PATCH /api/orders/:id/payment-status
   */
  updatePaymentStatus = asyncHandler(async (req, res) => {
    const order = await orderService.updatePaymentStatus(req.params.id, req.body.paymentStatus);
    
    sendSuccess(res, 200, 'Payment status updated successfully', order);
  });

  /**
   * Cancel order
   * POST /api/orders/:id/cancel
   */
  cancelOrder = asyncHandler(async (req, res) => {
    const order = await orderService.cancelOrder(req.user.id, req.params.id);
    
    sendSuccess(res, 200, 'Order cancelled successfully', order);
  });
}

module.exports = new OrderController();
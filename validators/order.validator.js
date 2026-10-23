const { body, param, query } = require('express-validator');

/**
 * Validation rules for creating an order
 */
const createOrderValidator = [
  body('addressId')
    .notEmpty()
    .withMessage('Address ID is required')
    .isUUID()
    .withMessage('Invalid address ID'),

  body('paymentMethod')
    .notEmpty()
    .withMessage('Payment method is required')
    .trim()
    .isIn(['CARD', 'CASH', 'MOBILE_MONEY', 'BANK_TRANSFER'])
    .withMessage('Invalid payment method'),

  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes must not exceed 500 characters'),
];

/**
 * Validation rules for getting a single order
 */
const getOrderValidator = [
  param('id')
    .isUUID()
    .withMessage('Invalid order ID'),
];

/**
 * Validation rules for updating order status
 */
const updateOrderStatusValidator = [
  param('id')
    .isUUID()
    .withMessage('Invalid order ID'),

  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'])
    .withMessage('Invalid order status'),
];

/**
 * Validation rules for updating payment status
 */
const updatePaymentStatusValidator = [
  param('id')
    .isUUID()
    .withMessage('Invalid order ID'),

  body('paymentStatus')
    .notEmpty()
    .withMessage('Payment status is required')
    .isIn(['PENDING', 'COMPLETED', 'FAILED', 'REFUNDED'])
    .withMessage('Invalid payment status'),
];

/**
 * Validation rules for order query parameters
 */
const orderQueryValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 1000 })
    .withMessage('Limit must be between 1 and 1000'),

  query('status')
    .optional()
    .isIn(['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'])
    .withMessage('Invalid order status'),

  query('paymentStatus')
    .optional()
    .isIn(['PENDING', 'COMPLETED', 'FAILED', 'REFUNDED'])
    .withMessage('Invalid payment status'),

  query('startDate')
    .optional()
    .isISO8601()
    .withMessage('Start date must be a valid date'),

  query('endDate')
    .optional()
    .isISO8601()
    .withMessage('End date must be a valid date')
    .custom((value, { req }) => {
      if (req.query.startDate && new Date(value) < new Date(req.query.startDate)) {
        throw new Error('End date must be after start date');
      }
      return true;
    }),
];

module.exports = {
  createOrderValidator,
  getOrderValidator,
  updateOrderStatusValidator,
  updatePaymentStatusValidator,
  orderQueryValidator,
};
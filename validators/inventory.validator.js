const { body, param, query } = require('express-validator');

const restockValidator = [
  param('productId').isUUID().withMessage('Invalid product ID'),
  body('quantity')
    .notEmpty()
    .withMessage('Quantity is required')
    .isInt({ min: 1 })
    .withMessage('Quantity must be a positive whole number'),
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Reason must not exceed 500 characters'),
];

const damageValidator = [
  param('productId').isUUID().withMessage('Invalid product ID'),
  body('quantity')
    .notEmpty()
    .withMessage('Quantity is required')
    .isInt({ min: 1 })
    .withMessage('Quantity must be a positive whole number'),
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('A reason is required when marking stock as damaged')
    .isLength({ max: 500 })
    .withMessage('Reason must not exceed 500 characters'),
];

const adjustCountValidator = [
  param('productId').isUUID().withMessage('Invalid product ID'),
  body('newStock')
    .notEmpty()
    .withMessage('New stock value is required')
    .isInt({ min: 0 })
    .withMessage('New stock value must be a non-negative whole number'),
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('A reason is required for a stock correction')
    .isLength({ max: 500 })
    .withMessage('Reason must not exceed 500 characters'),
];

const updateThresholdValidator = [
  param('productId').isUUID().withMessage('Invalid product ID'),
  body('threshold')
    .notEmpty()
    .withMessage('Threshold is required')
    .isInt({ min: 0 })
    .withMessage('Threshold must be a non-negative whole number'),
];

const getLogsValidator = [
  query('productId').optional().isUUID().withMessage('Invalid product ID'),
  query('type')
    .optional()
    .isIn(['RESTOCK', 'ADJUSTMENT', 'DAMAGED', 'SALE', 'ORDER_CANCELLED'])
    .withMessage('Invalid inventory log type'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 1000 }).withMessage('Limit must be between 1 and 1000'),
];

module.exports = {
  restockValidator,
  damageValidator,
  adjustCountValidator,
  updateThresholdValidator,
  getLogsValidator,
};
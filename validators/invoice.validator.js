const { body, param, query } = require('express-validator');

/**
 * Validation rules for generating an invoice from an existing order
 */
const createInvoiceFromOrderValidator = [
  param('orderId')
    .isUUID()
    .withMessage('Invalid order ID'),

  body('dueDate')
    .optional()
    .isISO8601()
    .withMessage('Due date must be a valid date'),

  body('notes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Notes must not exceed 2000 characters'),
];

/**
 * Validation rules for a manual (not tied to an order) invoice
 */
const createManualInvoiceValidator = [
  body('customerName')
    .trim()
    .notEmpty()
    .withMessage('Customer name is required')
    .isLength({ max: 200 })
    .withMessage('Customer name must not exceed 200 characters'),

  body('customerEmail')
    .optional({ checkFalsy: true })
    .isEmail()
    .withMessage('Customer email must be valid'),

  body('customerPhone')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 30 })
    .withMessage('Customer phone must not exceed 30 characters'),

  body('billingAddress')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Billing address must not exceed 1000 characters'),

  body('userId')
    .optional({ checkFalsy: true })
    .isUUID()
    .withMessage('Invalid customer user ID'),

  body('items')
    .isArray({ min: 1 })
    .withMessage('At least one line item is required'),

  body('items.*.description')
    .trim()
    .notEmpty()
    .withMessage('Each item needs a description')
    .isLength({ max: 300 })
    .withMessage('Item description must not exceed 300 characters'),

  body('items.*.quantity')
    .isFloat({ gt: 0 })
    .withMessage('Each item quantity must be greater than 0'),

  body('items.*.unitPrice')
    .isFloat({ min: 0 })
    .withMessage('Each item unit price must be a non-negative number'),

  body('items.*.productId')
    .optional({ checkFalsy: true })
    .isUUID()
    .withMessage('Invalid product ID on line item'),

  body('discountAmount')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Discount amount must be a non-negative number'),

  body('shipping')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Shipping must be a non-negative number'),

  body('tax')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Tax must be a non-negative number'),

  body('dueDate')
    .optional()
    .isISO8601()
    .withMessage('Due date must be a valid date'),

  body('notes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Notes must not exceed 2000 characters'),
];

/**
 * Validation rules for listing invoices
 */
const invoiceQueryValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 200 })
    .withMessage('Limit must be between 1 and 200'),

  query('status')
    .optional()
    .isIn(['PENDING', 'PAID', 'CANCELLED'])
    .withMessage('Invalid status'),

  query('search')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Search query must not exceed 100 characters'),
];

/**
 * Validation rules for a single-invoice lookup (:id)
 */
const getInvoiceValidator = [
  param('id')
    .isUUID()
    .withMessage('Invalid invoice ID'),
];

/**
 * Validation rules for updating invoice status
 */
const updateInvoiceStatusValidator = [
  param('id')
    .isUUID()
    .withMessage('Invalid invoice ID'),

  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(['PENDING', 'PAID', 'CANCELLED'])
    .withMessage('Status must be PENDING, PAID, or CANCELLED'),
];

module.exports = {
  createInvoiceFromOrderValidator,
  createManualInvoiceValidator,
  invoiceQueryValidator,
  getInvoiceValidator,
  updateInvoiceStatusValidator,
};

const { body, param } = require('express-validator');

/**
 * Validation rules for creating a discount code
 */
const createDiscountCodeValidator = [
  body('code')
    .trim()
    .notEmpty()
    .withMessage('Discount code is required')
    .isLength({ min: 3, max: 20 })
    .withMessage('Discount code must be between 3 and 20 characters')
    .matches(/^[A-Z0-9]+$/)
    .withMessage('Discount code must contain only uppercase letters and numbers'),

  body('percentage')
    .notEmpty()
    .withMessage('Discount percentage is required')
    .isInt({ min: 1, max: 100 })
    .withMessage('Discount percentage must be between 1 and 100'),

  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must not exceed 500 characters'),

  body('expiryDate')
    .notEmpty()
    .withMessage('Expiry date is required')
    .isISO8601()
    .withMessage('Invalid date format')
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error('Expiry date must be in the future');
      }
      return true;
    }),

  body('productIds')
    .isArray({ min: 1 })
    .withMessage('At least one product must be selected')
    .custom((value) => {
      if (!value.every(id => typeof id === 'string')) {
        throw new Error('All product IDs must be valid strings');
      }
      return true;
    }),
];

/**
 * Validation rules for updating a discount code
 */
const updateDiscountCodeValidator = [
  param('id')
    .isUUID()
    .withMessage('Invalid discount code ID'),

  body('percentage')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Discount percentage must be between 1 and 100'),

  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must not exceed 500 characters'),

  body('expiryDate')
    .optional()
    .isISO8601()
    .withMessage('Invalid date format')
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error('Expiry date must be in the future');
      }
      return true;
    }),

  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean'),

  body('productIds')
    .optional()
    .isArray({ min: 1 })
    .withMessage('At least one product must be selected')
    .custom((value) => {
      if (!value.every(id => typeof id === 'string')) {
        throw new Error('All product IDs must be valid strings');
      }
      return true;
    }),
];

/**
 * Validation rules for validating a discount code
 */
const validateDiscountCodeValidator = [
  body('code')
    .trim()
    .notEmpty()
    .withMessage('Discount code is required')
    .isLength({ min: 3, max: 20 })
    .withMessage('Invalid discount code format'),

  body('cartItems')
    .isArray({ min: 1 })
    .withMessage('Cart must have at least one item'),
];

/**
 * Validation rules for updating product discount
 */
const updateProductDiscountValidator = [
  param('productId')
    .isUUID()
    .withMessage('Invalid product ID'),

  body('discountPercentage')
    .notEmpty()
    .withMessage('Discount percentage is required')
    .isInt({ min: 0, max: 100 })
    .withMessage('Discount percentage must be between 0 and 100'),
];

module.exports = {
  createDiscountCodeValidator,
  updateDiscountCodeValidator,
  validateDiscountCodeValidator,
  updateProductDiscountValidator,
};
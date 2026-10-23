const { body, param } = require('express-validator');

/**
 * Validation rules for adding item to cart
 */
const addToCartValidator = [
  body('productId')
    .notEmpty()
    .withMessage('Product ID is required')
    .isUUID()
    .withMessage('Invalid product ID'),

  body('quantity')
    .notEmpty()
    .withMessage('Quantity is required')
    .isInt({ min: 1 })
    .withMessage('Quantity must be at least 1'),
];

/**
 * Validation rules for updating cart item
 */
const updateCartItemValidator = [
  param('itemId')
    .isUUID()
    .withMessage('Invalid cart item ID'),

  body('quantity')
    .notEmpty()
    .withMessage('Quantity is required')
    .isInt({ min: 1 })
    .withMessage('Quantity must be at least 1'),
];

/**
 * Validation rules for removing cart item
 */
const removeCartItemValidator = [
  param('itemId')
    .isUUID()
    .withMessage('Invalid cart item ID'),
];

module.exports = {
  addToCartValidator,
  updateCartItemValidator,
  removeCartItemValidator,
};
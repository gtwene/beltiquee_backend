const { body, param, query } = require('express-validator');

/**
 * Validation rules for creating a review
 */
const createReviewValidator = [
  body('productId')
    .notEmpty()
    .withMessage('Product ID is required')
    .isUUID()
    .withMessage('Invalid product ID'),

  body('rating')
    .notEmpty()
    .withMessage('Rating is required')
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5'),

  body('comment')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Comment must not exceed 1000 characters'),
];

/**
 * Validation rules for updating a review
 */
const updateReviewValidator = [
  param('id')
    .isUUID()
    .withMessage('Invalid review ID'),

  body('rating')
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5'),

  body('comment')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Comment must not exceed 1000 characters'),
];

/**
 * Validation rules for getting a single review
 */
const getReviewValidator = [
  param('id')
    .isUUID()
    .withMessage('Invalid review ID'),
];

/**
 * Validation rules for deleting a review
 */
const deleteReviewValidator = [
  param('id')
    .isUUID()
    .withMessage('Invalid review ID'),
];

/**
 * Validation rules for product reviews query
 */
const productReviewsValidator = [
  param('productId')
    .isUUID()
    .withMessage('Invalid product ID'),

  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 1000 })
    .withMessage('Limit must be between 1 and 1000'),

  query('rating')
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5'),
];

module.exports = {
  createReviewValidator,
  updateReviewValidator,
  getReviewValidator,
  deleteReviewValidator,
  productReviewsValidator,
};
const { body, param, query } = require('express-validator');

/**
 * Validation rules for creating a category
 */
const createCategoryValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Category name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Category name must be between 2 and 100 characters'),

  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must not exceed 500 characters'),

  body('image')
    .optional()
    .trim()
    .isURL()
    .withMessage('Image must be a valid URL'),

  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean'),

  // NEW: parentId is optional — null or a valid UUID
  body('parentId')
    .optional({ nullable: true })
    .custom((value) => {
      if (value === null || value === '' || value === undefined) return true;
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(value)) throw new Error('parentId must be a valid UUID');
      return true;
    }),
];

/**
 * Validation rules for updating a category
 */
const updateCategoryValidator = [
  param('id')
    .isUUID()
    .withMessage('Invalid category ID'),

  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Category name must be between 2 and 100 characters'),

  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must not exceed 500 characters'),

  body('image')
    .optional()
    .trim()
    .isURL()
    .withMessage('Image must be a valid URL'),

  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean'),

  // NEW: parentId optional — null to promote to Main, UUID to assign to parent
  body('parentId')
    .optional({ nullable: true })
    .custom((value) => {
      if (value === null || value === '' || value === undefined) return true;
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(value)) throw new Error('parentId must be a valid UUID');
      return true;
    }),
];

/**
 * Validation rules for getting a single category
 */
const getCategoryValidator = [
  param('id')
    .isUUID()
    .withMessage('Invalid category ID'),
];

/**
 * Validation rules for deleting a category
 */
const deleteCategoryValidator = [
  param('id')
    .isUUID()
    .withMessage('Invalid category ID'),
];

/**
 * Validation rules for category query parameters
 */
const categoryQueryValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 1000 })
    .withMessage('Limit must be between 1 and 1000'), // fixed message to match actual max

  query('search')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Search query must not exceed 1000 characters'),

  query('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean'),
];

module.exports = {
  createCategoryValidator,
  updateCategoryValidator,
  getCategoryValidator,
  deleteCategoryValidator,
  categoryQueryValidator,
};
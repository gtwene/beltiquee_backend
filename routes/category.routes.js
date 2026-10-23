const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/category.controller');
const { authenticate, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const {
  createCategoryValidator,
  updateCategoryValidator,
  getCategoryValidator,
  deleteCategoryValidator,
  categoryQueryValidator,
} = require('../validators/category.validator');

// Public routes
router.get('/', categoryQueryValidator, validate, categoryController.getCategories);
router.get('/main', categoryController.getMainCategories); // MUST be before /:id
router.get('/slug/:slug', categoryController.getCategoryBySlug);
router.get('/:id', getCategoryValidator, validate, categoryController.getCategoryById);

// Admin only routes
router.post('/', authenticate, authorize('ADMIN'), createCategoryValidator, validate, categoryController.createCategory);
router.put('/:id', authenticate, authorize('ADMIN'), updateCategoryValidator, validate, categoryController.updateCategory);
router.delete('/:id', authenticate, authorize('ADMIN'), deleteCategoryValidator, validate, categoryController.deleteCategory);

module.exports = router;
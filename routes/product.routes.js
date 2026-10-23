const express = require('express');
const router = express.Router();
const productController = require('../controllers/product.controller');
const { authenticate, optionalAuthenticate, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const {
  createProductValidator,
  updateProductValidator,
  getProductValidator,
  deleteProductValidator,
  productQueryValidator,
} = require('../validators/product.validator');

// Public routes — optionalAuthenticate lets the controller tell whether an
// ADMIN is calling (so it can include costPrice) without requiring login.
router.get('/', optionalAuthenticate, productQueryValidator, validate, productController.getProducts);
router.get('/featured', optionalAuthenticate, productController.getFeaturedProducts);
router.get('/new-arrivals', optionalAuthenticate, productController.getNewArrivals);
router.get('/best-sellers', optionalAuthenticate, productController.getBestSellers);
router.get('/on-sale', optionalAuthenticate, productController.getOnSaleProducts);
router.get('/slug/:slug', optionalAuthenticate, productController.getProductBySlug);
router.get('/:id', optionalAuthenticate, getProductValidator, validate, productController.getProductById);

// Admin only routes
router.post('/', authenticate, authorize('ADMIN'), createProductValidator, validate, productController.createProduct);
router.put('/:id', authenticate, authorize('ADMIN'), updateProductValidator, validate, productController.updateProduct);
router.delete('/:id', authenticate, authorize('ADMIN'), deleteProductValidator, validate, productController.deleteProduct);

module.exports = router;
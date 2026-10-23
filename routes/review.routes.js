const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/review.controller');
const { authenticate } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const {
  createReviewValidator,
  updateReviewValidator,
  getReviewValidator,
  deleteReviewValidator,
  productReviewsValidator,
} = require('../validators/review.validator');

// Public routes
router.get('/product/:productId', productReviewsValidator, validate, reviewController.getProductReviews);

// Protected routes - IMPORTANT: Place specific routes before parameterized routes
router.post('/', authenticate, createReviewValidator, validate, reviewController.createReview);
router.get('/my-reviews', authenticate, reviewController.getUserReviews);
router.get('/:id', getReviewValidator, validate, reviewController.getReviewById);
router.put('/:id', authenticate, updateReviewValidator, validate, reviewController.updateReview);
router.delete('/:id', authenticate, deleteReviewValidator, validate, reviewController.deleteReview);

module.exports = router;
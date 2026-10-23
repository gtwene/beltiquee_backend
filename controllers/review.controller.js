const { asyncHandler } = require('../middlewares/errorhandler');
const reviewService = require('../services/review.service');
const { sendSuccess, sendPaginated } = require('../utils/response');
// const { asyncHandler } = require('../middlewares/errorHandler');

class ReviewController {
  /**
   * Create a new review
   * POST /api/reviews
   */
  createReview = asyncHandler(async (req, res) => {
    const review = await reviewService.createReview(req.user.id, req.body);
    
    sendSuccess(res, 201, 'Review created successfully', review);
  });

  /**
   * Get reviews for a product
   * GET /api/reviews/product/:productId
   */
  getProductReviews = asyncHandler(async (req, res) => {
    const result = await reviewService.getProductReviews(req.params.productId, req.query);
    
    sendPaginated(res, result.reviews, result.page, result.limit, result.total);
  });

  /**
   * Get user's reviews
   * GET /api/reviews/my-reviews
   */
  getUserReviews = asyncHandler(async (req, res) => {
    const reviews = await reviewService.getUserReviews(req.user.id);
    
    sendSuccess(res, 200, 'Reviews retrieved successfully', reviews);
  });

  /**
   * Get review by ID
   * GET /api/reviews/:id
   */
  getReviewById = asyncHandler(async (req, res) => {
    const review = await reviewService.getReviewById(req.params.id);
    
    sendSuccess(res, 200, 'Review retrieved successfully', review);
  });

  /**
   * Update review
   * PUT /api/reviews/:id
   */
  updateReview = asyncHandler(async (req, res) => {
    const review = await reviewService.updateReview(req.user.id, req.params.id, req.body);
    
    sendSuccess(res, 200, 'Review updated successfully', review);
  });

  /**
   * Delete review
   * DELETE /api/reviews/:id
   */
  deleteReview = asyncHandler(async (req, res) => {
    await reviewService.deleteReview(req.user.id, req.params.id);
    
    sendSuccess(res, 200, 'Review deleted successfully');
  });
}

module.exports = new ReviewController();
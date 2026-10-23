const prisma = require('../config/database');
const { AppError } = require('../middlewares/errorhandler');
// const { AppError } = require('../middlewares/errorHandler');

class ReviewService {
  /**
   * Create a new review
   * @param {String} userId - User ID
   * @param {Object} data - Review data
   * @returns {Promise<Object>} Created review
   */
  async createReview(userId, data) {
    const { productId, rating, comment } = data;

    // Verify product exists
    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    // Check if user has already reviewed this product
    const existingReview = await prisma.review.findUnique({
      where: {
        userId_productId: {
          userId,
          productId,
        },
      },
    });

    if (existingReview) {
      throw new AppError('You have already reviewed this product', 400);
    }

    // Optional: Verify user has purchased this product
    const hasPurchased = await prisma.orderItem.findFirst({
      where: {
        productId,
        order: {
          userId,
          status: 'DELIVERED',
        },
      },
    });

    if (!hasPurchased) {
      throw new AppError('You can only review products you have purchased', 400);
    }

    const review = await prisma.review.create({
      data: {
        userId,
        productId,
        rating,
        comment,
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    });

    return review;
  }

  /**
   * Get reviews for a product
   * @param {String} productId - Product ID
   * @param {Object} query - Query parameters
   * @returns {Promise<Object>} Reviews and pagination
   */
  async getProductReviews(productId, query) {
    const { page = 1, limit = 10, rating } = query;
    const skip = (page - 1) * limit;

    // Verify product exists
    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    const where = { productId };

    if (rating) {
      where.rating = parseInt(rating);
    }

    const [reviews, total] = await Promise.all([
      prisma.review.findMany({
        where,
        skip: parseInt(skip),
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      }),
      prisma.review.count({ where }),
    ]);

    // Calculate rating statistics
    const ratingStats = await prisma.review.groupBy({
      by: ['rating'],
      where: { productId },
      _count: { rating: true },
    });

    const avgRating = await prisma.review.aggregate({
      where: { productId },
      _avg: { rating: true },
    });

    return {
      reviews,
      total,
      page,
      limit,
      statistics: {
        averageRating: avgRating._avg.rating || 0,
        totalReviews: total,
        ratingDistribution: ratingStats,
      },
    };
  }

  /**
   * Get user's reviews
   * @param {String} userId - User ID
   * @returns {Promise<Array>} User reviews
   */
  async getUserReviews(userId) {
    const reviews = await prisma.review.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            images: {
              where: { isPrimary: true },
              take: 1,
            },
          },
        },
      },
    });

    return reviews;
  }

  /**
   * Get review by ID
   * @param {String} reviewId - Review ID
   * @returns {Promise<Object>} Review
   */
  async getReviewById(reviewId) {
    const review = await prisma.review.findUnique({
      where: { id: reviewId },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    });

    if (!review) {
      throw new AppError('Review not found', 404);
    }

    return review;
  }

  /**
   * Update review
   * @param {String} userId - User ID
   * @param {String} reviewId - Review ID
   * @param {Object} data - Update data
   * @returns {Promise<Object>} Updated review
   */
  async updateReview(userId, reviewId, data) {
    const { rating, comment } = data;

    // Get review
    const review = await prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new AppError('Review not found', 404);
    }

    // Verify review belongs to user
    if (review.userId !== userId) {
      throw new AppError('Unauthorized', 403);
    }

    const updatedReview = await prisma.review.update({
      where: { id: reviewId },
      data: {
        ...(rating !== undefined && { rating }),
        ...(comment !== undefined && { comment }),
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    });

    return updatedReview;
  }

  /**
   * Delete review
   * @param {String} userId - User ID
   * @param {String} reviewId - Review ID
   * @returns {Promise<Boolean>} Success status
   */
  async deleteReview(userId, reviewId) {
    // Get review
    const review = await prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new AppError('Review not found', 404);
    }

    // Verify review belongs to user
    if (review.userId !== userId) {
      throw new AppError('Unauthorized', 403);
    }

    await prisma.review.delete({
      where: { id: reviewId },
    });

    return true;
  }
}

module.exports = new ReviewService();
const { asyncHandler } = require('../middlewares/errorhandler');
const discountService = require('../services/discount.service');
const { sendSuccess } = require('../utils/response');

class DiscountController {
  /**
   * Create a new discount code (Admin only)
   * POST /api/discounts/codes
   */
  createDiscountCode = asyncHandler(async (req, res) => {
    const discountCode = await discountService.createDiscountCode(req.body);
    sendSuccess(res, 201, 'Discount code created successfully', discountCode);
  });

  /**
   * Get all discount codes (Admin only)
   * GET /api/discounts/codes
   */
  getAllDiscountCodes = asyncHandler(async (req, res) => {
    const discountCodes = await discountService.getAllDiscountCodes(req.query);
    sendSuccess(res, 200, 'Discount codes retrieved successfully', discountCodes);
  });

  /**
   * Get discount code by ID (Admin only)
   * GET /api/discounts/codes/:id
   */
  getDiscountCodeById = asyncHandler(async (req, res) => {
    const discountCode = await discountService.getDiscountCodeById(req.params.id);
    sendSuccess(res, 200, 'Discount code retrieved successfully', discountCode);
  });

  /**
   * Validate discount code (Customer)
   * POST /api/discounts/validate
   */
  validateDiscountCode = asyncHandler(async (req, res) => {
    const { code, cartItems } = req.body;
    const discountDetails = await discountService.validateDiscountCode(code, cartItems);
    sendSuccess(res, 200, 'Discount code is valid', discountDetails);
  });

  /**
   * Update discount code (Admin only)
   * PUT /api/discounts/codes/:id
   */
  updateDiscountCode = asyncHandler(async (req, res) => {
    const discountCode = await discountService.updateDiscountCode(req.params.id, req.body);
    sendSuccess(res, 200, 'Discount code updated successfully', discountCode);
  });

  /**
   * Delete discount code (Admin only)
   * DELETE /api/discounts/codes/:id
   */
  deleteDiscountCode = asyncHandler(async (req, res) => {
    await discountService.deleteDiscountCode(req.params.id);
    sendSuccess(res, 200, 'Discount code deleted successfully');
  });

  /**
   * Update product discount (Admin only)
   * PUT /api/discounts/products/:productId
   */
  updateProductDiscount = asyncHandler(async (req, res) => {
    const { discountPercentage } = req.body;
    const product = await discountService.updateProductDiscount(
      req.params.productId,
      discountPercentage
    );
    sendSuccess(res, 200, 'Product discount updated successfully', product);
  });

  /**
   * Remove product discount (Admin only)
   * DELETE /api/discounts/products/:productId
   */
  removeProductDiscount = asyncHandler(async (req, res) => {
    const product = await discountService.removeProductDiscount(req.params.productId);
    sendSuccess(res, 200, 'Product discount removed successfully', product);
  });

  /**
   * Apply discount to ALL active products (Admin only)
   * POST /api/discounts/storewide
   */
  applyStorewideDiscount = asyncHandler(async (req, res) => {
    const { percentage } = req.body;

    if (!percentage || percentage < 1 || percentage > 100) {
      return res.status(400).json({
        success: false,
        message: 'Percentage must be between 1 and 100',
      });
    }

    const result = await discountService.applyStorewideDiscount(parseInt(percentage));
    sendSuccess(res, 200, 'Storewide discount applied successfully', result);
  });

  /**
   * Remove discount from ALL products (Admin only)
   * DELETE /api/discounts/storewide
   */
  removeStorewideDiscount = asyncHandler(async (req, res) => {
    const result = await discountService.removeStorewideDiscount();
    sendSuccess(res, 200, 'All product discounts removed successfully', result);
  });
}

module.exports = new DiscountController();
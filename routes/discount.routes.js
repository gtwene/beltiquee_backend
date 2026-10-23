const express = require('express');
const router = express.Router();
const discountController = require('../controllers/discount.controller');
const { authenticate, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const {
  createDiscountCodeValidator,
  updateDiscountCodeValidator,
  validateDiscountCodeValidator,
  updateProductDiscountValidator,
} = require('../validators/discount.validator');

// Customer routes
// router.post(
//   '/validate',
//   authenticate,
//   validateDiscountCodeValidator,
//   validate,
//   discountController.validateDiscountCode
// );
router.post(
  '/validate',
  validateDiscountCodeValidator,
  validate,
  discountController.validateDiscountCode
);

// Admin routes - Discount Codes
router.post(
  '/codes',
  authenticate,
  authorize('ADMIN'),
  createDiscountCodeValidator,
  validate,
  discountController.createDiscountCode
);

router.get(
  '/codes',
  authenticate,
  authorize('ADMIN'),
  discountController.getAllDiscountCodes
);

router.get(
  '/codes/:id',
  authenticate,
  authorize('ADMIN'),
  discountController.getDiscountCodeById
);

router.put(
  '/codes/:id',
  authenticate,
  authorize('ADMIN'),
  updateDiscountCodeValidator,
  validate,
  discountController.updateDiscountCode
);

router.delete(
  '/codes/:id',
  authenticate,
  authorize('ADMIN'),
  discountController.deleteDiscountCode
);

// Admin routes - Product Discounts
router.put(
  '/products/:productId',
  authenticate,
  authorize('ADMIN'),
  updateProductDiscountValidator,
  validate,
  discountController.updateProductDiscount
);

router.delete(
  '/products/:productId',
  authenticate,
  authorize('ADMIN'),
  discountController.removeProductDiscount
);

// NEW: Storewide discount routes
router.post(
  '/storewide',
  authenticate,
  authorize('ADMIN'),
  discountController.applyStorewideDiscount
);

router.delete(
  '/storewide',
  authenticate,
  authorize('ADMIN'),
  discountController.removeStorewideDiscount
);

module.exports = router;
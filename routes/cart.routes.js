const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cart.controller');
const { authenticate } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const {
  addToCartValidator,
  updateCartItemValidator,
  removeCartItemValidator,
} = require('../validators/cart.validator');

// All cart routes require authentication
router.use(authenticate);

router.get('/', cartController.getCart);
router.post('/items', addToCartValidator, validate, cartController.addToCart);
router.put('/items/:itemId', updateCartItemValidator, validate, cartController.updateCartItem);
router.delete('/items/:itemId', removeCartItemValidator, validate, cartController.removeCartItem);
router.delete('/', cartController.clearCart);

module.exports = router;
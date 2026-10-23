const { asyncHandler } = require('../middlewares/errorhandler');
const cartService = require('../services/cart.service');
const { sendSuccess } = require('../utils/response');
// const { asyncHandler } = require('../middlewares/errorHandler');

class CartController {
  /**
   * Get user's cart
   * GET /api/cart
   */
  getCart = asyncHandler(async (req, res) => {
    const cart = await cartService.getCart(req.user.id);
    
    sendSuccess(res, 200, 'Cart retrieved successfully', cart);
  });

  /**
   * Add item to cart
   * POST /api/cart/items
   */
  addToCart = asyncHandler(async (req, res) => {
    const cart = await cartService.addToCart(req.user.id, req.body);
    
    sendSuccess(res, 200, 'Item added to cart successfully', cart);
  });

  /**
   * Update cart item quantity
   * PUT /api/cart/items/:itemId
   */
  updateCartItem = asyncHandler(async (req, res) => {
    const cart = await cartService.updateCartItem(req.user.id, req.params.itemId, req.body);
    
    sendSuccess(res, 200, 'Cart item updated successfully', cart);
  });

  /**
   * Remove item from cart
   * DELETE /api/cart/items/:itemId
   */
  removeCartItem = asyncHandler(async (req, res) => {
    const cart = await cartService.removeCartItem(req.user.id, req.params.itemId);
    
    sendSuccess(res, 200, 'Item removed from cart successfully', cart);
  });

  /**
   * Clear cart
   * DELETE /api/cart
   */
  clearCart = asyncHandler(async (req, res) => {
    const cart = await cartService.clearCart(req.user.id);
    
    sendSuccess(res, 200, 'Cart cleared successfully', cart);
  });
}

module.exports = new CartController();
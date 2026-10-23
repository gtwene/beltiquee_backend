const prisma = require('../config/database');
const { AppError } = require('../middlewares/errorhandler');
// const { AppError } = require('../middlewares/errorHandler');

class CartService {
  /**
   * Get user's cart
   * @param {String} userId - User ID
   * @returns {Promise<Object>} Cart with items
   */
  async getCart(userId) {
    let cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
                images: {
                  where: { isPrimary: true },
                  take: 1,
                },
              },
            },
          },
        },
      },
    });

    // Create cart if it doesn't exist
    if (!cart) {
      cart = await prisma.cart.create({
        data: { userId },
        include: {
          items: {
            include: {
              product: {
                include: {
                  category: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                  images: {
                    where: { isPrimary: true },
                    take: 1,
                  },
                },
              },
            },
          },
        },
      });
    }

    // Calculate cart totals
    const subtotal = cart.items.reduce((total, item) => {
      return total + parseFloat(item.product.price) * item.quantity;
    }, 0);

    const itemCount = cart.items.reduce((count, item) => count + item.quantity, 0);

    return {
      ...cart,
      subtotal,
      itemCount,
    };
  }

  /**
   * Add item to cart
   * @param {String} userId - User ID
   * @param {Object} data - Item data
   * @returns {Promise<Object>} Updated cart
   */
  async addToCart(userId, data) {
    const { productId, quantity } = data;

    // Verify product exists and is active
    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    if (!product.isActive) {
      throw new AppError('Product is not available', 400);
    }

    // Check stock availability
    if (product.stock < quantity) {
      throw new AppError(`Only ${product.stock} items available in stock`, 400);
    }

    // Get or create cart
    let cart = await prisma.cart.findUnique({
      where: { userId },
    });

    if (!cart) {
      cart = await prisma.cart.create({
        data: { userId },
      });
    }

    // Check if item already exists in cart
    const existingItem = await prisma.cartItem.findUnique({
      where: {
        cartId_productId: {
          cartId: cart.id,
          productId,
        },
      },
    });

    if (existingItem) {
      // Update quantity
      const newQuantity = existingItem.quantity + quantity;

      if (product.stock < newQuantity) {
        throw new AppError(`Only ${product.stock} items available in stock`, 400);
      }

      await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: newQuantity },
      });
    } else {
      // Add new item to cart
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId,
          quantity,
        },
      });
    }

    // Return updated cart
    return await this.getCart(userId);
  }

  /**
   * Update cart item quantity
   * @param {String} userId - User ID
   * @param {String} itemId - Cart item ID
   * @param {Object} data - Update data
   * @returns {Promise<Object>} Updated cart
   */
  async updateCartItem(userId, itemId, data) {
    const { quantity } = data;

    // Get cart item
    const cartItem = await prisma.cartItem.findUnique({
      where: { id: itemId },
      include: {
        cart: true,
        product: true,
      },
    });

    if (!cartItem) {
      throw new AppError('Cart item not found', 404);
    }

    // Verify cart belongs to user
    if (cartItem.cart.userId !== userId) {
      throw new AppError('Unauthorized', 403);
    }

    // Check stock availability
    if (cartItem.product.stock < quantity) {
      throw new AppError(`Only ${cartItem.product.stock} items available in stock`, 400);
    }

    // Update quantity
    await prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });

    // Return updated cart
    return await this.getCart(userId);
  }

  /**
   * Remove item from cart
   * @param {String} userId - User ID
   * @param {String} itemId - Cart item ID
   * @returns {Promise<Object>} Updated cart
   */
  async removeCartItem(userId, itemId) {
    // Get cart item
    const cartItem = await prisma.cartItem.findUnique({
      where: { id: itemId },
      include: {
        cart: true,
      },
    });

    if (!cartItem) {
      throw new AppError('Cart item not found', 404);
    }

    // Verify cart belongs to user
    if (cartItem.cart.userId !== userId) {
      throw new AppError('Unauthorized', 403);
    }

    // Delete cart item
    await prisma.cartItem.delete({
      where: { id: itemId },
    });

    // Return updated cart
    return await this.getCart(userId);
  }

  /**
   * Clear cart
   * @param {String} userId - User ID
   * @returns {Promise<Object>} Empty cart
   */
  async clearCart(userId) {
    const cart = await prisma.cart.findUnique({
      where: { userId },
    });

    if (!cart) {
      throw new AppError('Cart not found', 404);
    }

    // Delete all cart items
    await prisma.cartItem.deleteMany({
      where: { cartId: cart.id },
    });

    // Return empty cart
    return await this.getCart(userId);
  }
}

module.exports = new CartService();
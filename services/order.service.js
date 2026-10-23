const prisma = require('../config/database');
const { AppError } = require('../middlewares/errorhandler');
const smsService = require('./sms.service');
const inventoryService = require('./inventory.service');

class OrderService {
  /**
   * Generate unique order number
   * @returns {String} Order number
   */
  generateOrderNumber() {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    return `ORD-${timestamp}-${random}`;
  }

  /**
   * Create a new order from cart
   * @param {String} userId - User ID
   * @param {Object} data - Order data
   * @returns {Promise<Object>} Created order
   */
  async createOrder(userId, data) {
    const { addressId, paymentMethod, notes, discountCode } = data;

    // Verify address exists and belongs to user
    const address = await prisma.address.findUnique({
      where: { id: addressId },
    });

    if (!address || address.userId !== userId) {
      throw new AppError('Invalid address', 400);
    }

    // Get user's cart with items
    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new AppError('Cart is empty', 400);
    }

    // Validate stock availability and calculate totals
    let subtotal = 0;
    const orderItems = [];

    for (const item of cart.items) {
      if (!item.product.isActive) {
        throw new AppError(`Product ${item.product.name} is no longer available`, 400);
      }

      if (item.product.stock < item.quantity) {
        throw new AppError(
          `Insufficient stock for ${item.product.name}. Only ${item.product.stock} available`,
          400
        );
      }

      const itemTotal = parseFloat(item.product.price) * item.quantity;
      subtotal += itemTotal;

      orderItems.push({
        productId: item.productId,
        quantity: item.quantity,
        price: item.product.price,
        total: itemTotal,
      });
    }

    // Calculate shipping and tax
    const shipping = 0;
    const tax = 0;

    // Apply discount code if provided (MOVED BEFORE TRANSACTION)
    let discountAmount = 0;
    let validDiscountCode = null;

    if (discountCode) {
      try {
        const discountService = require('./discount.service');
        const discountDetails = await discountService.validateDiscountCode(
          discountCode,
          cart.items.map(item => ({
            productId: item.productId,
            price: item.product.price,
            quantity: item.quantity,
            product: item.product
          }))
        );
        
        discountAmount = parseFloat(discountDetails.totalDiscount);
        validDiscountCode = discountCode.toUpperCase();
        
        console.log(`Discount code ${validDiscountCode} applied: GHS ${discountAmount}`);
      } catch (error) {
        console.error('Discount code error:', error.message);
        // Don't fail order if discount code is invalid
      }
    }

    // Calculate total with discount
    const total = subtotal + shipping + tax - discountAmount;

    // Generate order number
    const orderNumber = this.generateOrderNumber();

    // Create order in transaction with increased timeout
    const order = await prisma.$transaction(async (tx) => {
      // Create order
      const newOrder = await tx.order.create({
        data: {
          orderNumber,
          userId,
          addressId,
          subtotal,
          shipping,
          tax,
          discountCode: validDiscountCode,
          discountAmount: discountAmount,
          total,
          paymentMethod,
          notes,
          items: {
            create: orderItems,
          },
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
          address: true,
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
              phone: true,
            },
          },
        },
      });

      // Update product stock (logged as a SALE movement for the inventory audit trail)
      for (const item of cart.items) {
        await inventoryService.adjustStock({
          productId: item.productId,
          quantityChange: -item.quantity,
          type: 'SALE',
          reference: orderNumber,
          tx,
        });
      }

      // Clear cart
      await tx.cartItem.deleteMany({
        where: { cartId: cart.id },
      });

      return newOrder;
    }, {
      maxWait: 10000, // Maximum time to wait for transaction to start (10s)
      timeout: 15000, // Maximum time for transaction to complete (15s)
    });

    // Increment discount code usage count (MOVED OUTSIDE TRANSACTION)
    if (validDiscountCode) {
      try {
        const discountService = require('./discount.service');
        await discountService.applyDiscountCode(validDiscountCode);
      } catch (error) {
        console.error('Failed to increment discount code usage:', error.message);
      }
    }

    // Send order placed SMS
    try {
      await smsService.sendOrderPlacedSMS(
        order.user.phone || order.address.phone,
        `${order.user.firstName} ${order.user.lastName}`,
        order.orderNumber,
        order.total,
        order.items.length
      );
    } catch (smsError) {
      console.error('Failed to send order SMS:', smsError.message);
    }

    return order;
  }

  /**
   * Get all orders for a user
   * @param {String} userId - User ID
   * @param {Object} query - Query parameters
   * @returns {Promise<Object>} Orders and pagination
   */
  async getUserOrders(userId, query) {
    const { page = 1, limit = 10, status, paymentStatus, startDate, endDate } = query;
    const skip = (page - 1) * limit;

    const where = { userId };

    if (status) {
      where.status = status;
    }

    if (paymentStatus) {
      where.paymentStatus = paymentStatus;
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip: parseInt(skip),
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          items: {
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
          },
          address: true,
        },
      }),
      prisma.order.count({ where }),
    ]);

    return { orders, total, page, limit };
  }

  /**
   * Get all orders (admin)
   * @param {Object} query - Query parameters
   * @returns {Promise<Object>} Orders and pagination
   */
  async getAllOrders(query) {
    const { page = 1, limit = 10, status, paymentStatus, startDate, endDate } = query;
    const skip = (page - 1) * limit;

    const where = {};

    if (status) {
      where.status = status;
    }

    if (paymentStatus) {
      where.paymentStatus = paymentStatus;
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip: parseInt(skip),
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                },
              },
            },
          },
          address: true,
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      }),
      prisma.order.count({ where }),
    ]);

    return { orders, total, page, limit };
  }

  /**
   * Get order by ID
   * @param {String} userId - User ID
   * @param {String} orderId - Order ID
   * @returns {Promise<Object>} Order
   */
  async getOrderById(userId, orderId) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            product: {
              include: {
                images: {
                  where: { isPrimary: true },
                  take: 1,
                },
              },
            },
          },
        },
        address: true,
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    // Verify order belongs to user
    if (userId && order.userId !== userId) {
      throw new AppError('Unauthorized', 403);
    }

    return order;
  }

  /**
   * Update order status
   * @param {String} orderId - Order ID
   * @param {String} status - New status
   * @returns {Promise<Object>} Updated order
   */
  async updateOrderStatus(orderId, status) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: { status },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        address: true,
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
      },
    });

    // Send status update SMS
    if (['PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].includes(status)) {
      try {
        await smsService.sendOrderStatusUpdateSMS(
          updatedOrder.user.phone || updatedOrder.address.phone,
          `${updatedOrder.user.firstName} ${updatedOrder.user.lastName}`,
          updatedOrder.orderNumber,
          status
        );
      } catch (smsError) {
        console.error('Failed to send status update SMS:', smsError.message);
      }
    }

    return updatedOrder;
  }

  /**
   * Update payment status
   * @param {String} orderId - Order ID
   * @param {String} paymentStatus - New payment status
   * @returns {Promise<Object>} Updated order
   */
  async updatePaymentStatus(orderId, paymentStatus) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: { paymentStatus },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        address: true,
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
      },
    });

    // Send payment success SMS
    if (paymentStatus === 'COMPLETED') {
      try {
        await smsService.sendPaymentSuccessSMS(
          updatedOrder.user.phone || updatedOrder.address.phone,
          `${updatedOrder.user.firstName} ${updatedOrder.user.lastName}`,
          updatedOrder.orderNumber,
          updatedOrder.total
        );
      } catch (smsError) {
        console.error('Failed to send payment SMS:', smsError.message);
      }
    }

    return updatedOrder;
  }

  /**
   * Cancel order
   * @param {String} userId - User ID
   * @param {String} orderId - Order ID
   * @returns {Promise<Object>} Cancelled order
   */
  async cancelOrder(userId, orderId) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
      },
    });

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    // Verify order belongs to user
    if (order.userId !== userId) {
      throw new AppError('Unauthorized', 403);
    }

    // Check if order can be cancelled
    if (['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(order.status)) {
      throw new AppError(`Cannot cancel order with status: ${order.status}`, 400);
    }

    // Update order and restore stock
    const cancelledOrder = await prisma.$transaction(async (tx) => {
      // Restore product stock (logged as an ORDER_CANCELLED movement)
      for (const item of order.items) {
        await inventoryService.adjustStock({
          productId: item.productId,
          quantityChange: item.quantity,
          type: 'ORDER_CANCELLED',
          reference: order.orderNumber,
          tx,
        });
      }

      // Update order status
      return await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'CANCELLED',
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
          address: true,
        },
      });
    });

    return cancelledOrder;
  }
}

module.exports = new OrderService();
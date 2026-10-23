const prisma = require('../config/database');
const { AppError } = require('../middlewares/errorhandler');

class DiscountService {

  // ─────────────────────────────────────────────
  // GLOBAL DISCOUNT (product-level, auto-applies)
  // Admin applies this directly to a product or
  // all products. Shows strikethrough on product page.
  // ─────────────────────────────────────────────

  /**
   * Apply a global discount to a single product
   * @param {String} productId
   * @param {Number} discountPercentage - 0 to remove, 1-100 to apply
   */
  async updateProductDiscount(productId, discountPercentage) {
    if (discountPercentage < 0 || discountPercentage > 100)
      throw new AppError('Discount percentage must be between 0 and 100', 400);

    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new AppError('Product not found', 404);

    if (discountPercentage === 0) {
      // Remove discount — restore original price
      return await prisma.product.update({
        where: { id: productId },
        data: {
          price: product.originalPrice || product.price,
          originalPrice: null,
          discountPercentage: 0
        }
      });
    }

    // Save original price only once (don't overwrite if already discounted)
    const originalPrice = product.originalPrice || product.price;
    const newPrice = parseFloat(originalPrice) - (parseFloat(originalPrice) * discountPercentage / 100);

    return await prisma.product.update({
      where: { id: productId },
      data: {
        originalPrice,
        discountPercentage,
        price: newPrice
      }
    });
  }

  /**
   * Apply a global discount to ALL products at once (storewide sale)
   * @param {Number} discountPercentage
   */
  async applyStorewideDiscount(discountPercentage) {
    if (discountPercentage < 1 || discountPercentage > 100)
      throw new AppError('Discount percentage must be between 1 and 100', 400);

    const products = await prisma.product.findMany({
      where: { isActive: true }
    });

    // Update each product preserving its own originalPrice
    const updates = products.map(product => {
      const originalPrice = product.originalPrice || product.price;
      const newPrice = parseFloat(originalPrice) - (parseFloat(originalPrice) * discountPercentage / 100);

      return prisma.product.update({
        where: { id: product.id },
        data: { originalPrice, discountPercentage, price: newPrice }
      });
    });

    await prisma.$transaction(updates);

    return { message: `Storewide ${discountPercentage}% discount applied to ${products.length} products` };
  }

  /**
   * Remove discount from ALL products
   */
  async removeStorewideDiscount() {
    const products = await prisma.product.findMany({
      where: { isActive: true, discountPercentage: { gt: 0 } }
    });

    const updates = products.map(product =>
      prisma.product.update({
        where: { id: product.id },
        data: {
          price: product.originalPrice || product.price,
          originalPrice: null,
          discountPercentage: 0
        }
      })
    );

    await prisma.$transaction(updates);

    return { message: `Discount removed from ${products.length} products` };
  }

  /**
   * Remove discount from a single product
   * @param {String} productId
   */
  async removeProductDiscount(productId) {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new AppError('Product not found', 404);

    return await prisma.product.update({
      where: { id: productId },
      data: {
        price: product.originalPrice || product.price,
        originalPrice: null,
        discountPercentage: 0
      }
    });
  }


  // ─────────────────────────────────────────────
  // CODE-BASED DISCOUNT (checkout only, optional)
  // Admin assigns a code to specific products.
  // No strikethrough on product page.
  // Customer optionally enters code at checkout.
  // ─────────────────────────────────────────────

  /**
   * Create a discount code for specific products
   */
  async createDiscountCode(data) {
    const { code, percentage, description, expiryDate, productIds, maxUsage } = data;

    if (!productIds || productIds.length === 0)
      throw new AppError('At least one product must be assigned to a discount code', 400);

    const existing = await prisma.discountCode.findUnique({
      where: { code: code.toUpperCase() }
    });
    if (existing) throw new AppError('Discount code already exists', 400);

    if (percentage < 1 || percentage > 100)
      throw new AppError('Discount percentage must be between 1 and 100', 400);

    if (new Date(expiryDate) <= new Date())
      throw new AppError('Expiry date must be in the future', 400);

    return await prisma.discountCode.create({
      data: {
        code: code.toUpperCase(),
        percentage,
        description,
        expiryDate: new Date(expiryDate),
        maxUsage: maxUsage ?? null,
        products: {
          create: productIds.map(productId => ({ productId }))
        }
      },
      include: {
        products: {
          include: {
            product: { select: { id: true, name: true, slug: true, price: true } }
          }
        }
      }
    });
  }

  /**
   * Validate a discount code at checkout
   * - Only applies to products assigned to the code
   * - If a product already has a global (product-level) discount,
   *   the higher percentage wins
   * - Customer can skip entering the code entirely (handled at controller level)
   */
  async validateDiscountCode(code, cartItems) {
    const discountCode = await prisma.discountCode.findUnique({
      where: { code: code.toUpperCase() },
      include: { products: true }
    });

    if (!discountCode) throw new AppError('Invalid discount code', 400);
    if (new Date(discountCode.expiryDate) < new Date()) throw new AppError('This discount code has expired', 400);
    if (!discountCode.isActive) throw new AppError('This discount code is no longer active', 400);

    // Check usage cap if set
    if (discountCode.maxUsage !== null && discountCode.usageCount >= discountCode.maxUsage)
      throw new AppError('This discount code has reached its usage limit', 400);

    const eligibleProductIds = discountCode.products.map(p => p.productId);

    let totalDiscount = 0;
    const discountedItems = [];

    for (const item of cartItems) {
      // Skip products not assigned to this code
      if (!eligibleProductIds.includes(item.productId)) continue;

      const itemPrice = parseFloat(item.price);
      const itemTotal = itemPrice * item.quantity;

      // Product may already have a global discount (discountPercentage on product)
      // Use whichever is higher — code % or product's own %
      const productDiscountPct = item.product?.discountPercentage ?? 0;
      const codeDiscountPct = discountCode.percentage;
      const applicablePercentage = Math.max(productDiscountPct, codeDiscountPct);

      // The base price to discount from is the originalPrice if it exists
      // (meaning product already has a global discount applied)
      // We recalculate from originalPrice so we're always discounting from true original
      const basePrice = parseFloat(item.product?.originalPrice || item.price);
      const baseTotal = basePrice * item.quantity;

      const itemDiscount = (baseTotal * applicablePercentage) / 100;
      const discountedPrice = basePrice - (basePrice * applicablePercentage / 100);

      totalDiscount += itemDiscount;

      discountedItems.push({
        productId: item.productId,
        productName: item.product?.name,
        originalPrice: basePrice,           // true original (before any discount)
        currentPrice: itemPrice,            // what they'd pay without the code
        discountPercentage: applicablePercentage,
        discountedPrice,                    // what they pay with the code
        originalTotal: baseTotal,
        discountedTotal: baseTotal - itemDiscount,
        saving: itemDiscount,
        discountSource: codeDiscountPct >= productDiscountPct ? 'CODE' : 'PRODUCT'
      });
    }

    if (totalDiscount === 0)
      throw new AppError('This discount code does not apply to any items in your cart', 400);

    return {
      code: discountCode.code,
      percentage: discountCode.percentage,
      totalDiscount,
      discountedItems,
      description: discountCode.description
    };
  }

  /**
   * Increment usage count after order is placed
   */
  async applyDiscountCode(code) {
    await prisma.discountCode.update({
      where: { code: code.toUpperCase() },
      data: { usageCount: { increment: 1 } }
    });
  }

  /**
   * Get all discount codes
   */
  async getAllDiscountCodes(query = {}) {
    const { includeExpired = false, includeInactive = false } = query;

    const where = {};
    if (!includeExpired) where.expiryDate = { gte: new Date() };
    if (!includeInactive) where.isActive = true;

    return await prisma.discountCode.findMany({
      where,
      include: {
        products: {
          include: {
            product: { select: { id: true, name: true, slug: true, price: true } }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  /**
   * Get discount code by ID
   */
  async getDiscountCodeById(id) {
    const discountCode = await prisma.discountCode.findUnique({
      where: { id },
      include: {
        products: {
          include: {
            product: { select: { id: true, name: true, slug: true, price: true } }
          }
        }
      }
    });

    if (!discountCode) throw new AppError('Discount code not found', 404);
    return discountCode;
  }

  /**
   * Update discount code
   */
  async updateDiscountCode(id, data) {
    const { percentage, description, expiryDate, isActive, productIds, maxUsage } = data;

    if (percentage && (percentage < 1 || percentage > 100))
      throw new AppError('Discount percentage must be between 1 and 100', 400);

    if (expiryDate && new Date(expiryDate) <= new Date())
      throw new AppError('Expiry date must be in the future', 400);

    const updateData = {
      ...(percentage && { percentage }),
      ...(description !== undefined && { description }),
      ...(expiryDate && { expiryDate: new Date(expiryDate) }),
      ...(isActive !== undefined && { isActive }),
      ...(maxUsage !== undefined && { maxUsage })
    };

    if (productIds) {
      if (productIds.length === 0)
        throw new AppError('At least one product must be assigned to a discount code', 400);

      await prisma.discountCodeProduct.deleteMany({ where: { discountCodeId: id } });
      updateData.products = {
        create: productIds.map(productId => ({ productId }))
      };
    }

    return await prisma.discountCode.update({
      where: { id },
      data: updateData,
      include: {
        products: {
          include: {
            product: { select: { id: true, name: true, slug: true, price: true } }
          }
        }
      }
    });
  }

  /**
   * Delete discount code
   */
  async deleteDiscountCode(id) {
    await prisma.discountCode.delete({ where: { id } });
  }
}

module.exports = new DiscountService();
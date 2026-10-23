const prisma = require('../config/database');
const { AppError } = require('../middlewares/errorhandler');

class InventoryService {
  /**
   * Core stock adjustment — every stock change in the system should go
   * through this so it's captured in the inventory log.
   * @param {Object} params
   * @param {String} params.productId
   * @param {Number} params.quantityChange - positive to add stock, negative to remove
   * @param {String} params.type - InventoryChangeType (RESTOCK, ADJUSTMENT, DAMAGED, SALE, ORDER_CANCELLED)
   * @param {String} [params.reason] - free-text note (required for ADJUSTMENT/DAMAGED)
   * @param {String} [params.reference] - e.g. order number
   * @param {String} [params.userId] - admin making a manual change; omit for system-triggered entries
   * @param {Object} [params.tx] - optional existing Prisma transaction client to run inside
   * @returns {Promise<Object>} { product, log }
   */
  async adjustStock({ productId, quantityChange, type, reason, reference, userId, tx }) {
    if (!quantityChange || quantityChange === 0) {
      throw new AppError('Quantity change cannot be zero', 400);
    }

    const readClient = tx || prisma;
    const product = await readClient.product.findUnique({ where: { id: productId } });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    const newStock = product.stock + quantityChange;

    if (newStock < 0) {
      throw new AppError(
        `Cannot remove ${Math.abs(quantityChange)} units — only ${product.stock} in stock`,
        400
      );
    }

    const run = async (txClient) => {
      const updatedProduct = await txClient.product.update({
        where: { id: productId },
        data: { stock: newStock },
      });

      const log = await txClient.inventoryLog.create({
        data: {
          productId,
          type,
          quantityChange,
          previousStock: product.stock,
          newStock,
          reason: reason || null,
          reference: reference || null,
          userId: userId || null,
        },
      });

      return { product: updatedProduct, log };
    };

    // If we were handed an existing transaction client, use it directly
    // instead of opening a nested transaction.
    if (tx) {
      return run(tx);
    }

    return prisma.$transaction((txClient) => run(txClient));
  }

  /**
   * Restock a product (admin adds new inventory)
   */
  async restockProduct(productId, quantity, userId, reason) {
    if (!quantity || quantity <= 0) {
      throw new AppError('Restock quantity must be a positive number', 400);
    }

    return this.adjustStock({
      productId,
      quantityChange: Math.round(quantity),
      type: 'RESTOCK',
      reason,
      userId,
    });
  }

  /**
   * Mark stock as damaged/lost/expired (removes stock)
   */
  async markDamaged(productId, quantity, userId, reason) {
    if (!quantity || quantity <= 0) {
      throw new AppError('Quantity must be a positive number', 400);
    }

    if (!reason) {
      throw new AppError('A reason is required when marking stock as damaged', 400);
    }

    return this.adjustStock({
      productId,
      quantityChange: -Math.round(quantity),
      type: 'DAMAGED',
      reason,
      userId,
    });
  }

  /**
   * Correct stock to an exact count (e.g. after a physical stock take)
   */
  async setStockCount(productId, newStockValue, userId, reason) {
    if (newStockValue === undefined || newStockValue === null || newStockValue < 0) {
      throw new AppError('New stock value must be a non-negative number', 400);
    }

    if (!reason) {
      throw new AppError('A reason is required for a stock correction', 400);
    }

    const product = await prisma.product.findUnique({ where: { id: productId } });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    const quantityChange = Math.round(newStockValue) - product.stock;

    if (quantityChange === 0) {
      throw new AppError('New stock value matches the current stock — nothing to update', 400);
    }

    return this.adjustStock({
      productId,
      quantityChange,
      type: 'ADJUSTMENT',
      reason,
      userId,
    });
  }

  /**
   * Update a product's low-stock alert threshold
   */
  async updateLowStockThreshold(productId, threshold) {
    if (threshold === undefined || threshold === null || threshold < 0) {
      throw new AppError('Low stock threshold must be a non-negative number', 400);
    }

    const product = await prisma.product.findUnique({ where: { id: productId } });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    return prisma.product.update({
      where: { id: productId },
      data: { lowStockThreshold: Math.round(threshold) },
    });
  }

  /**
   * Get paginated inventory logs, optionally filtered by product or type
   */
  async getInventoryLogs(query) {
    const { productId, type, page = 1, limit = 20 } = query;

    const where = {};
    if (productId) where.productId = productId;
    if (type) where.type = type;

    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      prisma.inventoryLog.findMany({
        where,
        skip: parseInt(skip),
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          product: {
            select: { id: true, name: true, sku: true },
          },
          user: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      }),
      prisma.inventoryLog.count({ where }),
    ]);

    return { logs, total, page: parseInt(page), limit: parseInt(limit) };
  }

  /**
   * Products at or below their low-stock threshold (but still in stock)
   */
  async getLowStockProducts() {
    // lowStockThreshold varies per product, so filter in JS after a narrow query
    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        stock: { gt: 0 },
      },
      select: {
        id: true,
        name: true,
        sku: true,
        stock: true,
        lowStockThreshold: true,
        category: { select: { id: true, name: true } },
        images: { where: { isPrimary: true }, take: 1 },
      },
      orderBy: { stock: 'asc' },
    });

    return products.filter((p) => p.stock <= p.lowStockThreshold);
  }

  /**
   * Products completely out of stock
   */
  async getOutOfStockProducts() {
    return prisma.product.findMany({
      where: {
        isActive: true,
        stock: 0,
      },
      select: {
        id: true,
        name: true,
        sku: true,
        stock: true,
        lowStockThreshold: true,
        category: { select: { id: true, name: true } },
        images: { where: { isPrimary: true }, take: 1 },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  /**
   * High-level inventory stats for a dashboard widget
   */
  async getInventorySummary() {
    const [totalProducts, stockAgg, outOfStockCount, lowStockProducts] = await Promise.all([
      prisma.product.count({ where: { isActive: true } }),
      prisma.product.aggregate({
        where: { isActive: true },
        _sum: { stock: true },
      }),
      prisma.product.count({ where: { isActive: true, stock: 0 } }),
      this.getLowStockProducts(),
    ]);

    // Inventory value = sum(stock * costPrice) for products that have a cost price set
    const productsWithCost = await prisma.product.findMany({
      where: { isActive: true, costPrice: { not: null } },
      select: { stock: true, costPrice: true },
    });

    const inventoryValue = productsWithCost.reduce(
      (sum, p) => sum + p.stock * parseFloat(p.costPrice || 0),
      0
    );

    return {
      totalProducts,
      totalStockUnits: stockAgg._sum.stock || 0,
      outOfStockCount,
      lowStockCount: lowStockProducts.length,
      inventoryValue,
    };
  }
}

module.exports = new InventoryService();
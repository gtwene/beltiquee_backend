const { asyncHandler } = require('../middlewares/errorhandler');
const inventoryService = require('../services/inventory.service');
const { sendSuccess } = require('../utils/response');

class InventoryController {
  /**
   * Restock a product
   * POST /api/inventory/:productId/restock
   */
  restock = asyncHandler(async (req, res) => {
    const { quantity, reason } = req.body;
    const result = await inventoryService.restockProduct(
      req.params.productId,
      quantity,
      req.user.id,
      reason
    );

    sendSuccess(res, 200, 'Stock restocked successfully', result);
  });

  /**
   * Mark stock as damaged/lost/expired
   * POST /api/inventory/:productId/damage
   */
  markDamaged = asyncHandler(async (req, res) => {
    const { quantity, reason } = req.body;
    const result = await inventoryService.markDamaged(
      req.params.productId,
      quantity,
      req.user.id,
      reason
    );

    sendSuccess(res, 200, 'Stock adjusted for damaged/lost items', result);
  });

  /**
   * Correct stock to an exact count
   * POST /api/inventory/:productId/adjust
   */
  adjustCount = asyncHandler(async (req, res) => {
    const { newStock, reason } = req.body;
    const result = await inventoryService.setStockCount(
      req.params.productId,
      newStock,
      req.user.id,
      reason
    );

    sendSuccess(res, 200, 'Stock count corrected successfully', result);
  });

  /**
   * Update a product's low-stock threshold
   * PUT /api/inventory/:productId/threshold
   */
  updateThreshold = asyncHandler(async (req, res) => {
    const { threshold } = req.body;
    const product = await inventoryService.updateLowStockThreshold(
      req.params.productId,
      threshold
    );

    sendSuccess(res, 200, 'Low stock threshold updated successfully', product);
  });

  /**
   * Get inventory movement logs (optionally filtered by product/type)
   * GET /api/inventory/logs
   */
  getLogs = asyncHandler(async (req, res) => {
    const result = await inventoryService.getInventoryLogs(req.query);

    sendSuccess(res, 200, 'Inventory logs retrieved successfully', result);
  });

  /**
   * Get products at/below their low-stock threshold
   * GET /api/inventory/low-stock
   */
  getLowStock = asyncHandler(async (req, res) => {
    const products = await inventoryService.getLowStockProducts();

    sendSuccess(res, 200, 'Low stock products retrieved successfully', products);
  });

  /**
   * Get out-of-stock products
   * GET /api/inventory/out-of-stock
   */
  getOutOfStock = asyncHandler(async (req, res) => {
    const products = await inventoryService.getOutOfStockProducts();

    sendSuccess(res, 200, 'Out of stock products retrieved successfully', products);
  });

  /**
   * Get inventory summary stats for a dashboard widget
   * GET /api/inventory/summary
   */
  getSummary = asyncHandler(async (req, res) => {
    const summary = await inventoryService.getInventorySummary();

    sendSuccess(res, 200, 'Inventory summary retrieved successfully', summary);
  });
}

module.exports = new InventoryController();
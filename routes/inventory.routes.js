const express = require('express');
const router = express.Router();
const inventoryController = require('../controllers/inventory.controller');
const { authenticate, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const {
  restockValidator,
  damageValidator,
  adjustCountValidator,
  updateThresholdValidator,
  getLogsValidator,
} = require('../validators/inventory.validator');

// All inventory routes are admin-only
router.use(authenticate, authorize('ADMIN'));

router.get('/summary', inventoryController.getSummary);
router.get('/low-stock', inventoryController.getLowStock);
router.get('/out-of-stock', inventoryController.getOutOfStock);
router.get('/logs', getLogsValidator, validate, inventoryController.getLogs);

router.post('/:productId/restock', restockValidator, validate, inventoryController.restock);
router.post('/:productId/damage', damageValidator, validate, inventoryController.markDamaged);
router.post('/:productId/adjust', adjustCountValidator, validate, inventoryController.adjustCount);
router.put('/:productId/threshold', updateThresholdValidator, validate, inventoryController.updateThreshold);

module.exports = router;
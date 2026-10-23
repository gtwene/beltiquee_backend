const express = require('express');
const router = express.Router();
const invoiceController = require('../controllers/invoice.controller');
const { authenticate, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const {
  createInvoiceFromOrderValidator,
  createManualInvoiceValidator,
  invoiceQueryValidator,
  getInvoiceValidator,
  updateInvoiceStatusValidator,
} = require('../validators/invoice.validator');

// Everything here is admin-only — invoices carry cost/margin-sensitive
// business data and are issued by staff, not customers.
router.use(authenticate, authorize('ADMIN'));

router.get('/', invoiceQueryValidator, validate, invoiceController.getInvoices);
router.post('/', createManualInvoiceValidator, validate, invoiceController.createManual);
router.post(
  '/from-order/:orderId',
  createInvoiceFromOrderValidator,
  validate,
  invoiceController.createFromOrder
);
// Must come before '/:id' — otherwise Express would match "sales-summary" as an :id
router.get('/sales-summary', invoiceController.getSalesSummary);
router.get('/:id', getInvoiceValidator, validate, invoiceController.getInvoiceById);
router.get('/:id/pdf', getInvoiceValidator, validate, invoiceController.downloadPdf);
router.patch(
  '/:id/status',
  updateInvoiceStatusValidator,
  validate,
  invoiceController.updateStatus
);

module.exports = router;
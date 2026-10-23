const { asyncHandler } = require('../middlewares/errorhandler');
const invoiceService = require('../services/invoice.service');
const { sendSuccess, sendPaginated } = require('../utils/response');
const { streamInvoicePdf } = require('../utils/invoicePdf');

class InvoiceController {
  /**
   * Generate an invoice from an existing order
   * POST /api/invoices/from-order/:orderId
   */
  createFromOrder = asyncHandler(async (req, res) => {
    const invoice = await invoiceService.createFromOrder(
      req.params.orderId,
      req.body,
      req.user.id
    );

    sendSuccess(res, 201, 'Invoice created from order', invoice);
  });

  /**
   * Create a manual invoice (not tied to an order)
   * POST /api/invoices
   */
  createManual = asyncHandler(async (req, res) => {
    const invoice = await invoiceService.createManual(req.body, req.user.id);

    sendSuccess(res, 201, 'Invoice created', invoice);
  });

  /**
   * List invoices (paginated, filterable)
   * GET /api/invoices
   */
  getInvoices = asyncHandler(async (req, res) => {
    const { invoices, total, page, limit } = await invoiceService.getInvoices(req.query);

    sendPaginated(res, invoices, page, limit, total);
  });

  /**
   * Get a single invoice
   * GET /api/invoices/:id
   */
  getInvoiceById = asyncHandler(async (req, res) => {
    const invoice = await invoiceService.getInvoiceById(req.params.id);

    sendSuccess(res, 200, 'Invoice retrieved successfully', invoice);
  });

  /**
   * Update invoice status (PENDING / PAID / CANCELLED). For a manual
   * invoice this is also what triggers (or reverses) the inventory and
   * revenue/profit effect — see invoice.service.js for the full rules.
   * PATCH /api/invoices/:id/status
   */
  updateStatus = asyncHandler(async (req, res) => {
    const invoice = await invoiceService.updateStatus(req.params.id, req.body.status, req.user.id);

    sendSuccess(res, 200, 'Invoice status updated', invoice);
  });

  /**
   * Revenue / cost / profit realized from manual invoices marked Paid —
   * powers the dashboard's sales summary.
   * GET /api/invoices/sales-summary
   */
  getSalesSummary = asyncHandler(async (req, res) => {
    const summary = await invoiceService.getSalesSummary();

    sendSuccess(res, 200, 'Sales summary retrieved successfully', summary);
  });

  /**
   * Download an invoice as a PDF
   * GET /api/invoices/:id/pdf
   */
  downloadPdf = asyncHandler(async (req, res) => {
    const invoice = await invoiceService.getInvoiceById(req.params.id);

    streamInvoicePdf(invoice, res);
  });
}

module.exports = new InvoiceController();
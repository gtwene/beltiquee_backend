const PDFDocument = require('pdfkit');

// Letterhead details — override via .env so this doesn't need a code change
// to update. Defaults match the storefront's existing branding.
const BUSINESS = {
  name: process.env.BUSINESS_NAME || 'Beltique Clothings',
  email: process.env.BUSINESS_EMAIL || 'beltiquee1@gmail.com',
  phone: process.env.BUSINESS_PHONE || '0559096679',
  address: process.env.BUSINESS_ADDRESS || 'Accra, Ghana',
};

const CURRENCY = process.env.INVOICE_CURRENCY || 'GHS';

const STATUS_COLOR = {
  PENDING: '#B45309', // amber
  PAID: '#15803D', // green
  CANCELLED: '#B91C1C', // red
};

const money = (value) => `${CURRENCY} ${Number(value || 0).toFixed(2)}`;

const formatDate = (date) =>
  date
    ? new Date(date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

/**
 * Render an invoice as a PDF and pipe it straight into an Express
 * response. Kept deliberately simple (no external template engine) so
 * it has no extra runtime dependencies beyond pdfkit.
 * @param {Object} invoice - Invoice record with `items` (and optionally `order`) included
 * @param {import('express').Response} res
 */
function streamInvoicePdf(invoice, res) {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="invoice-${invoice.invoiceNumber}.pdf"`
  );

  doc.pipe(res);

  // ── Letterhead ──────────────────────────────────────────────
  doc.fontSize(20).fillColor('#111827').text(BUSINESS.name, { continued: false });
  doc.fontSize(9).fillColor('#6B7280');
  [BUSINESS.address, BUSINESS.phone, BUSINESS.email].filter(Boolean).forEach((line) => {
    doc.text(line);
  });

  const headerRightX = 350;
  const headerTopY = 50;
  doc
    .fontSize(22)
    .fillColor('#111827')
    .text('INVOICE', headerRightX, headerTopY, { align: 'right' });

  doc.fontSize(10).fillColor('#374151');
  doc.text(`Invoice #: ${invoice.invoiceNumber}`, headerRightX, doc.y + 4, { align: 'right' });
  doc.text(`Issue date: ${formatDate(invoice.issueDate)}`, headerRightX, doc.y, { align: 'right' });
  if (invoice.dueDate) {
    doc.text(`Due date: ${formatDate(invoice.dueDate)}`, headerRightX, doc.y, { align: 'right' });
  }
  if (invoice.order?.orderNumber) {
    doc.text(`Order #: ${invoice.order.orderNumber}`, headerRightX, doc.y, { align: 'right' });
  }

  const statusColor = STATUS_COLOR[invoice.status] || '#374151';
  doc.fontSize(10).fillColor(statusColor).text(invoice.status, headerRightX, doc.y + 4, {
    align: 'right',
  });

  doc.moveDown(2);
  doc
    .strokeColor('#E5E7EB')
    .moveTo(50, doc.y)
    .lineTo(545, doc.y)
    .stroke();
  doc.moveDown(1);

  // ── Bill to ─────────────────────────────────────────────────
  doc.fontSize(10).fillColor('#6B7280').text('BILL TO');
  doc.fontSize(11).fillColor('#111827').text(invoice.customerName);
  doc.fontSize(9).fillColor('#374151');
  if (invoice.customerEmail) doc.text(invoice.customerEmail);
  if (invoice.customerPhone) doc.text(invoice.customerPhone);
  if (invoice.billingAddress) doc.text(invoice.billingAddress);

  doc.moveDown(1.5);

  // ── Line items table ────────────────────────────────────────
  const tableTop = doc.y;
  const col = { desc: 50, qty: 330, unit: 390, total: 475 };

  doc.fontSize(9).fillColor('#6B7280');
  doc.text('DESCRIPTION', col.desc, tableTop);
  doc.text('QTY', col.qty, tableTop, { width: 50, align: 'right' });
  doc.text('UNIT PRICE', col.unit, tableTop, { width: 75, align: 'right' });
  doc.text('TOTAL', col.total, tableTop, { width: 70, align: 'right' });

  doc
    .strokeColor('#E5E7EB')
    .moveTo(50, tableTop + 15)
    .lineTo(545, tableTop + 15)
    .stroke();

  let rowY = tableTop + 24;
  doc.fontSize(10).fillColor('#111827');

  invoice.items.forEach((item) => {
    const rowHeight = doc.heightOfString(item.description, { width: 270 }) + 6;

    doc.text(item.description, col.desc, rowY, { width: 270 });
    doc.text(String(item.quantity), col.qty, rowY, { width: 50, align: 'right' });
    doc.text(money(item.unitPrice), col.unit, rowY, { width: 75, align: 'right' });
    doc.text(money(item.total), col.total, rowY, { width: 70, align: 'right' });

    rowY += Math.max(rowHeight, 20);

    if (rowY > 700) {
      doc.addPage();
      rowY = 50;
    }
  });

  doc
    .strokeColor('#E5E7EB')
    .moveTo(50, rowY + 4)
    .lineTo(545, rowY + 4)
    .stroke();

  // ── Totals ──────────────────────────────────────────────────
  let totalsY = rowY + 16;
  const totalsLabelX = 390;
  const totalsValueX = 475;

  const totalsRow = (label, value, opts = {}) => {
    doc
      .fontSize(opts.bold ? 11 : 10)
      .fillColor(opts.bold ? '#111827' : '#374151')
      .text(label, totalsLabelX, totalsY, { width: 75, align: 'right' });
    doc.text(value, totalsValueX, totalsY, { width: 70, align: 'right' });
    totalsY += opts.bold ? 20 : 16;
  };

  totalsRow('Subtotal', money(invoice.subtotal));
  if (Number(invoice.discountAmount) > 0) {
    totalsRow('Discount', `-${money(invoice.discountAmount)}`);
  }
  if (Number(invoice.shipping) > 0) {
    totalsRow('Shipping', money(invoice.shipping));
  }
  if (Number(invoice.tax) > 0) {
    totalsRow('Tax', money(invoice.tax));
  }
  totalsY += 4;
  doc
    .strokeColor('#E5E7EB')
    .moveTo(totalsLabelX, totalsY - 8)
    .lineTo(545, totalsY - 8)
    .stroke();
  totalsRow('Total', money(invoice.total), { bold: true });

  // ── Notes ───────────────────────────────────────────────────
  if (invoice.notes) {
    doc.moveDown(3);
    doc.fontSize(9).fillColor('#6B7280').text('NOTES', 50);
    doc.fontSize(9).fillColor('#374151').text(invoice.notes, 50, doc.y, { width: 495 });
  }

  doc
    .fontSize(8)
    .fillColor('#9CA3AF')
    .text(`Generated ${new Date().toLocaleString('en-GB')}`, 50, 780, {
      width: 495,
      align: 'center',
    });

  doc.end();
}

module.exports = { streamInvoicePdf };

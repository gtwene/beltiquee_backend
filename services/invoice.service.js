const prisma = require('../config/database');
const { AppError } = require('../middlewares/errorhandler');
const inventoryService = require('./inventory.service');

class InvoiceService {
  /**
   * Generate a unique invoice number. Same shape as order numbers
   * elsewhere in the codebase (ORD-<timestamp>-<random>) so it's easy to
   * eyeball as "belongs to this system" without a dedicated counter table.
   */
  generateInvoiceNumber() {
    const timestamp = Date.now();
    const random = Math.floor(1000 + Math.random() * 9000);
    return `INV-${timestamp}-${random}`;
  }

  /**
   * Format an Address record into a single billing-address block, so the
   * invoice keeps a readable snapshot even if the address is later edited
   * or deleted.
   */
  formatAddress(address) {
    if (!address) return null;
    const lines = [
      address.address1,
      address.address2,
      [address.city, address.state].filter(Boolean).join(', '),
      [address.country, address.postalCode].filter(Boolean).join(' '),
    ].filter(Boolean);
    return lines.join('\n');
  }

  /**
   * Generate an invoice from an existing order — copies the order's
   * items, customer, and totals as a point-in-time snapshot.
   * @param {String} orderId
   * @param {Object} options - { dueDate, notes }
   * @param {String} adminUserId - the admin issuing the invoice
   */
  async createFromOrder(orderId, options, adminUserId) {
    const { dueDate, notes } = options || {};

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: { include: { product: true } },
        address: true,
        user: true,
      },
    });

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    if (order.items.length === 0) {
      throw new AppError('Order has no items to invoice', 400);
    }

    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: this.generateInvoiceNumber(),
        orderId: order.id,
        userId: order.userId,
        createdById: adminUserId,
        customerName: `${order.user.firstName} ${order.user.lastName}`.trim(),
        customerEmail: order.user.email || null,
        customerPhone: order.address?.phone || order.user.phone || null,
        billingAddress: this.formatAddress(order.address),
        subtotal: order.subtotal,
        discountAmount: order.discountAmount || 0,
        shipping: order.shipping || 0,
        tax: order.tax || 0,
        total: order.total,
        notes: notes || null,
        dueDate: dueDate ? new Date(dueDate) : null,
        items: {
          // Nested creates need the relation ("product: { connect }") rather
          // than the raw productId scalar — Prisma's generated types for a
          // create-within-a-create don't expose the FK column directly.
          create: order.items.map((item) => ({
            product: { connect: { id: item.productId } },
            description: item.product?.name || 'Product',
            quantity: item.quantity,
            unitPrice: item.price,
            unitCost: item.product?.costPrice ?? null,
            total: item.total,
          })),
        },
      },
      include: { items: true },
    });

    return invoice;
  }

  /**
   * Build a fully manual invoice — a client and line items typed in by
   * the admin, not tied to any order (phone orders, wholesale, etc).
   * @param {Object} data
   * @param {String} adminUserId - the admin issuing the invoice
   */
  async createManual(data, adminUserId) {
    const {
      customerName,
      customerEmail,
      customerPhone,
      billingAddress,
      userId,
      items,
      discountAmount = 0,
      shipping = 0,
      tax = 0,
      dueDate,
      notes,
    } = data;

    if (userId) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) {
        throw new AppError('Customer user not found', 404);
      }
    }

    const productIds = [...new Set(items.filter((i) => i.productId).map((i) => i.productId))];
    let costByProductId = new Map();
    if (productIds.length > 0) {
      const foundProducts = await prisma.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, costPrice: true },
      });
      if (foundProducts.length !== productIds.length) {
        throw new AppError('One or more products on the invoice were not found', 400);
      }
      costByProductId = new Map(foundProducts.map((p) => [p.id, p.costPrice]));
    }

    const preparedItems = items.map((item) => {
      const quantity = parseFloat(item.quantity);
      const unitPrice = parseFloat(item.unitPrice);
      const total = Math.round(quantity * unitPrice * 100) / 100;
      return {
        // Same as above — connect the relation rather than setting productId
        // directly, since this also lands inside a nested items.create.
        ...(item.productId ? { product: { connect: { id: item.productId } } } : {}),
        description: item.description,
        quantity,
        unitPrice,
        unitCost: item.productId ? costByProductId.get(item.productId) ?? null : null,
        total,
      };
    });

    const subtotal = Math.round(
      preparedItems.reduce((sum, item) => sum + item.total, 0) * 100
    ) / 100;

    const parsedDiscount = parseFloat(discountAmount) || 0;
    const parsedShipping = parseFloat(shipping) || 0;
    const parsedTax = parseFloat(tax) || 0;

    const total = Math.round(
      (subtotal - parsedDiscount + parsedShipping + parsedTax) * 100
    ) / 100;

    if (total < 0) {
      throw new AppError('Discount cannot exceed the invoice subtotal plus fees', 400);
    }

    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: this.generateInvoiceNumber(),
        orderId: null,
        userId: userId || null,
        createdById: adminUserId,
        customerName,
        customerEmail: customerEmail || null,
        customerPhone: customerPhone || null,
        billingAddress: billingAddress || null,
        subtotal,
        discountAmount: parsedDiscount,
        shipping: parsedShipping,
        tax: parsedTax,
        total,
        notes: notes || null,
        dueDate: dueDate ? new Date(dueDate) : null,
        items: { create: preparedItems },
      },
      include: { items: true },
    });

    return invoice;
  }

  /**
   * Paginated invoice list, optionally filtered by status or a search
   * term matched against invoice number / customer name.
   */
  async getInvoices(query) {
    const { status, search, page = 1, limit = 20 } = query;

    const where = {};
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search } },
        { customerName: { contains: search } },
      ];
    }

    const skip = (page - 1) * limit;

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        skip: parseInt(skip),
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          order: { select: { id: true, orderNumber: true } },
          items: true,
        },
      }),
      prisma.invoice.count({ where }),
    ]);

    return { invoices, total, page: parseInt(page), limit: parseInt(limit) };
  }

  /**
   * Fetch a single invoice with its line items.
   */
  async getInvoiceById(id) {
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        items: true,
        order: { select: { id: true, orderNumber: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (!invoice) {
      throw new AppError('Invoice not found', 404);
    }

    return invoice;
  }

  /**
   * Mark an invoice PAID / CANCELLED / back to PENDING.
   *
   * For a MANUAL invoice (not tied to an order), moving into PAID is the
   * moment the sale actually happens from an inventory/accounting point of
   * view: it deducts stock for every line linked to a product (logged as a
   * SALE movement, same as a customer order) and the dashboard's sales
   * summary picks it up as revenue/profit from then on. Moving a paid
   * manual invoice back off PAID (corrected to PENDING, or CANCELLED)
   * reverses that — stock is restored (logged as INVOICE_REVERSED) and it
   * drops back out of the sales summary.
   *
   * An order-based invoice never touches inventory or the sales summary
   * here — the underlying order already deducted stock when it was placed
   * and already counts toward the order-based revenue figure once its
   * payment completes, so doing it again on the invoice would double-count.
   * Its status is just a label.
   */
  async updateStatus(id, status, adminUserId) {
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!invoice) {
      throw new AppError('Invoice not found', 404);
    }

    const isManual = invoice.orderId === null;
    const movingIntoPaid = status === 'PAID' && invoice.status !== 'PAID';
    const movingOutOfPaid = status !== 'PAID' && invoice.status === 'PAID';

    if (!isManual || (!movingIntoPaid && !movingOutOfPaid)) {
      return prisma.invoice.update({
        where: { id },
        data: { status },
        include: { items: true },
      });
    }

    const linkedItems = invoice.items.filter((item) => item.productId);

    // One transaction: if any line can't be adjusted (e.g. not enough
    // stock left to cover a Paid invoice), everything rolls back, so the
    // invoice's status never changes out of step with its inventory effect.
    return prisma.$transaction(async (tx) => {
      for (const item of linkedItems) {
        await inventoryService.adjustStock({
          productId: item.productId,
          quantityChange: movingIntoPaid ? -item.quantity : item.quantity,
          type: movingIntoPaid ? 'SALE' : 'INVOICE_REVERSED',
          reference: invoice.invoiceNumber,
          userId: adminUserId,
          tx,
        });
      }

      return tx.invoice.update({
        where: { id },
        data: { status },
        include: { items: true },
      });
    });
  }

  /**
   * Revenue / cost / profit realized from manual invoices marked PAID.
   * Order-based invoices are excluded — their order already contributes
   * to the order-based revenue figure elsewhere on the dashboard, so
   * including them here would double-count.
   */
  async getSalesSummary() {
    const [items, paidInvoiceCount] = await Promise.all([
      prisma.invoiceItem.findMany({
        where: { invoice: { status: 'PAID', orderId: null } },
        select: { quantity: true, unitPrice: true, unitCost: true },
      }),
      prisma.invoice.count({ where: { status: 'PAID', orderId: null } }),
    ]);

    const round2 = (n) => Math.round(n * 100) / 100;

    const revenue = round2(
      items.reduce((sum, item) => sum + item.quantity * parseFloat(item.unitPrice), 0)
    );
    const cost = round2(
      items.reduce((sum, item) => sum + item.quantity * parseFloat(item.unitCost || 0), 0)
    );
    const profit = round2(revenue - cost);

    return { revenue, cost, profit, paidInvoiceCount };
  }
}

module.exports = new InvoiceService();
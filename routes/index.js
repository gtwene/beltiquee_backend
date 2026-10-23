const express = require('express');
const router = express.Router();

// Import all route modules
const authRoutes = require('./auth.routes');
const categoryRoutes = require('./category.routes');
const productRoutes = require('./product.routes');
const cartRoutes = require('./cart.routes');
const addressRoutes = require('./address.routes');
const orderRoutes = require('./order.routes');
const reviewRoutes = require('./review.routes');
const paymentRoutes = require('./payment.routes');
const discountRoutes = require('./discount.routes');
const inventoryRoutes = require('./inventory.routes');
const invoiceRoutes = require('./invoice.routes');

// Mount routes
router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/cart', cartRoutes);
router.use('/addresses', addressRoutes);
router.use('/orders', orderRoutes);
router.use('/reviews', reviewRoutes);
router.use('/payments', paymentRoutes);
router.use('/discounts', discountRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/invoices', invoiceRoutes);

module.exports = router;

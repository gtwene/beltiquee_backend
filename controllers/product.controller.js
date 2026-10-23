const { asyncHandler } = require('../middlewares/errorhandler');
const productService = require('../services/product.service');
const { sendSuccess, sendPaginated } = require('../utils/response');
// const { asyncHandler } = require('../middlewares/errorHandler');

/**
 * costPrice is what we paid a supplier — it's used internally to work out
 * inventory value and margin, and must never reach the public storefront.
 * Every public read endpoint runs its response through this before
 * sending, so it's stripped for anyone who isn't a logged-in ADMIN.
 */
const omitCostPrice = (product) => {
  if (!product) return product;
  const { costPrice, ...rest } = product;
  return rest;
};

const sanitizeProducts = (products, req) => {
  if (req.user?.role === 'ADMIN') return products;
  return Array.isArray(products)
    ? products.map(omitCostPrice)
    : omitCostPrice(products);
};

class ProductController {
  /**
   * Create a new product
   * POST /api/products
   */
  createProduct = asyncHandler(async (req, res) => {
    const product = await productService.createProduct(req.body);
    
    sendSuccess(res, 201, 'Product created successfully', product);
  });

  /**
   * Get all products with filters
   * GET /api/products
   */
  getProducts = asyncHandler(async (req, res) => {
    const { products, total, page, limit } = await productService.getProducts(req.query);

    sendPaginated(res, sanitizeProducts(products, req), page, limit, total);
  });

  /**
   * Get product by ID
   * GET /api/products/:id
   */
  getProductById = asyncHandler(async (req, res) => {
    const product = await productService.getProductById(req.params.id);

    sendSuccess(res, 200, 'Product retrieved successfully', sanitizeProducts(product, req));
  });

  /**
   * Get product by slug
   * GET /api/products/slug/:slug
   */
  getProductBySlug = asyncHandler(async (req, res) => {
    const product = await productService.getProductBySlug(req.params.slug);

    sendSuccess(res, 200, 'Product retrieved successfully', sanitizeProducts(product, req));
  });

  /**
   * Update product
   * PUT /api/products/:id
   */
  updateProduct = asyncHandler(async (req, res) => {
    const product = await productService.updateProduct(req.params.id, req.body);
    
    sendSuccess(res, 200, 'Product updated successfully', product);
  });

  /**
   * Delete product
   * DELETE /api/products/:id
   */
  deleteProduct = asyncHandler(async (req, res) => {
    await productService.deleteProduct(req.params.id);
    
    sendSuccess(res, 200, 'Product deleted successfully');
  });

  /**
   * Get featured products
   * GET /api/products/featured
   */
  getFeaturedProducts = asyncHandler(async (req, res) => {
    const limit = req.query.limit || 8;
    const products = await productService.getFeaturedProducts(limit);

    sendSuccess(res, 200, 'Featured products retrieved successfully', sanitizeProducts(products, req));
  });

  /**
   * Get newest products
   * GET /api/products/new-arrivals
   */
  getNewArrivals = asyncHandler(async (req, res) => {
    const limit = req.query.limit || 8;
    const products = await productService.getNewArrivals(limit);

    sendSuccess(res, 200, 'New arrivals retrieved successfully', sanitizeProducts(products, req));
  });

  /**
   * Get best-selling products
   * GET /api/products/best-sellers
   */
  getBestSellers = asyncHandler(async (req, res) => {
    const limit = req.query.limit || 8;
    const products = await productService.getBestSellers(limit);

    sendSuccess(res, 200, 'Best sellers retrieved successfully', sanitizeProducts(products, req));
  });

  /**
   * Get products currently on sale
   * GET /api/products/on-sale
   */
  getOnSaleProducts = asyncHandler(async (req, res) => {
    const limit = req.query.limit || 8;
    const products = await productService.getOnSaleProducts(limit);

    sendSuccess(res, 200, 'On-sale products retrieved successfully', sanitizeProducts(products, req));
  });
}

module.exports = new ProductController();
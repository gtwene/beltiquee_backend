const prisma = require('../config/database');
const { AppError } = require('../middlewares/errorhandler');
// const { AppError } = require('../middlewares/errorHandler');

class ProductService {
  /**
   * Generate unique slug from name
   * @param {String} name - Product name
   * @returns {String} Slug
   */
  generateSlug(name) {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  /**
   * Create a new product
   * @param {Object} data - Product data
   * @returns {Promise<Object>} Created product
   */
  async createProduct(data) {
    const {
      name,
      description,
      directions,   // NEW
      ingredients,  // NEW
      skinType,     // NEW
      price,
      comparePrice,
      costPrice,
      sku,
      stock,
      lowStockThreshold, // NEW
      categoryId,
      isActive,
      isFeatured,
      images, // Array of image URLs
    } = data;

    // Verify category exists
    const category = await prisma.category.findUnique({
      where: { id: categoryId },
    });

    if (!category) {
      throw new AppError('Category not found', 404);
    }

    // Generate slug
    const slug = this.generateSlug(name);

    // Check if SKU already exists
    if (sku) {
      const existingProduct = await prisma.product.findUnique({
        where: { sku },
      });

      if (existingProduct) {
        throw new AppError('Product with this SKU already exists', 400);
      }
    }

    // Create product with images in transaction
    const product = await prisma.$transaction(async (tx) => {
      const newProduct = await tx.product.create({
        data: {
          name,
          slug,
          description,
          directions,   // NEW
          ingredients,  // NEW
          skinType,     // NEW
          price,
          comparePrice,
          costPrice,
          sku,
          stock,
          lowStockThreshold, // NEW
          categoryId,
          isActive: isActive ?? true,
          isFeatured: isFeatured ?? false,
        },
      });

      // Create images if provided
      if (images && images.length > 0) {
        await tx.productImage.createMany({
          data: images.map((img, index) => ({
            productId: newProduct.id,
            url: img.url || img,
            alt: img.alt || name,
            isPrimary: index === 0, // First image is primary
          })),
        });
      }

      // Return product with images
      return await tx.product.findUnique({
        where: { id: newProduct.id },
        include: {
          category: true,
          images: true,
        },
      });
    });

    return product;
  }

  /**
   * Get all products with filters
   * @param {Object} query - Query parameters
   * @returns {Promise<Object>} Products and pagination
   */
  async getProducts(query) {
    const {
      page = 1,
      limit = 1000,
      search,
      categoryId,
      minPrice,
      maxPrice,
      isActive,
      isFeatured,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const skip = (page - 1) * limit;
    const where = {};

    // Search filter
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { description: { contains: search } },
        { sku: { contains: search } },
      ];
    }

    // Category filter
    if (categoryId) {
      where.categoryId = categoryId;
    }

    // Price range filter
    if (minPrice || maxPrice) {
      where.price = {};
      if (minPrice) where.price.gte = parseFloat(minPrice);
      if (maxPrice) where.price.lte = parseFloat(maxPrice);
    }

    // Active filter
    if (isActive !== undefined) {
      where.isActive = isActive === 'true';
    }

    // Featured filter
    if (isFeatured !== undefined) {
      where.isFeatured = isFeatured === 'true';
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip: parseInt(skip),
        take: parseInt(limit),
        orderBy: { [sortBy]: sortOrder },
        include: {
          category: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          images: {
            orderBy: { isPrimary: 'desc' },
          },
          _count: {
            select: { reviews: true },
          },
        },
      }),
      prisma.product.count({ where }),
    ]);

    // Calculate average rating for ALL products in ONE query (avoids N+1 connection exhaustion)
    const productIds = products.map(p => p.id);

    const ratingsData = await prisma.review.groupBy({
      by: ['productId'],
      where: { productId: { in: productIds } },
      _avg: { rating: true },
      _count: { rating: true },
    });

    // Build lookup map for O(1) access per product
    const ratingsMap = {};
    ratingsData.forEach(r => {
      ratingsMap[r.productId] = {
        averageRating: r._avg.rating || 0,
        reviewCount: r._count.rating,
      };
    });

    const productsWithRatings = products.map(product => ({
      ...product,
      averageRating: ratingsMap[product.id]?.averageRating || 0,
      reviewCount: product._count.reviews,
    }));

    return { products: productsWithRatings, total, page, limit };
  }

  /**
   * Get product by ID
   * @param {String} id - Product ID
   * @returns {Promise<Object>} Product
   */
  async getProductById(id) {
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        images: {
          orderBy: { isPrimary: 'desc' },
        },
        reviews: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    // Calculate average rating
    const ratings = await prisma.review.aggregate({
      where: { productId: id },
      _avg: { rating: true },
      _count: true,
    });

    return {
      ...product,
      averageRating: ratings._avg.rating || 0,
      reviewCount: ratings._count,
    };
  }

  /**
   * Get product by slug
   * @param {String} slug - Product slug
   * @returns {Promise<Object>} Product
   */
  async getProductBySlug(slug) {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        category: true,
        images: {
          orderBy: { isPrimary: 'desc' },
        },
        reviews: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    // Calculate average rating
    const ratings = await prisma.review.aggregate({
      where: { productId: product.id },
      _avg: { rating: true },
      _count: true,
    });

    return {
      ...product,
      averageRating: ratings._avg.rating || 0,
      reviewCount: ratings._count,
    };
  }

  /**
   * Update product
   * @param {String} id - Product ID
   * @param {Object} data - Update data
   * @returns {Promise<Object>} Updated product
   */
  async updateProduct(id, data) {
    const {
      name,
      description,
      directions,   // NEW
      ingredients,  // NEW
      skinType,     // NEW
      price,
      comparePrice,
      costPrice,
      sku,
      stock,
      lowStockThreshold, // NEW
      categoryId,
      isActive,
      isFeatured,
      images, // Add images support
    } = data;

    // Check if product exists
    const product = await prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    // Verify category exists if provided
    if (categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: categoryId },
      });

      if (!category) {
        throw new AppError('Category not found', 404);
      }
    }

    // Generate new slug if name is updated
    let slug = product.slug;
    if (name && name !== product.name) {
      slug = this.generateSlug(name);
    }

    // Check if SKU already exists if updated
    if (sku && sku !== product.sku) {
      const existingProduct = await prisma.product.findUnique({
        where: { sku },
      });

      if (existingProduct && existingProduct.id !== id) {
        throw new AppError('Product with this SKU already exists', 400);
      }
    }

    // Update product with images in transaction
    const updatedProduct = await prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: {
          ...(name && { name, slug }),
          ...(description !== undefined && { description }),
          ...(directions !== undefined && { directions }),   // NEW
          ...(ingredients !== undefined && { ingredients }), // NEW
          ...(skinType !== undefined && { skinType }),       // NEW
          ...(price !== undefined && { price }),
          ...(comparePrice !== undefined && { comparePrice }),
          ...(costPrice !== undefined && { costPrice }),
          ...(sku !== undefined && { sku }),
          ...(stock !== undefined && { stock }),
          ...(lowStockThreshold !== undefined && { lowStockThreshold }),
          ...(categoryId && { categoryId }),
          ...(isActive !== undefined && { isActive }),
          ...(isFeatured !== undefined && { isFeatured }),
        },
      });

      // Update images if provided
      if (images) {
        // Delete existing images
        await tx.productImage.deleteMany({
          where: { productId: id },
        });

        // Create new images
        if (images.length > 0) {
          await tx.productImage.createMany({
            data: images.map((img, index) => ({
              productId: id,
              url: img.url || img,
              alt: img.alt || name || product.name,
              isPrimary: index === 0,
            })),
          });
        }
      }

      // Return product with images
      return await tx.product.findUnique({
        where: { id },
        include: {
          category: true,
          images: true,
        },
      });
    });

    return updatedProduct;
  }

  /**
   * Delete product
   * @param {String} id - Product ID
   * @returns {Promise<Boolean>} Success status
   */
  async deleteProduct(id) {
    // Check if product exists
    const product = await prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    await prisma.product.delete({
      where: { id },
    });

    return true;
  }

  /**
   * Get featured products
   * @param {Number} limit - Number of products to return
   * @returns {Promise<Array>} Featured products
   */
  async getFeaturedProducts(limit = 10) {
    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        isFeatured: true,
      },
      take: parseInt(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        images: {
          where: { isPrimary: true },
          take: 1,
        },
      },
    });

    return products;
  }

  /**
   * Get newest active products
   * @param {Number} limit - Number of products to return
   * @returns {Promise<Array>} Newest products
   */
  async getNewArrivals(limit = 8) {
    const products = await prisma.product.findMany({
      where: {
        isActive: true,
      },
      take: parseInt(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
        images: {
          where: { isPrimary: true },
          take: 1,
        },
      },
    });

    return products;
  }

  /**
   * Get best-selling products, ranked by total quantity sold across
   * completed (paid, non-cancelled) orders.
   * @param {Number} limit - Number of products to return
   * @returns {Promise<Array>} Best-selling products, each with a totalSold count
   */
  async getBestSellers(limit = 8) {
    const topItems = await prisma.orderItem.groupBy({
      by: ['productId'],
      where: {
        order: {
          paymentStatus: 'COMPLETED',
          status: { not: 'CANCELLED' },
        },
      },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: parseInt(limit),
    });

    if (topItems.length === 0) {
      return [];
    }

    const productIds = topItems.map((item) => item.productId);

    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
        isActive: true,
      },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
        images: {
          where: { isPrimary: true },
          take: 1,
        },
      },
    });

    const productMap = new Map(products.map((p) => [p.id, p]));

    // Preserve the best-seller ranking order and attach the sold count
    return topItems
      .map((item) => {
        const product = productMap.get(item.productId);
        if (!product) return null;
        return { ...product, totalSold: item._sum.quantity || 0 };
      })
      .filter(Boolean);
  }

  /**
   * Get products currently on sale (discountPercentage > 0)
   * @param {Number} limit - Number of products to return
   * @returns {Promise<Array>} On-sale products
   */
  async getOnSaleProducts(limit = 8) {
    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        discountPercentage: { gt: 0 },
      },
      take: parseInt(limit),
      orderBy: { discountPercentage: 'desc' },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
        images: {
          where: { isPrimary: true },
          take: 1,
        },
      },
    });

    return products;
  }
}

module.exports = new ProductService();
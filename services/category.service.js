const prisma = require('../config/database');
const { AppError } = require('../middlewares/errorhandler');
// const { AppError } = require('../middlewares/errorHandler');

class CategoryService {
  generateSlug(name) {
    return name.toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');
  }

  async createCategory(data) {
    const { name, description, image, isActive, parentId } = data;
    const slug = this.generateSlug(name);

    const existingCategory = await prisma.category.findUnique({ where: { slug } });
    if (existingCategory) throw new AppError('Category with this name already exists', 400);

    if (parentId) {
      const parent = await prisma.category.findUnique({ where: { id: parentId } });
      if (!parent) throw new AppError('Parent category not found', 404);
      if (parent.parentId) throw new AppError('Sub categories cannot have sub categories', 400);
    }

    const category = await prisma.category.create({
      data: {
        name, slug, description, image,
        isActive: isActive ?? true,
        parentId: parentId || null,
      },
      include: {
        parent: { select: { id: true, name: true } },
        children: { select: { id: true, name: true } },
        _count: { select: { products: true } },
      },
    });
    return category;
  }

  async getCategories(query) {
    const { page = 1, limit = 100, search, isActive } = query;
    const skip = (page - 1) * limit;
    const where = {};

    if (search) {
      where.OR = [{ name: { contains: search } }, { description: { contains: search } }];
    }
    if (isActive !== undefined) where.isActive = isActive === 'true';

    const [categories, total] = await Promise.all([
      prisma.category.findMany({
        where,
        skip: parseInt(skip),
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          parent: { select: { id: true, name: true, slug: true } },
          children: {
            orderBy: { name: 'asc' },
            include: { _count: { select: { products: true } } },
          },
          _count: { select: { products: true } },
        },
      }),
      prisma.category.count({ where }),
    ]);

    return { categories, total, page, limit };
  }

  async getMainCategories() {
    const mainCategories = await prisma.category.findMany({
      where: { parentId: null, isActive: true },
      orderBy: { name: 'asc' },
      include: {
        children: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
          include: { _count: { select: { products: true } } },
        },
        _count: { select: { products: true } },
      },
    });
    return mainCategories;
  }

  async getCategoryById(id) {
    const category = await prisma.category.findUnique({
      where: { id },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        children: {
          orderBy: { name: 'asc' },
          include: { _count: { select: { products: true } } },
        },
        _count: { select: { products: true } },
      },
    });
    if (!category) throw new AppError('Category not found', 404);
    return category;
  }

  async getCategoryBySlug(slug) {
    const category = await prisma.category.findUnique({
      where: { slug },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        children: { where: { isActive: true }, orderBy: { name: 'asc' } },
        products: { where: { isActive: true }, take: 10, orderBy: { createdAt: 'desc' } },
        _count: { select: { products: true } },
      },
    });
    if (!category) throw new AppError('Category not found', 404);
    return category;
  }

  async updateCategory(id, data) {
    const { name, description, image, isActive, parentId } = data;

    const category = await prisma.category.findUnique({ where: { id } });
    if (!category) throw new AppError('Category not found', 404);
    if (parentId === id) throw new AppError('A category cannot be its own parent', 400);

    if (parentId) {
      const parent = await prisma.category.findUnique({ where: { id: parentId } });
      if (!parent) throw new AppError('Parent category not found', 404);
      if (parent.parentId) throw new AppError('Sub categories cannot have sub categories', 400);
    }

    let slug = category.slug;
    if (name && name !== category.name) {
      slug = this.generateSlug(name);
      const existingCategory = await prisma.category.findUnique({ where: { slug } });
      if (existingCategory && existingCategory.id !== id) throw new AppError('Category with this name already exists', 400);
    }

    const updatedCategory = await prisma.category.update({
      where: { id },
      data: {
        ...(name && { name, slug }),
        ...(description !== undefined && { description }),
        ...(image !== undefined && { image }),
        ...(isActive !== undefined && { isActive }),
        ...(parentId !== undefined && { parentId: parentId || null }),
      },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        children: { orderBy: { name: 'asc' }, include: { _count: { select: { products: true } } } },
        _count: { select: { products: true } },
      },
    });
    return updatedCategory;
  }

  async deleteCategory(id) {
    const category = await prisma.category.findUnique({
      where: { id },
      include: {
        children: true,
        _count: { select: { products: true } },
      },
    });
    if (!category) throw new AppError('Category not found', 404);
    if (category._count.products > 0) throw new AppError('Cannot delete category with products. Please delete or reassign products first.', 400);
    if (category.children && category.children.length > 0) throw new AppError('Cannot delete a Main category that has sub categories. Please reassign or delete sub categories first.', 400);

    await prisma.category.delete({ where: { id } });
    return true;
  }
}

module.exports = new CategoryService();
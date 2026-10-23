const { asyncHandler } = require('../middlewares/errorhandler');
const categoryService = require('../services/category.service');
const { sendSuccess, sendPaginated } = require('../utils/response');

class CategoryController {
  createCategory = asyncHandler(async (req, res) => {
    const category = await categoryService.createCategory(req.body);
    sendSuccess(res, 201, 'Category created successfully', category);
  });

  getCategories = asyncHandler(async (req, res) => {
    const { categories, total, page, limit } = await categoryService.getCategories(req.query);
    sendPaginated(res, categories, page, limit, total);
  });

  // NEW: GET /api/categories/main
  getMainCategories = asyncHandler(async (req, res) => {
    const categories = await categoryService.getMainCategories();
    sendSuccess(res, 200, 'Main categories retrieved successfully', categories);
  });

  getCategoryById = asyncHandler(async (req, res) => {
    const category = await categoryService.getCategoryById(req.params.id);
    sendSuccess(res, 200, 'Category retrieved successfully', category);
  });

  getCategoryBySlug = asyncHandler(async (req, res) => {
    const category = await categoryService.getCategoryBySlug(req.params.slug);
    sendSuccess(res, 200, 'Category retrieved successfully', category);
  });

  updateCategory = asyncHandler(async (req, res) => {
    const category = await categoryService.updateCategory(req.params.id, req.body);
    sendSuccess(res, 200, 'Category updated successfully', category);
  });

  deleteCategory = asyncHandler(async (req, res) => {
    await categoryService.deleteCategory(req.params.id);
    sendSuccess(res, 200, 'Category deleted successfully');
  });
}

module.exports = new CategoryController();
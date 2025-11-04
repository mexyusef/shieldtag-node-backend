const express = require('express');
const {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  getCategories,
} = require('../controllers/productController');
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  validateProduct,
  validateId,
  validatePagination,
} = require('../middleware/validationMiddleware');

const router = express.Router();

// @route   GET /api/v1/products/categories
// @desc    Get product categories
// @access  Private
router.get('/categories', protect, getCategories);

// @route   GET /api/v1/products
// @desc    Get all products
// @access  Private
router.get('/', [protect, validatePagination], getProducts);

// @route   GET /api/v1/products/:id
// @desc    Get single product
// @access  Private
router.get('/:id', [protect, validateId], getProduct);

// @route   POST /api/v1/products
// @desc    Create new product
// @access  Private (Manager/Admin)
router.post('/', [
  protect,
  authorize('manager', 'admin'),
  validateProduct
], createProduct);

// @route   PUT /api/v1/products/:id
// @desc    Update product
// @access  Private (Manager/Admin)
router.put('/:id', [
  protect,
  authorize('manager', 'admin'),
  validateId,
  validateProduct
], updateProduct);

// @route   DELETE /api/v1/products/:id
// @desc    Delete product
// @access  Private (Admin only)
router.delete('/:id', [
  protect,
  authorize('admin'),
  validateId
], deleteProduct);

module.exports = router;

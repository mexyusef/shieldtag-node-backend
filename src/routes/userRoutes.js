const express = require('express');
const { body } = require('express-validator');
const {
  getUsers,
  getUser,
  updateUser,
  deleteUser,
  getUserApiKeys,
  createApiKey,
  revokeApiKey,
  getUserStats,
} = require('../controllers/userController');
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  validateId,
  validatePagination,
  validateApiKey,
  handleValidationErrors,
} = require('../middleware/validationMiddleware');

const router = express.Router();

// @route   GET /api/v1/users
// @desc    Get all users
// @access  Private (Admin only)
router.get('/', [
  protect,
  authorize('admin'),
  validatePagination
], getUsers);

// @route   GET /api/v1/users/:id
// @desc    Get single user
// @access  Private (Admin only)
router.get('/:id', [
  protect,
  authorize('admin'),
  validateId
], getUser);

// @route   PUT /api/v1/users/:id
// @desc    Update user
// @access  Private (Admin only)
router.put('/:id', [
  protect,
  authorize('admin'),
  validateId,
  body('first_name')
    .isLength({ min: 1, max: 50 })
    .withMessage('First name is required and must be less than 50 characters')
    .trim(),
  body('last_name')
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name is required and must be less than 50 characters')
    .trim(),
  body('role')
    .isIn(['admin', 'manager', 'user'])
    .withMessage('Role must be admin, manager, or user'),
  body('is_active')
    .isBoolean()
    .withMessage('is_active must be a boolean'),
  handleValidationErrors
], updateUser);

// @route   DELETE /api/v1/users/:id
// @desc    Delete user
// @access  Private (Admin only)
router.delete('/:id', [
  protect,
  authorize('admin'),
  validateId
], deleteUser);

// @route   GET /api/v1/users/:id/api-keys
// @desc    Get user API keys
// @access  Private (Admin or own keys)
router.get('/:id/api-keys', [
  protect,
  validateId
], getUserApiKeys);

// @route   POST /api/v1/users/:id/api-keys
// @desc    Create API key for user
// @access  Private (Admin or own keys)
router.post('/:id/api-keys', [
  protect,
  validateId,
  validateApiKey
], createApiKey);

// @route   DELETE /api/v1/users/:id/api-keys/:keyId
// @desc    Revoke API key
// @access  Private (Admin or own keys)
router.delete('/:id/api-keys/:keyId', [
  protect,
  validateId,
  body().custom((value, { req }) => {
    if (!req.params.keyId || isNaN(parseInt(req.params.keyId))) {
      throw new Error('Valid API key ID is required');
    }
    return true;
  }),
  handleValidationErrors
], revokeApiKey);

// @route   GET /api/v1/users/:id/stats
// @desc    Get user statistics
// @access  Private (Admin or own stats)
router.get('/:id/stats', [
  protect,
  validateId
], getUserStats);

module.exports = router;

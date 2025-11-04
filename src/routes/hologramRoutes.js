const express = require('express');
const { body } = require('express-validator');
const {
  getHolograms,
  getHologram,
  createHologram,
  updateHologramStatus,
  verifyHologram,
  getVerificationLogs,
} = require('../controllers/hologramController');
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  validateHologram,
  validateId,
  validateHologramId,
  validatePagination,
  handleValidationErrors,
} = require('../middleware/validationMiddleware');

const router = express.Router();

// @route   GET /api/v1/holograms/verify/:hologramId
// @desc    Verify hologram by hologram ID (Public endpoint)
// @access  Public
router.get('/verify/:hologramId', validateHologramId, verifyHologram);

// @route   GET /api/v1/holograms
// @desc    Get all holograms
// @access  Private
router.get('/', [protect, validatePagination], getHolograms);

// @route   GET /api/v1/holograms/:id
// @desc    Get single hologram
// @access  Private
router.get('/:id', [protect, validateId], getHologram);

// @route   POST /api/v1/holograms
// @desc    Create new hologram
// @access  Private (Manager/Admin)
router.post('/', [
  protect,
  authorize('manager', 'admin'),
  validateHologram
], createHologram);

// @route   PUT /api/v1/holograms/:id/status
// @desc    Update hologram status
// @access  Private (Manager/Admin)
router.put('/:id/status', [
  protect,
  authorize('manager', 'admin'),
  validateId,
  body('status')
    .isIn(['active', 'used', 'expired', 'revoked'])
    .withMessage('Status must be active, used, expired, or revoked'),
  handleValidationErrors
], updateHologramStatus);

// @route   GET /api/v1/holograms/:id/logs
// @desc    Get hologram verification logs
// @access  Private
router.get('/:id/logs', [
  protect,
  validateId,
  validatePagination
], getVerificationLogs);

module.exports = router;

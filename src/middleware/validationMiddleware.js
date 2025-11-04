const { body, param, query, validationResult } = require('express-validator');

// Handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Validation failed',
        details: errors.array().map(error => ({
          field: error.path,
          message: error.msg,
          value: error.value
        }))
      }
    });
  }
  next();
};

// User validation rules
const validateUserRegistration = [
  body('username')
    .isLength({ min: 3, max: 50 })
    .withMessage('Username must be between 3 and 50 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores'),
  
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number'),
  
  body('first_name')
    .isLength({ min: 1, max: 50 })
    .withMessage('First name is required and must be less than 50 characters')
    .trim(),
  
  body('last_name')
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name is required and must be less than 50 characters')
    .trim(),
  
  body('role')
    .optional()
    .isIn(['admin', 'manager', 'user'])
    .withMessage('Role must be admin, manager, or user'),
  
  handleValidationErrors
];

const validateUserLogin = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  
  handleValidationErrors
];

// Product validation rules
const validateProduct = [
  body('name')
    .isLength({ min: 1, max: 100 })
    .withMessage('Product name is required and must be less than 100 characters')
    .trim(),
  
  body('description')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Description must be less than 1000 characters')
    .trim(),
  
  body('sku')
    .isLength({ min: 1, max: 50 })
    .withMessage('SKU is required and must be less than 50 characters')
    .matches(/^[A-Z0-9-]+$/)
    .withMessage('SKU can only contain uppercase letters, numbers, and hyphens'),
  
  body('category')
    .isLength({ min: 1, max: 50 })
    .withMessage('Category is required and must be less than 50 characters')
    .trim(),
  
  body('manufacturer')
    .isLength({ min: 1, max: 100 })
    .withMessage('Manufacturer is required and must be less than 100 characters')
    .trim(),
  
  body('price')
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  
  handleValidationErrors
];

// Hologram validation rules
const validateHologram = [
  body('product_id')
    .isInt({ min: 1 })
    .withMessage('Valid product ID is required'),
  
  body('hologram_type')
    .optional()
    .isIn(['basic', 'premium', 'ultra'])
    .withMessage('Hologram type must be basic, premium, or ultra'),
  
  body('batch_number')
    .isLength({ min: 1, max: 50 })
    .withMessage('Batch number is required and must be less than 50 characters')
    .trim(),
  
  body('manufacturing_date')
    .isISO8601()
    .withMessage('Manufacturing date must be a valid date'),
  
  body('expiry_date')
    .optional()
    .isISO8601()
    .withMessage('Expiry date must be a valid date'),
  
  handleValidationErrors
];

// ID parameter validation
const validateId = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('ID must be a positive integer'),
  
  handleValidationErrors
];

// Hologram ID validation
const validateHologramId = [
  param('hologramId')
    .isLength({ min: 1, max: 100 })
    .withMessage('Hologram ID is required and must be less than 100 characters')
    .matches(/^[A-Z0-9-]+$/)
    .withMessage('Hologram ID can only contain uppercase letters, numbers, and hyphens'),
  
  handleValidationErrors
];

// Query parameter validation
const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  
  handleValidationErrors
];

// API Key validation
const validateApiKey = [
  body('key_name')
    .isLength({ min: 1, max: 100 })
    .withMessage('Key name is required and must be less than 100 characters')
    .trim(),
  
  body('permissions')
    .isArray({ min: 1 })
    .withMessage('Permissions must be an array with at least one permission'),
  
  body('permissions.*')
    .isIn(['read', 'write', 'delete', 'admin'])
    .withMessage('Each permission must be read, write, delete, or admin'),
  
  body('expires_at')
    .optional()
    .isISO8601()
    .withMessage('Expiry date must be a valid date'),
  
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  validateUserRegistration,
  validateUserLogin,
  validateProduct,
  validateHologram,
  validateId,
  validateHologramId,
  validatePagination,
  validateApiKey,
};

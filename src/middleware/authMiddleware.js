const jwt = require('jsonwebtoken');
const { getPool } = require('../config/database');

// Protect routes - require valid JWT token
const protect = async (req, res, next) => {
  try {
    let token;

    // Check for token in Authorization header
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        error: { message: 'Not authorized, no token provided' }
      });
    }

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // Get user from database
      const pool = getPool();
      const [users] = await pool.execute(
        'SELECT id, username, email, first_name, last_name, role, is_active FROM users WHERE id = ?',
        [decoded.id]
      );

      if (users.length === 0) {
        return res.status(401).json({
          success: false,
          error: { message: 'Not authorized, user not found' }
        });
      }

      const user = users[0];

      if (!user.is_active) {
        return res.status(401).json({
          success: false,
          error: { message: 'Account is deactivated' }
        });
      }

      // Add user to request object
      req.user = user;
      next();
    } catch (error) {
      return res.status(401).json({
        success: false,
        error: { message: 'Not authorized, invalid token' }
      });
    }
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: { message: 'Server error during authentication' }
    });
  }
};

// Require specific roles
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { message: 'Not authorized, no user found' }
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: { message: `Access denied. Required roles: ${roles.join(', ')}` }
      });
    }

    next();
  };
};

// API Key authentication middleware
const apiKeyAuth = async (req, res, next) => {
  try {
    const apiKey = req.headers['x-api-key'];

    if (!apiKey) {
      return res.status(401).json({
        success: false,
        error: { message: 'API key required' }
      });
    }

    const pool = getPool();
    const [apiKeys] = await pool.execute(`
      SELECT ak.*, u.id as user_id, u.username, u.role, u.is_active
      FROM api_keys ak
      JOIN users u ON ak.user_id = u.id
      WHERE ak.api_key = ? AND ak.is_active = true
    `, [apiKey]);

    if (apiKeys.length === 0) {
      return res.status(401).json({
        success: false,
        error: { message: 'Invalid API key' }
      });
    }

    const apiKeyData = apiKeys[0];

    if (!apiKeyData.is_active) {
      return res.status(401).json({
        success: false,
        error: { message: 'User account is deactivated' }
      });
    }

    // Check if API key has expired
    if (apiKeyData.expires_at && new Date() > new Date(apiKeyData.expires_at)) {
      return res.status(401).json({
        success: false,
        error: { message: 'API key has expired' }
      });
    }

    // Update last used timestamp
    await pool.execute(
      'UPDATE api_keys SET last_used = CURRENT_TIMESTAMP WHERE id = ?',
      [apiKeyData.id]
    );

    // Add API key data to request
    req.apiKey = {
      id: apiKeyData.id,
      permissions: JSON.parse(apiKeyData.permissions),
      user: {
        id: apiKeyData.user_id,
        username: apiKeyData.username,
        role: apiKeyData.role
      }
    };

    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: { message: 'Server error during API key authentication' }
    });
  }
};

// Check API key permissions
const requirePermission = (permission) => {
  return (req, res, next) => {
    if (!req.apiKey) {
      return res.status(401).json({
        success: false,
        error: { message: 'API key authentication required' }
      });
    }

    if (!req.apiKey.permissions.includes(permission) && !req.apiKey.permissions.includes('admin')) {
      return res.status(403).json({
        success: false,
        error: { message: `Permission denied. Required permission: ${permission}` }
      });
    }

    next();
  };
};

module.exports = {
  protect,
  authorize,
  apiKeyAuth,
  requirePermission,
};

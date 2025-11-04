const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { getPool } = require('../config/database');

// @desc    Get all users
// @route   GET /api/v1/users
// @access  Private (Admin only)
const getUsers = async (req, res) => {
  try {
    const pool = getPool();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const role = req.query.role || '';
    const search = req.query.search || '';

    let whereClause = 'WHERE 1=1';
    let queryParams = [];

    if (role) {
      whereClause += ' AND role = ?';
      queryParams.push(role);
    }

    if (search) {
      whereClause += ' AND (username LIKE ? OR email LIKE ? OR first_name LIKE ? OR last_name LIKE ?)';
      queryParams.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    // Get total count
    const [countResult] = await pool.execute(
      `SELECT COUNT(*) as total FROM users ${whereClause}`,
      queryParams
    );
    const total = countResult[0].total;

    // Get users
    const [users] = await pool.execute(
      `SELECT id, username, email, first_name, last_name, role, is_active, created_at, last_login
       FROM users
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [...queryParams, limit, offset]
    );

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while fetching users' }
    });
  }
};

// @desc    Get single user
// @route   GET /api/v1/users/:id
// @access  Private (Admin only)
const getUser = async (req, res) => {
  try {
    const pool = getPool();
    const { id } = req.params;

    const [users] = await pool.execute(
      'SELECT id, username, email, first_name, last_name, role, is_active, created_at, updated_at, last_login FROM users WHERE id = ?',
      [id]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        error: { message: 'User not found' }
      });
    }

    res.json({
      success: true,
      data: { user: users[0] }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while fetching user' }
    });
  }
};

// @desc    Update user
// @route   PUT /api/v1/users/:id
// @access  Private (Admin only)
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { first_name, last_name, role, is_active } = req.body;
    const pool = getPool();

    // Check if user exists
    const [existingUsers] = await pool.execute(
      'SELECT id FROM users WHERE id = ?',
      [id]
    );

    if (existingUsers.length === 0) {
      return res.status(404).json({
        success: false,
        error: { message: 'User not found' }
      });
    }

    // Update user
    await pool.execute(
      'UPDATE users SET first_name = ?, last_name = ?, role = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [first_name, last_name, role, is_active, id]
    );

    // Get updated user
    const [users] = await pool.execute(
      'SELECT id, username, email, first_name, last_name, role, is_active, created_at, updated_at FROM users WHERE id = ?',
      [id]
    );

    res.json({
      success: true,
      data: { user: users[0] },
      message: 'User updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while updating user' }
    });
  }
};

// @desc    Delete user
// @route   DELETE /api/v1/users/:id
// @access  Private (Admin only)
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = getPool();

    // Check if user exists
    const [existingUsers] = await pool.execute(
      'SELECT id FROM users WHERE id = ?',
      [id]
    );

    if (existingUsers.length === 0) {
      return res.status(404).json({
        success: false,
        error: { message: 'User not found' }
      });
    }

    // Prevent deleting self
    if (parseInt(id) === req.user.id) {
      return res.status(400).json({
        success: false,
        error: { message: 'Cannot delete your own account' }
      });
    }

    // Soft delete - deactivate user
    await pool.execute(
      'UPDATE users SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [id]
    );

    res.json({
      success: true,
      message: 'User deactivated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while deleting user' }
    });
  }
};

// @desc    Get user API keys
// @route   GET /api/v1/users/:id/api-keys
// @access  Private (Admin or own keys)
const getUserApiKeys = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = getPool();

    // Check if user can access these API keys
    if (req.user.role !== 'admin' && parseInt(id) !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: { message: 'Access denied' }
      });
    }

    const [apiKeys] = await pool.execute(
      `SELECT id, key_name, api_key, permissions, is_active, last_used, expires_at, created_at
       FROM api_keys
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [id]
    );

    res.json({
      success: true,
      data: { api_keys: apiKeys }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while fetching API keys' }
    });
  }
};

// @desc    Create API key for user
// @route   POST /api/v1/users/:id/api-keys
// @access  Private (Admin or own keys)
const createApiKey = async (req, res) => {
  try {
    const { id } = req.params;
    const { key_name, permissions, expires_at } = req.body;
    const pool = getPool();

    // Check if user can create API keys for this user
    if (req.user.role !== 'admin' && parseInt(id) !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: { message: 'Access denied' }
      });
    }

    // Check if user exists
    const [users] = await pool.execute(
      'SELECT id FROM users WHERE id = ? AND is_active = true',
      [id]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        error: { message: 'User not found or inactive' }
      });
    }

    // Generate API key
    const apiKey = crypto.randomBytes(32).toString('hex');

    // Create API key
    const [result] = await pool.execute(
      'INSERT INTO api_keys (key_name, api_key, user_id, permissions, expires_at) VALUES (?, ?, ?, ?, ?)',
      [key_name, apiKey, id, JSON.stringify(permissions), expires_at]
    );

    // Get created API key
    const [apiKeys] = await pool.execute(
      'SELECT id, key_name, api_key, permissions, is_active, expires_at, created_at FROM api_keys WHERE id = ?',
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      data: { api_key: apiKeys[0] },
      message: 'API key created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while creating API key' }
    });
  }
};

// @desc    Revoke API key
// @route   DELETE /api/v1/users/:id/api-keys/:keyId
// @access  Private (Admin or own keys)
const revokeApiKey = async (req, res) => {
  try {
    const { id, keyId } = req.params;
    const pool = getPool();

    // Check if user can revoke this API key
    if (req.user.role !== 'admin' && parseInt(id) !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: { message: 'Access denied' }
      });
    }

    // Check if API key exists and belongs to the user
    const [apiKeys] = await pool.execute(
      'SELECT id FROM api_keys WHERE id = ? AND user_id = ?',
      [keyId, id]
    );

    if (apiKeys.length === 0) {
      return res.status(404).json({
        success: false,
        error: { message: 'API key not found' }
      });
    }

    // Deactivate API key
    await pool.execute(
      'UPDATE api_keys SET is_active = false WHERE id = ?',
      [keyId]
    );

    res.json({
      success: true,
      message: 'API key revoked successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while revoking API key' }
    });
  }
};

// @desc    Get user statistics
// @route   GET /api/v1/users/:id/stats
// @access  Private (Admin or own stats)
const getUserStats = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = getPool();

    // Check if user can access these stats
    if (req.user.role !== 'admin' && parseInt(id) !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: { message: 'Access denied' }
      });
    }

    // Get user stats
    const [productStats] = await pool.execute(
      'SELECT COUNT(*) as total_products FROM products WHERE created_by = ? AND is_active = true',
      [id]
    );

    const [hologramStats] = await pool.execute(
      'SELECT COUNT(*) as total_holograms FROM holograms WHERE created_by = ?',
      [id]
    );

    const [apiKeyStats] = await pool.execute(
      'SELECT COUNT(*) as total_api_keys FROM api_keys WHERE user_id = ? AND is_active = true',
      [id]
    );

    res.json({
      success: true,
      data: {
        stats: {
          total_products: productStats[0].total_products,
          total_holograms: hologramStats[0].total_holograms,
          total_api_keys: apiKeyStats[0].total_api_keys
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while fetching user stats' }
    });
  }
};

module.exports = {
  getUsers,
  getUser,
  updateUser,
  deleteUser,
  getUserApiKeys,
  createApiKey,
  revokeApiKey,
  getUserStats,
};

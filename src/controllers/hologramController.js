const crypto = require('crypto');
const { getPool } = require('../config/database');

// Generate unique hologram ID
const generateHologramId = (productSku) => {
  const timestamp = Date.now().toString(36);
  const random = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `HOL-${productSku}-${timestamp}-${random}`;
};

// Generate security code
const generateSecurityCode = () => {
  return crypto.randomBytes(16).toString('hex').toUpperCase();
};

// @desc    Get all holograms
// @route   GET /api/v1/holograms
// @access  Private
const getHolograms = async (req, res) => {
  try {
    const pool = getPool();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const status = req.query.status || '';
    const product_id = req.query.product_id || '';

    let whereClause = 'WHERE 1=1';
    let queryParams = [];

    if (status) {
      whereClause += ' AND h.status = ?';
      queryParams.push(status);
    }

    if (product_id) {
      whereClause += ' AND h.product_id = ?';
      queryParams.push(product_id);
    }

    // Get total count
    const [countResult] = await pool.execute(
      `SELECT COUNT(*) as total FROM holograms h ${whereClause}`,
      queryParams
    );
    const total = countResult[0].total;

    // Get holograms with product info
    const [holograms] = await pool.execute(
      `SELECT 
        h.id, h.hologram_id, h.product_id, h.hologram_type, h.status,
        h.batch_number, h.manufacturing_date, h.expiry_date,
        h.verification_count, h.last_verified, h.created_at,
        p.name as product_name, p.sku as product_sku, p.category as product_category,
        u.username as created_by_username
       FROM holograms h
       JOIN products p ON h.product_id = p.id
       JOIN users u ON h.created_by = u.id
       ${whereClause}
       ORDER BY h.created_at DESC
       LIMIT ? OFFSET ?`,
      [...queryParams, limit, offset]
    );

    res.json({
      success: true,
      data: {
        holograms,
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
      error: { message: 'Server error while fetching holograms' }
    });
  }
};

// @desc    Get single hologram
// @route   GET /api/v1/holograms/:id
// @access  Private
const getHologram = async (req, res) => {
  try {
    const pool = getPool();
    const { id } = req.params;

    const [holograms] = await pool.execute(
      `SELECT 
        h.*, p.name as product_name, p.sku as product_sku,
        u.username as created_by_username
       FROM holograms h
       JOIN products p ON h.product_id = p.id
       JOIN users u ON h.created_by = u.id
       WHERE h.id = ?`,
      [id]
    );

    if (holograms.length === 0) {
      return res.status(404).json({
        success: false,
        error: { message: 'Hologram not found' }
      });
    }

    res.json({
      success: true,
      data: { hologram: holograms[0] }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while fetching hologram' }
    });
  }
};

// @desc    Create new hologram
// @route   POST /api/v1/holograms
// @access  Private (Manager/Admin)
const createHologram = async (req, res) => {
  try {
    const { product_id, hologram_type = 'basic', batch_number, manufacturing_date, expiry_date } = req.body;
    const pool = getPool();

    // Get product info
    const [products] = await pool.execute(
      'SELECT sku FROM products WHERE id = ? AND is_active = true',
      [product_id]
    );

    if (products.length === 0) {
      return res.status(404).json({
        success: false,
        error: { message: 'Product not found' }
      });
    }

    const productSku = products[0].sku;
    const hologramId = generateHologramId(productSku);
    const securityCode = generateSecurityCode();

    // Create QR code data
    const qrCodeData = JSON.stringify({
      hologram_id: hologramId,
      product_id: product_id,
      security_code: securityCode,
      verification_url: `${process.env.API_BASE_URL || 'https://api.shieldtag.com'}/verify/${hologramId}`
    });

    // Create hologram
    const [result] = await pool.execute(
      `INSERT INTO holograms (
        hologram_id, product_id, security_code, qr_code_data, hologram_type,
        batch_number, manufacturing_date, expiry_date, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [hologramId, product_id, securityCode, qrCodeData, hologram_type, batch_number, manufacturing_date, expiry_date, req.user.id]
    );

    // Get created hologram
    const [holograms] = await pool.execute(
      `SELECT 
        h.*, p.name as product_name, p.sku as product_sku,
        u.username as created_by_username
       FROM holograms h
       JOIN products p ON h.product_id = p.id
       JOIN users u ON h.created_by = u.id
       WHERE h.id = ?`,
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      data: { hologram: holograms[0] },
      message: 'Hologram created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while creating hologram' }
    });
  }
};

// @desc    Update hologram status
// @route   PUT /api/v1/holograms/:id/status
// @access  Private (Manager/Admin)
const updateHologramStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const pool = getPool();

    if (!['active', 'used', 'expired', 'revoked'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid status. Must be active, used, expired, or revoked' }
      });
    }

    // Check if hologram exists
    const [existingHolograms] = await pool.execute(
      'SELECT id FROM holograms WHERE id = ?',
      [id]
    );

    if (existingHolograms.length === 0) {
      return res.status(404).json({
        success: false,
        error: { message: 'Hologram not found' }
      });
    }

    // Update status
    await pool.execute(
      'UPDATE holograms SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, id]
    );

    // Get updated hologram
    const [holograms] = await pool.execute(
      `SELECT 
        h.*, p.name as product_name, p.sku as product_sku,
        u.username as created_by_username
       FROM holograms h
       JOIN products p ON h.product_id = p.id
       JOIN users u ON h.created_by = u.id
       WHERE h.id = ?`,
      [id]
    );

    res.json({
      success: true,
      data: { hologram: holograms[0] },
      message: 'Hologram status updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while updating hologram status' }
    });
  }
};

// @desc    Verify hologram by hologram ID
// @route   GET /api/v1/holograms/verify/:hologramId
// @access  Public
const verifyHologram = async (req, res) => {
  try {
    const { hologramId } = req.params;
    const { security_code } = req.query;
    const pool = getPool();

    // Get hologram with product info
    const [holograms] = await pool.execute(
      `SELECT 
        h.id, h.hologram_id, h.security_code, h.status, h.expiry_date,
        h.verification_count, p.name as product_name, p.sku as product_sku,
        p.manufacturer, p.category
       FROM holograms h
       JOIN products p ON h.product_id = p.id
       WHERE h.hologram_id = ?`,
      [hologramId]
    );

    if (holograms.length === 0) {
      // Log failed verification
      await pool.execute(
        `INSERT INTO verification_logs (hologram_id, verification_method, verification_result, ip_address, user_agent)
         VALUES (NULL, 'api_call', 'invalid', ?, ?)`,
        [req.ip, req.get('User-Agent')]
      );

      return res.status(404).json({
        success: false,
        error: { message: 'Hologram not found' },
        verification_result: 'invalid'
      });
    }

    const hologram = holograms[0];
    let verificationResult = 'valid';
    let message = 'Hologram is authentic and valid';

    // Check security code if provided
    if (security_code && security_code !== hologram.security_code) {
      verificationResult = 'invalid';
      message = 'Invalid security code';
    }
    // Check if hologram is expired
    else if (hologram.expiry_date && new Date() > new Date(hologram.expiry_date)) {
      verificationResult = 'expired';
      message = 'Hologram has expired';
    }
    // Check hologram status
    else if (hologram.status === 'revoked') {
      verificationResult = 'revoked';
      message = 'Hologram has been revoked';
    }
    else if (hologram.status === 'used') {
      verificationResult = 'used';
      message = 'Hologram has already been used';
    }

    // Log verification attempt
    await pool.execute(
      `INSERT INTO verification_logs (hologram_id, verification_method, verification_result, ip_address, user_agent)
       VALUES (?, 'api_call', ?, ?, ?)`,
      [hologram.id, verificationResult, req.ip, req.get('User-Agent')]
    );

    // Update verification count and last verified timestamp
    await pool.execute(
      `UPDATE holograms 
       SET verification_count = verification_count + 1, last_verified = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [hologram.id]
    );

    res.json({
      success: verificationResult === 'valid',
      data: {
        hologram_id: hologram.hologram_id,
        product: {
          name: hologram.product_name,
          sku: hologram.product_sku,
          manufacturer: hologram.manufacturer,
          category: hologram.category
        },
        verification_result: verificationResult,
        verification_count: hologram.verification_count + 1,
        verified_at: new Date().toISOString()
      },
      message
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error during verification' }
    });
  }
};

// @desc    Get hologram verification logs
// @route   GET /api/v1/holograms/:id/logs
// @access  Private
const getVerificationLogs = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = getPool();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    // Check if hologram exists
    const [holograms] = await pool.execute(
      'SELECT id FROM holograms WHERE id = ?',
      [id]
    );

    if (holograms.length === 0) {
      return res.status(404).json({
        success: false,
        error: { message: 'Hologram not found' }
      });
    }

    // Get total count
    const [countResult] = await pool.execute(
      'SELECT COUNT(*) as total FROM verification_logs WHERE hologram_id = ?',
      [id]
    );
    const total = countResult[0].total;

    // Get verification logs
    const [logs] = await pool.execute(
      `SELECT id, verification_method, verification_result, ip_address, verified_at
       FROM verification_logs
       WHERE hologram_id = ?
       ORDER BY verified_at DESC
       LIMIT ? OFFSET ?`,
      [id, limit, offset]
    );

    res.json({
      success: true,
      data: {
        logs,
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
      error: { message: 'Server error while fetching verification logs' }
    });
  }
};

module.exports = {
  getHolograms,
  getHologram,
  createHologram,
  updateHologramStatus,
  verifyHologram,
  getVerificationLogs,
};

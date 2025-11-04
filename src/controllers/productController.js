const { getPool } = require('../config/database');

// @desc    Get all products
// @route   GET /api/v1/products
// @access  Private
const getProducts = async (req, res) => {
  try {
    const pool = getPool();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const search = req.query.search || '';
    const category = req.query.category || '';

    let whereClause = 'WHERE p.is_active = true';
    let queryParams = [];

    if (search) {
      whereClause += ' AND (p.name LIKE ? OR p.sku LIKE ? OR p.manufacturer LIKE ?)';
      queryParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (category) {
      whereClause += ' AND p.category = ?';
      queryParams.push(category);
    }

    // Get total count
    const [countResult] = await pool.execute(
      `SELECT COUNT(*) as total FROM products p ${whereClause}`,
      queryParams
    );
    const total = countResult[0].total;

    // Get products with creator info
    const [products] = await pool.execute(
      `SELECT 
        p.id, p.name, p.description, p.sku, p.category, p.manufacturer, p.price,
        p.created_at, p.updated_at,
        u.username as created_by_username,
        u.first_name as created_by_first_name,
        u.last_name as created_by_last_name
       FROM products p
       JOIN users u ON p.created_by = u.id
       ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT ? OFFSET ?`,
      [...queryParams, limit, offset]
    );

    res.json({
      success: true,
      data: {
        products,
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
      error: { message: 'Server error while fetching products' }
    });
  }
};

// @desc    Get single product
// @route   GET /api/v1/products/:id
// @access  Private
const getProduct = async (req, res) => {
  try {
    const pool = getPool();
    const { id } = req.params;

    const [products] = await pool.execute(
      `SELECT 
        p.id, p.name, p.description, p.sku, p.category, p.manufacturer, p.price,
        p.is_active, p.created_at, p.updated_at,
        u.username as created_by_username,
        u.first_name as created_by_first_name,
        u.last_name as created_by_last_name
       FROM products p
       JOIN users u ON p.created_by = u.id
       WHERE p.id = ?`,
      [id]
    );

    if (products.length === 0) {
      return res.status(404).json({
        success: false,
        error: { message: 'Product not found' }
      });
    }

    // Get hologram count for this product
    const [hologramCount] = await pool.execute(
      'SELECT COUNT(*) as count FROM holograms WHERE product_id = ?',
      [id]
    );

    const product = {
      ...products[0],
      hologram_count: hologramCount[0].count
    };

    res.json({
      success: true,
      data: { product }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while fetching product' }
    });
  }
};

// @desc    Create new product
// @route   POST /api/v1/products
// @access  Private (Manager/Admin)
const createProduct = async (req, res) => {
  try {
    const { name, description, sku, category, manufacturer, price } = req.body;
    const pool = getPool();

    // Check if SKU already exists
    const [existingProducts] = await pool.execute(
      'SELECT id FROM products WHERE sku = ?',
      [sku]
    );

    if (existingProducts.length > 0) {
      return res.status(400).json({
        success: false,
        error: { message: 'Product with this SKU already exists' }
      });
    }

    // Create product
    const [result] = await pool.execute(
      `INSERT INTO products (name, description, sku, category, manufacturer, price, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [name, description, sku, category, manufacturer, price, req.user.id]
    );

    // Get created product
    const [products] = await pool.execute(
      `SELECT 
        p.id, p.name, p.description, p.sku, p.category, p.manufacturer, p.price,
        p.created_at, p.updated_at,
        u.username as created_by_username,
        u.first_name as created_by_first_name,
        u.last_name as created_by_last_name
       FROM products p
       JOIN users u ON p.created_by = u.id
       WHERE p.id = ?`,
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      data: { product: products[0] },
      message: 'Product created successfully'
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({
        success: false,
        error: { message: 'Product with this SKU already exists' }
      });
    }
    res.status(500).json({
      success: false,
      error: { message: 'Server error while creating product' }
    });
  }
};

// @desc    Update product
// @route   PUT /api/v1/products/:id
// @access  Private (Manager/Admin)
const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, sku, category, manufacturer, price } = req.body;
    const pool = getPool();

    // Check if product exists
    const [existingProducts] = await pool.execute(
      'SELECT id, created_by FROM products WHERE id = ?',
      [id]
    );

    if (existingProducts.length === 0) {
      return res.status(404).json({
        success: false,
        error: { message: 'Product not found' }
      });
    }

    // Check if SKU is being changed and if new SKU already exists
    if (sku) {
      const [duplicateProducts] = await pool.execute(
        'SELECT id FROM products WHERE sku = ? AND id != ?',
        [sku, id]
      );

      if (duplicateProducts.length > 0) {
        return res.status(400).json({
          success: false,
          error: { message: 'Product with this SKU already exists' }
        });
      }
    }

    // Update product
    await pool.execute(
      `UPDATE products 
       SET name = ?, description = ?, sku = ?, category = ?, manufacturer = ?, price = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [name, description, sku, category, manufacturer, price, id]
    );

    // Get updated product
    const [products] = await pool.execute(
      `SELECT 
        p.id, p.name, p.description, p.sku, p.category, p.manufacturer, p.price,
        p.created_at, p.updated_at,
        u.username as created_by_username,
        u.first_name as created_by_first_name,
        u.last_name as created_by_last_name
       FROM products p
       JOIN users u ON p.created_by = u.id
       WHERE p.id = ?`,
      [id]
    );

    res.json({
      success: true,
      data: { product: products[0] },
      message: 'Product updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while updating product' }
    });
  }
};

// @desc    Delete product
// @route   DELETE /api/v1/products/:id
// @access  Private (Admin only)
const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = getPool();

    // Check if product exists
    const [existingProducts] = await pool.execute(
      'SELECT id FROM products WHERE id = ?',
      [id]
    );

    if (existingProducts.length === 0) {
      return res.status(404).json({
        success: false,
        error: { message: 'Product not found' }
      });
    }

    // Soft delete - set is_active to false
    await pool.execute(
      'UPDATE products SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [id]
    );

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while deleting product' }
    });
  }
};

// @desc    Get product categories
// @route   GET /api/v1/products/categories
// @access  Private
const getCategories = async (req, res) => {
  try {
    const pool = getPool();

    const [categories] = await pool.execute(
      'SELECT DISTINCT category FROM products WHERE is_active = true ORDER BY category'
    );

    res.json({
      success: true,
      data: { categories: categories.map(c => c.category) }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Server error while fetching categories' }
    });
  }
};

module.exports = {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  getCategories,
};

const bcrypt = require('bcryptjs');
const { getPool } = require('./database');
const crypto = require('crypto');

const seedDatabase = async () => {
  try {
    const pool = getPool();
    
    console.log('🌱 Starting database seeding...');

    // Create admin user
    const adminPassword = await bcrypt.hash('admin123', 12);
    const [adminResult] = await pool.execute(`
      INSERT IGNORE INTO users (username, email, password_hash, first_name, last_name, role)
      VALUES (?, ?, ?, ?, ?, ?)
    `, ['admin', 'admin@shieldtag.com', adminPassword, 'System', 'Administrator', 'admin']);

    // Create manager user
    const managerPassword = await bcrypt.hash('manager123', 12);
    const [managerResult] = await pool.execute(`
      INSERT IGNORE INTO users (username, email, password_hash, first_name, last_name, role)
      VALUES (?, ?, ?, ?, ?, ?)
    `, ['manager', 'manager@shieldtag.com', managerPassword, 'Product', 'Manager', 'manager']);

    // Create regular user
    const userPassword = await bcrypt.hash('user123', 12);
    const [userResult] = await pool.execute(`
      INSERT IGNORE INTO users (username, email, password_hash, first_name, last_name, role)
      VALUES (?, ?, ?, ?, ?, ?)
    `, ['user', 'user@shieldtag.com', userPassword, 'Regular', 'User', 'user']);

    // Get user IDs
    const [users] = await pool.execute('SELECT id, username FROM users WHERE username IN (?, ?, ?)', ['admin', 'manager', 'user']);
    const adminId = users.find(u => u.username === 'admin').id;
    const managerId = users.find(u => u.username === 'manager').id;

    // Create sample products
    const products = [
      {
        name: 'Premium Electronics Device',
        description: 'High-end electronic device with holographic security features',
        sku: 'ELEC-001',
        category: 'Electronics',
        manufacturer: 'TechCorp Indonesia',
        price: 2500000.00,
        created_by: adminId
      },
      {
        name: 'Luxury Watch Collection',
        description: 'Authentic luxury timepiece with anti-counterfeiting protection',
        sku: 'WATCH-001',
        category: 'Accessories',
        manufacturer: 'TimeKeeper Ltd',
        price: 15000000.00,
        created_by: managerId
      },
      {
        name: 'Pharmaceutical Product',
        description: 'Medical product with tamper-evident holographic seal',
        sku: 'PHARMA-001',
        category: 'Healthcare',
        manufacturer: 'MediCare Indonesia',
        price: 500000.00,
        created_by: adminId
      },
      {
        name: 'Automotive Parts',
        description: 'Original automotive components with security verification',
        sku: 'AUTO-001',
        category: 'Automotive',
        manufacturer: 'AutoParts Indonesia',
        price: 1200000.00,
        created_by: managerId
      }
    ];

    for (const product of products) {
      await pool.execute(`
        INSERT IGNORE INTO products (name, description, sku, category, manufacturer, price, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [product.name, product.description, product.sku, product.category, product.manufacturer, product.price, product.created_by]);
    }

    // Get product IDs
    const [productRows] = await pool.execute('SELECT id, sku FROM products');

    // Create sample holograms for each product
    for (const product of productRows) {
      for (let i = 1; i <= 3; i++) {
        const hologramId = `HOL-${product.sku}-${String(i).padStart(3, '0')}`;
        const securityCode = crypto.randomBytes(16).toString('hex').toUpperCase();
        const qrCodeData = JSON.stringify({
          hologram_id: hologramId,
          product_id: product.id,
          security_code: securityCode,
          verification_url: `https://verify.shieldtag.com/${hologramId}`
        });

        const batchNumber = `BATCH-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`;
        const manufacturingDate = new Date().toISOString().split('T')[0];
        const expiryDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; // 1 year from now

        await pool.execute(`
          INSERT IGNORE INTO holograms (
            hologram_id, product_id, security_code, qr_code_data, 
            hologram_type, batch_number, manufacturing_date, expiry_date, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          hologramId, product.id, securityCode, qrCodeData,
          ['basic', 'premium', 'ultra'][i % 3], batchNumber, manufacturingDate, expiryDate, adminId
        ]);
      }
    }

    // Create sample API keys
    const apiKey1 = crypto.randomBytes(32).toString('hex');
    const apiKey2 = crypto.randomBytes(32).toString('hex');

    await pool.execute(`
      INSERT IGNORE INTO api_keys (key_name, api_key, user_id, permissions)
      VALUES (?, ?, ?, ?)
    `, [
      'Admin API Key',
      apiKey1,
      adminId,
      JSON.stringify(['read', 'write', 'delete', 'admin'])
    ]);

    await pool.execute(`
      INSERT IGNORE INTO api_keys (key_name, api_key, user_id, permissions)
      VALUES (?, ?, ?, ?)
    `, [
      'Manager API Key',
      apiKey2,
      managerId,
      JSON.stringify(['read', 'write'])
    ]);

    console.log('✅ Database seeding completed successfully');
    console.log('📋 Default credentials:');
    console.log('   Admin: admin@shieldtag.com / admin123');
    console.log('   Manager: manager@shieldtag.com / manager123');
    console.log('   User: user@shieldtag.com / user123');
    console.log(`🔑 API Keys created:`);
    console.log(`   Admin API Key: ${apiKey1}`);
    console.log(`   Manager API Key: ${apiKey2}`);

  } catch (error) {
    console.error('❌ Database seeding failed:', error.message);
    throw error;
  }
};

module.exports = { seedDatabase };

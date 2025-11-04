const request = require('supertest');
const app = require('../../src/server');
const { getPool } = require('../../src/config/database');

describe('Product Endpoints', () => {
  let pool;
  let adminToken;
  let managerToken;
  let userToken;
  let adminId;

  beforeAll(async () => {
    pool = getPool();

    // Create test users
    const adminResponse = await request(app)
      .post('/api/v1/auth/register')
      .send({
        username: 'admin_test',
        email: 'admin_test@example.com',
        password: 'TestPass123',
        first_name: 'Admin',
        last_name: 'Test',
        role: 'admin'
      });

    const managerResponse = await request(app)
      .post('/api/v1/auth/register')
      .send({
        username: 'manager_test',
        email: 'manager_test@example.com',
        password: 'TestPass123',
        first_name: 'Manager',
        last_name: 'Test',
        role: 'manager'
      });

    const userResponse = await request(app)
      .post('/api/v1/auth/register')
      .send({
        username: 'user_test',
        email: 'user_test@example.com',
        password: 'TestPass123',
        first_name: 'User',
        last_name: 'Test',
        role: 'user'
      });

    adminToken = adminResponse.body.data.token;
    managerToken = managerResponse.body.data.token;
    userToken = userResponse.body.data.token;
    adminId = adminResponse.body.data.user.id;
  });

  beforeEach(async () => {
    // Clean up test products
    await pool.execute('DELETE FROM products WHERE sku LIKE "TEST-%"');
  });

  describe('POST /api/v1/products', () => {
    const validProductData = {
      name: 'Test Product',
      description: 'A test product for testing',
      sku: 'TEST-001',
      category: 'Electronics',
      manufacturer: 'Test Corp',
      price: 99.99
    };

    it('should create product successfully as admin', async () => {
      const response = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validProductData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.product).toHaveProperty('id');
      expect(response.body.data.product.name).toBe(validProductData.name);
      expect(response.body.data.product.sku).toBe(validProductData.sku);
      expect(response.body.data.product.price).toBe(validProductData.price);
      expect(response.body.message).toBe('Product created successfully');
    });

    it('should create product successfully as manager', async () => {
      const response = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${managerToken}`)
        .send(validProductData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.product.name).toBe(validProductData.name);
    });

    it('should reject product creation as regular user', async () => {
      const response = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${userToken}`)
        .send(validProductData)
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Access denied');
    });

    it('should validate product data', async () => {
      const invalidData = {
        name: '', // Empty name
        sku: 'invalid sku', // Invalid SKU format
        category: '',
        manufacturer: '',
        price: -10 // Negative price
      };

      const response = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(invalidData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toBe('Validation failed');
      expect(response.body.error.details).toBeInstanceOf(Array);
    });

    it('should prevent duplicate SKU', async () => {
      // Create first product
      await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validProductData);

      // Try to create product with same SKU
      const duplicateData = { ...validProductData, name: 'Different Name' };
      const response = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(duplicateData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('already exists');
    });
  });

  describe('GET /api/v1/products', () => {
    beforeEach(async () => {
      // Create test products
      const products = [
        { name: 'Product 1', sku: 'TEST-001', category: 'Electronics', manufacturer: 'Test Corp', price: 100 },
        { name: 'Product 2', sku: 'TEST-002', category: 'Accessories', manufacturer: 'Test Corp', price: 200 },
        { name: 'Product 3', sku: 'TEST-003', category: 'Electronics', manufacturer: 'Other Corp', price: 300 }
      ];

      for (const product of products) {
        await request(app)
          .post('/api/v1/products')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            ...product,
            description: `Description for ${product.name}`
          });
      }
    });

    it('should get all products with pagination', async () => {
      const response = await request(app)
        .get('/api/v1/products')
        .set('Authorization', `Bearer ${userToken}`)
        .query({ page: 1, limit: 2 })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.products).toBeInstanceOf(Array);
      expect(response.body.data.products.length).toBeLessThanOrEqual(2);
      expect(response.body.data.pagination).toHaveProperty('page', 1);
      expect(response.body.data.pagination).toHaveProperty('limit', 2);
      expect(response.body.data.pagination).toHaveProperty('total');
      expect(response.body.data.pagination).toHaveProperty('pages');
    });

    it('should filter products by category', async () => {
      const response = await request(app)
        .get('/api/v1/products')
        .set('Authorization', `Bearer ${userToken}`)
        .query({ category: 'Electronics' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.products).toBeInstanceOf(Array);
      response.body.data.products.forEach(product => {
        expect(product.category).toBe('Electronics');
      });
    });

    it('should search products by name, SKU, or manufacturer', async () => {
      const response = await request(app)
        .get('/api/v1/products')
        .set('Authorization', `Bearer ${userToken}`)
        .query({ search: 'TEST-001' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.products).toBeInstanceOf(Array);
      expect(response.body.data.products.length).toBeGreaterThan(0);
      expect(response.body.data.products[0].sku).toContain('TEST-001');
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get('/api/v1/products')
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('no token provided');
    });
  });

  describe('GET /api/v1/products/:id', () => {
    let productId;

    beforeEach(async () => {
      const createResponse = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Single Product Test',
          description: 'Test product for single retrieval',
          sku: 'TEST-SINGLE',
          category: 'Test',
          manufacturer: 'Test Corp',
          price: 150
        });

      productId = createResponse.body.data.product.id;
    });

    it('should get single product successfully', async () => {
      const response = await request(app)
        .get(`/api/v1/products/${productId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.product).toHaveProperty('id', productId);
      expect(response.body.data.product).toHaveProperty('name', 'Single Product Test');
      expect(response.body.data.product).toHaveProperty('hologram_count');
    });

    it('should return 404 for non-existent product', async () => {
      const response = await request(app)
        .get('/api/v1/products/99999')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toBe('Product not found');
    });

    it('should validate product ID parameter', async () => {
      const response = await request(app)
        .get('/api/v1/products/invalid-id')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toBe('Validation failed');
    });
  });

  describe('PUT /api/v1/products/:id', () => {
    let productId;

    beforeEach(async () => {
      const createResponse = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Update Test Product',
          description: 'Product for update testing',
          sku: 'TEST-UPDATE',
          category: 'Test',
          manufacturer: 'Test Corp',
          price: 200
        });

      productId = createResponse.body.data.product.id;
    });

    it('should update product successfully as admin', async () => {
      const updateData = {
        name: 'Updated Product Name',
        description: 'Updated description',
        sku: 'TEST-UPDATED',
        category: 'Updated Category',
        manufacturer: 'Updated Corp',
        price: 250
      };

      const response = await request(app)
        .put(`/api/v1/products/${productId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.product.name).toBe(updateData.name);
      expect(response.body.data.product.price).toBe(updateData.price);
      expect(response.body.message).toBe('Product updated successfully');
    });

    it('should reject update as regular user', async () => {
      const response = await request(app)
        .put(`/api/v1/products/${productId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Unauthorized Update' })
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Access denied');
    });
  });

  describe('DELETE /api/v1/products/:id', () => {
    let productId;

    beforeEach(async () => {
      const createResponse = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Delete Test Product',
          description: 'Product for delete testing',
          sku: 'TEST-DELETE',
          category: 'Test',
          manufacturer: 'Test Corp',
          price: 100
        });

      productId = createResponse.body.data.product.id;
    });

    it('should delete product successfully as admin', async () => {
      const response = await request(app)
        .delete(`/api/v1/products/${productId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Product deleted successfully');

      // Verify product is soft deleted
      const getResponse = await request(app)
        .get(`/api/v1/products/${productId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);
    });

    it('should reject delete as manager', async () => {
      const response = await request(app)
        .delete(`/api/v1/products/${productId}`)
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Access denied');
    });
  });

  describe('GET /api/v1/products/categories', () => {
    beforeEach(async () => {
      // Create products with different categories
      const categories = ['Electronics', 'Accessories', 'Healthcare'];
      for (let i = 0; i < categories.length; i++) {
        await request(app)
          .post('/api/v1/products')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: `Category Product ${i + 1}`,
            description: `Product in ${categories[i]} category`,
            sku: `TEST-CAT-${i + 1}`,
            category: categories[i],
            manufacturer: 'Test Corp',
            price: 100 + i * 50
          });
      }
    });

    it('should get all product categories', async () => {
      const response = await request(app)
        .get('/api/v1/products/categories')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.categories).toBeInstanceOf(Array);
      expect(response.body.data.categories.length).toBeGreaterThan(0);
      expect(response.body.data.categories).toContain('Electronics');
      expect(response.body.data.categories).toContain('Accessories');
      expect(response.body.data.categories).toContain('Healthcare');
    });
  });
});

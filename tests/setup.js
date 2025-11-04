const { connectDatabase, closeDatabase } = require('../src/config/database');

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing-only';
process.env.DB_NAME = 'shieldtag_security_test';
process.env.BCRYPT_ROUNDS = '4'; // Faster for testing

// Global test setup
beforeAll(async () => {
  try {
    await connectDatabase();
    console.log('✅ Test database connected');
  } catch (error) {
    console.error('❌ Test database connection failed:', error.message);
    process.exit(1);
  }
});

// Global test teardown
afterAll(async () => {
  try {
    await closeDatabase();
    console.log('✅ Test database disconnected');
  } catch (error) {
    console.error('❌ Test database disconnection failed:', error.message);
  }
});

// Increase timeout for database operations
jest.setTimeout(30000);

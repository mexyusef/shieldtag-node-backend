#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { connectDatabase, initializeTables } = require('../src/config/database');
const { seedDatabase } = require('../src/config/seed');

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

const log = (message, color = 'reset') => {
  console.log(`${colors[color]}${message}${colors.reset}`);
};

const createDirectories = () => {
  const directories = ['logs', 'docs'];
  
  directories.forEach(dir => {
    const dirPath = path.join(__dirname, '..', dir);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
      log(`✅ Created directory: ${dir}`, 'green');
    } else {
      log(`📁 Directory already exists: ${dir}`, 'yellow');
    }
  });
};

const checkEnvironment = () => {
  const envPath = path.join(__dirname, '..', '.env');
  
  if (!fs.existsSync(envPath)) {
    log('⚠️ .env file not found. Please copy .env.example to .env and configure it.', 'yellow');
    return false;
  }
  
  // Load environment variables
  require('dotenv').config();
  
  const requiredVars = [
    'DB_HOST',
    'DB_USER', 
    'DB_PASSWORD',
    'DB_NAME',
    'JWT_SECRET'
  ];
  
  const missingVars = requiredVars.filter(varName => process.env[varName] === undefined);
  
  if (missingVars.length > 0) {
    log('❌ Missing required environment variables:', 'red');
    missingVars.forEach(varName => {
      log(`   - ${varName}`, 'red');
    });
    return false;
  }
  
  log('✅ Environment variables configured', 'green');
  return true;
};

const initializeDatabase = async () => {
  try {
    log('🔄 Connecting to database...', 'blue');
    await connectDatabase();
    log('✅ Database connected successfully', 'green');
    
    log('🔄 Initializing database tables...', 'blue');
    await initializeTables();
    log('✅ Database tables initialized', 'green');
    
    return true;
  } catch (error) {
    log(`❌ Database initialization failed: ${error.message}`, 'red');
    return false;
  }
};

const seedDatabaseData = async () => {
  try {
    log('🔄 Seeding database with initial data...', 'blue');
    await seedDatabase();
    log('✅ Database seeded successfully', 'green');
    return true;
  } catch (error) {
    log(`❌ Database seeding failed: ${error.message}`, 'red');
    return false;
  }
};

const displayWelcomeMessage = () => {
  log('\n' + '='.repeat(60), 'cyan');
  log('🛡️  SHIELDTAG HOLOGRAPHIC SECURITY API', 'bright');
  log('='.repeat(60), 'cyan');
  log('');
  log('🚀 Initialization completed successfully!', 'green');
  log('');
  log('📋 Default credentials:', 'yellow');
  log('   Admin: admin@shieldtag.com / admin123', 'white');
  log('   Manager: manager@shieldtag.com / manager123', 'white');
  log('   User: user@shieldtag.com / user123', 'white');
  log('');
  log('🔧 Next steps:', 'yellow');
  log('   1. Start the server: npm run dev', 'white');
  log('   2. Visit health check: http://localhost:3000/health', 'white');
  log('   3. Test API endpoints: http://localhost:3000/api/v1', 'white');
  log('   4. Run tests: npm test', 'white');
  log('');
  log('📚 Documentation: README.md', 'cyan');
  log('🐛 Issues: https://github.com/mexyusef/shieldtag-node-backend/issues', 'cyan');
  log('');
  log('='.repeat(60), 'cyan');
};

const main = async () => {
  log('\n🛡️  Shieldtag API Initialization', 'bright');
  log('================================\n', 'cyan');
  
  // Create necessary directories
  log('📁 Creating directories...', 'blue');
  createDirectories();
  
  // Check environment configuration
  log('\n🔧 Checking environment configuration...', 'blue');
  if (!checkEnvironment()) {
    process.exit(1);
  }
  
  // Initialize database
  log('\n💾 Initializing database...', 'blue');
  if (!await initializeDatabase()) {
    process.exit(1);
  }
  
  // Ask user if they want to seed the database
  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  rl.question('\n🌱 Do you want to seed the database with sample data? (y/N): ', async (answer) => {
    if (answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes') {
      await seedDatabaseData();
    } else {
      log('⏭️ Skipping database seeding', 'yellow');
    }
    
    rl.close();
    displayWelcomeMessage();
    process.exit(0);
  });
};

// Handle errors
process.on('uncaughtException', (error) => {
  log(`💥 Uncaught Exception: ${error.message}`, 'red');
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  log(`💥 Unhandled Rejection: ${reason}`, 'red');
  process.exit(1);
});

// Run initialization
if (require.main === module) {
  main();
}

module.exports = { main };

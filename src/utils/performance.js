const os = require('os');
const { getPool } = require('../config/database');

// Performance monitoring middleware
const performanceMonitor = (req, res, next) => {
  const startTime = process.hrtime.bigint();
  const startMemory = process.memoryUsage();

  // Override res.json to capture response time
  const originalJson = res.json;
  res.json = function(data) {
    const endTime = process.hrtime.bigint();
    const duration = Number(endTime - startTime) / 1000000; // Convert to milliseconds
    const endMemory = process.memoryUsage();

    // Add performance headers
    res.set('X-Response-Time', `${duration.toFixed(2)}ms`);
    res.set('X-Memory-Usage', `${(endMemory.heapUsed / 1024 / 1024).toFixed(2)}MB`);

    // Log slow requests
    if (duration > 1000) { // Log requests taking more than 1 second
      console.warn('🐌 Slow request detected:', {
        method: req.method,
        url: req.originalUrl,
        duration: `${duration.toFixed(2)}ms`,
        memoryDelta: `${((endMemory.heapUsed - startMemory.heapUsed) / 1024 / 1024).toFixed(2)}MB`,
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });
    }

    return originalJson.call(this, data);
  };

  next();
};

// System health check
const getSystemHealth = async () => {
  const memoryUsage = process.memoryUsage();
  const cpuUsage = process.cpuUsage();
  const uptime = process.uptime();

  // Database health check
  let dbHealth = 'unknown';
  let dbResponseTime = null;
  
  try {
    const pool = getPool();
    const startTime = Date.now();
    await pool.execute('SELECT 1');
    dbResponseTime = Date.now() - startTime;
    dbHealth = dbResponseTime < 100 ? 'healthy' : dbResponseTime < 500 ? 'slow' : 'unhealthy';
  } catch (error) {
    dbHealth = 'error';
  }

  return {
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: {
      seconds: Math.floor(uptime),
      human: formatUptime(uptime)
    },
    memory: {
      used: `${(memoryUsage.heapUsed / 1024 / 1024).toFixed(2)}MB`,
      total: `${(memoryUsage.heapTotal / 1024 / 1024).toFixed(2)}MB`,
      external: `${(memoryUsage.external / 1024 / 1024).toFixed(2)}MB`,
      rss: `${(memoryUsage.rss / 1024 / 1024).toFixed(2)}MB`
    },
    cpu: {
      user: cpuUsage.user,
      system: cpuUsage.system
    },
    system: {
      platform: os.platform(),
      arch: os.arch(),
      nodeVersion: process.version,
      totalMemory: `${(os.totalmem() / 1024 / 1024 / 1024).toFixed(2)}GB`,
      freeMemory: `${(os.freemem() / 1024 / 1024 / 1024).toFixed(2)}GB`,
      loadAverage: os.loadavg(),
      cpuCount: os.cpus().length
    },
    database: {
      status: dbHealth,
      responseTime: dbResponseTime ? `${dbResponseTime}ms` : null
    }
  };
};

// Format uptime in human readable format
const formatUptime = (seconds) => {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (secs > 0) parts.push(`${secs}s`);

  return parts.join(' ') || '0s';
};

// Memory usage monitoring
const monitorMemoryUsage = () => {
  const usage = process.memoryUsage();
  const threshold = 500 * 1024 * 1024; // 500MB threshold

  if (usage.heapUsed > threshold) {
    console.warn('⚠️ High memory usage detected:', {
      heapUsed: `${(usage.heapUsed / 1024 / 1024).toFixed(2)}MB`,
      heapTotal: `${(usage.heapTotal / 1024 / 1024).toFixed(2)}MB`,
      external: `${(usage.external / 1024 / 1024).toFixed(2)}MB`,
      rss: `${(usage.rss / 1024 / 1024).toFixed(2)}MB`
    });

    // Suggest garbage collection
    if (global.gc) {
      global.gc();
      console.log('🗑️ Garbage collection triggered');
    }
  }
};

// Database connection pool monitoring
const monitorDatabasePool = async () => {
  try {
    const pool = getPool();
    
    // Get pool statistics if available
    if (pool.pool) {
      const poolStats = {
        totalConnections: pool.pool.allConnections.length,
        freeConnections: pool.pool.freeConnections.length,
        acquiringConnections: pool.pool.acquiringConnections.length,
        queuedRequests: pool.pool.connectionQueue.length
      };

      // Log if pool is getting full
      if (poolStats.freeConnections < 2) {
        console.warn('⚠️ Database connection pool running low:', poolStats);
      }

      return poolStats;
    }
  } catch (error) {
    console.error('❌ Error monitoring database pool:', error.message);
  }
  
  return null;
};

// Performance metrics collection
const collectMetrics = async () => {
  const metrics = {
    timestamp: new Date().toISOString(),
    memory: process.memoryUsage(),
    cpu: process.cpuUsage(),
    uptime: process.uptime(),
    eventLoopDelay: await measureEventLoopDelay(),
    databasePool: await monitorDatabasePool()
  };

  return metrics;
};

// Measure event loop delay
const measureEventLoopDelay = () => {
  return new Promise((resolve) => {
    const start = process.hrtime.bigint();
    setImmediate(() => {
      const delay = Number(process.hrtime.bigint() - start) / 1000000; // Convert to milliseconds
      resolve(delay);
    });
  });
};

// Start performance monitoring
const startPerformanceMonitoring = () => {
  // Monitor memory usage every 30 seconds
  setInterval(monitorMemoryUsage, 30000);

  // Monitor database pool every 60 seconds
  setInterval(monitorDatabasePool, 60000);

  // Collect and log metrics every 5 minutes
  setInterval(async () => {
    const metrics = await collectMetrics();
    
    // Log metrics if event loop delay is high
    if (metrics.eventLoopDelay > 10) {
      console.warn('⚠️ High event loop delay detected:', {
        delay: `${metrics.eventLoopDelay.toFixed(2)}ms`,
        memoryUsed: `${(metrics.memory.heapUsed / 1024 / 1024).toFixed(2)}MB`
      });
    }
  }, 300000); // 5 minutes

  console.log('📊 Performance monitoring started');
};

// Graceful shutdown handler
const gracefulShutdown = (signal) => {
  console.log(`\n🛑 Received ${signal}. Starting graceful shutdown...`);
  
  // Close database connections
  const { closeDatabase } = require('../config/database');
  closeDatabase()
    .then(() => {
      console.log('✅ Database connections closed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Error closing database connections:', error.message);
      process.exit(1);
    });
};

// Register shutdown handlers
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('💥 Uncaught Exception:', error);
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('💥 Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

module.exports = {
  performanceMonitor,
  getSystemHealth,
  collectMetrics,
  startPerformanceMonitoring,
  monitorMemoryUsage,
  monitorDatabasePool,
};

const fs = require('fs');
const path = require('path');

// Ensure logs directory exists
const logsDir = path.join(__dirname, '../../logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const logLevels = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3
};

const currentLogLevel = logLevels[process.env.LOG_LEVEL] || logLevels.info;

const formatMessage = (level, message, meta = {}) => {
  const timestamp = new Date().toISOString();
  const metaString = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
  return `[${timestamp}] ${level.toUpperCase()}: ${message}${metaString}\n`;
};

const writeToFile = (message) => {
  const logFile = process.env.LOG_FILE || path.join(logsDir, 'app.log');
  fs.appendFileSync(logFile, message);
};

const logger = {
  error: (message, meta = {}) => {
    if (currentLogLevel >= logLevels.error) {
      const formattedMessage = formatMessage('error', message, meta);
      console.error(formattedMessage.trim());
      writeToFile(formattedMessage);
    }
  },

  warn: (message, meta = {}) => {
    if (currentLogLevel >= logLevels.warn) {
      const formattedMessage = formatMessage('warn', message, meta);
      console.warn(formattedMessage.trim());
      writeToFile(formattedMessage);
    }
  },

  info: (message, meta = {}) => {
    if (currentLogLevel >= logLevels.info) {
      const formattedMessage = formatMessage('info', message, meta);
      console.log(formattedMessage.trim());
      writeToFile(formattedMessage);
    }
  },

  debug: (message, meta = {}) => {
    if (currentLogLevel >= logLevels.debug) {
      const formattedMessage = formatMessage('debug', message, meta);
      console.log(formattedMessage.trim());
      writeToFile(formattedMessage);
    }
  }
};

module.exports = logger;

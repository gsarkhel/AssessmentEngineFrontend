const fs = require('fs');
const path = require('path');

class Logger {
  constructor() {
    this.logDir = path.join(process.cwd(), 'logs');
    this.ensureLogDirectory();
  }

  ensureLogDirectory() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  getLogFileName(level = 'app') {
    const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
    return `${level}-${date}.log`;
  }

  formatMessage(level, message, data = null) {
    const timestamp = new Date().toISOString();
    let logMessage = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
    
    if (data) {
      if (typeof data === 'object') {
        try {
          logMessage += ` | Data: ${JSON.stringify(data, null, 2)}`;
        } catch (error) {
          logMessage += ` | Data: [Object - JSON.stringify failed: ${error.message}]`;
        }
      } else {
        logMessage += ` | Data: ${data}`;
      }
    }
    
    return logMessage + '\n';
  }

  writeToFile(filename, message) {
    const filePath = path.join(this.logDir, filename);
    
    try {
      fs.appendFileSync(filePath, message);
    } catch (error) {
      // Fallback to console if file writing fails
      console.error('Failed to write to log file:', error.message);
      console.log(message.trim());
    }
  }

  log(level, message, data = null) {
    const filename = this.getLogFileName(level);
    const formattedMessage = this.formatMessage(level, message, data);
    
    this.writeToFile(filename, formattedMessage);
    
    // Also log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.log(formattedMessage.trim());
    }
  }

  info(message, data = null) {
    this.log('info', message, data);
  }

  warn(message, data = null) {
    this.log('warn', message, data);
  }

  error(message, data = null) {
    this.log('error', message, data);
  }

  debug(message, data = null) {
    if (process.env.NODE_ENV === 'development') {
      this.log('debug', message, data);
    }
  }

  // Special method for session logging
  session(message, data = null) {
    this.log('session', message, data);
  }

  // Special method for auth logging
  auth(message, data = null) {
    this.log('auth', message, data);
  }
}

// Create singleton instance
const logger = new Logger();

module.exports = logger; 
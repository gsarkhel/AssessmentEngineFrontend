// Persistent authentication logging utility
// This will help debug authentication issues even when console is cleared

const authLogs = new Map();
const MAX_LOGS = 100; // Keep last 100 log entries

export class AuthLogger {
  static log(level, message, data = {}) {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      message,
      data: JSON.stringify(data),
      id: `${timestamp}_${Math.random().toString(36).substr(2, 9)}`
    };
    
    // Store in memory
    authLogs.set(logEntry.id, logEntry);
    
    // Keep only the last MAX_LOGS entries
    if (authLogs.size > MAX_LOGS) {
      const oldestKey = authLogs.keys().next().value;
      authLogs.delete(oldestKey);
    }
    
    // Also log to console for immediate debugging
    console.log(`[${level}] ${message}`, data);
  }
  
  static info(message, data = {}) {
    this.log('INFO', message, data);
  }
  
  static warn(message, data = {}) {
    this.log('WARN', message, data);
  }
  
  static error(message, data = {}) {
    this.log('ERROR', message, data);
  }
  
  static debug(message, data = {}) {
    this.log('DEBUG', message, data);
  }
  
  static getLogs(limit = 50) {
    const logs = Array.from(authLogs.values())
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, limit);
    
    return logs;
  }
  
  static clearLogs() {
    authLogs.clear();
  }
}

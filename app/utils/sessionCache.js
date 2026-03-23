// Session cache utility to prevent unnecessary API calls
class SessionCache {
  constructor() {
    this.cache = new Map();
    this.cacheTimeout = 5 * 60 * 1000; // 5 minutes cache timeout
  }

  // Generate cache key from session data
  generateKey(session) {
    if (!session) return null;
    return `${session.user?.id || 'anonymous'}_${session.accessToken?.slice(-10) || 'no-token'}`;
  }

  // Get cached data
  get(session, key) {
    const sessionKey = this.generateKey(session);
    if (!sessionKey) return null;

    const cacheEntry = this.cache.get(`${sessionKey}_${key}`);
    if (!cacheEntry) return null;

    // Check if cache is expired
    if (Date.now() - cacheEntry.timestamp > this.cacheTimeout) {
      this.cache.delete(`${sessionKey}_${key}`);
      return null;
    }

    return cacheEntry.data;
  }

  // Set cached data
  set(session, key, data) {
    const sessionKey = this.generateKey(session);
    if (!sessionKey) return;

    this.cache.set(`${sessionKey}_${key}`, {
      data,
      timestamp: Date.now()
    });
  }

  // Clear cache for a specific session
  clear(session) {
    const sessionKey = this.generateKey(session);
    if (!sessionKey) return;

    // Remove all entries for this session
    for (const [key] of this.cache) {
      if (key.startsWith(sessionKey)) {
        this.cache.delete(key);
      }
    }
  }

  // Clear all cache
  clearAll() {
    this.cache.clear();
  }

  // Clean up expired entries
  cleanup() {
    const now = Date.now();
    for (const [key, entry] of this.cache) {
      if (now - entry.timestamp > this.cacheTimeout) {
        this.cache.delete(key);
      }
    }
  }
}

// Create singleton instance
const sessionCache = new SessionCache();

// Clean up expired cache entries every 10 minutes
setInterval(() => {
  sessionCache.cleanup();
}, 10 * 60 * 1000);

export default sessionCache;

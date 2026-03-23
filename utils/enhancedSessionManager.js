/**
 * Enhanced Session Manager
 * Prevents race conditions and cache conflicts in authentication
 */

class EnhancedSessionManager {
  constructor() {
    this.refreshInProgress = false;
    this.refreshPromise = null;
    this.sessionCache = new Map();
    this.cacheTimeout = 5 * 60 * 1000; // 5 minutes
  }

  /**
   * Get session with caching and race condition prevention
   */
  async getSession(forceRefresh = false) {
    const cacheKey = 'current_session';
    
    // Return cached session if not forcing refresh and cache is valid
    if (!forceRefresh && this.sessionCache.has(cacheKey)) {
      const cached = this.sessionCache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        console.log('🔍 Using cached session');
        return cached.data;
      }
    }

    // If refresh is already in progress, wait for it
    if (this.refreshInProgress && this.refreshPromise) {
      console.log('⏳ Refresh in progress, waiting...');
      return await this.refreshPromise;
    }

    // Start new refresh
    this.refreshInProgress = true;
    this.refreshPromise = this.performSessionRefresh();
    
    try {
      const session = await this.refreshPromise;
      this.sessionCache.set(cacheKey, {
        data: session,
        timestamp: Date.now()
      });
      return session;
    } finally {
      this.refreshInProgress = false;
      this.refreshPromise = null;
    }
  }

  /**
   * Perform actual session refresh
   */
  async performSessionRefresh() {
    try {
      console.log('🔄 Performing session refresh...');
      
      // Import NextAuth dynamically
      const { getSession } = await import('next-auth/react');
      
      if (typeof getSession === 'function') {
        const session = await getSession();
        console.log('✅ Session refreshed successfully');
        return session;
      } else {
        throw new Error('getSession function not available');
      }
    } catch (error) {
      console.error('❌ Session refresh failed:', error);
      throw error;
    }
  }

  /**
   * Update session with new data
   */
  async updateSession(updateData) {
    try {
      console.log('🔄 Updating session...');
      
      // Import NextAuth dynamically
      const { update } = await import('next-auth/react');
      
      if (typeof update === 'function') {
        const result = await update(updateData);
        
        // Clear cache to force fresh fetch
        this.clearCache();
        
        console.log('✅ Session updated successfully');
        return result;
      } else {
        throw new Error('update function not available');
      }
    } catch (error) {
      console.error('❌ Session update failed:', error);
      throw error;
    }
  }

  /**
   * Clear session cache
   */
  clearCache() {
    this.sessionCache.clear();
    console.log('🧹 Session cache cleared');
  }

  /**
   * Check if session is valid
   */
  isSessionValid(session) {
    if (!session) return false;
    
    // Check for critical errors
    if (session.error && session.critical) {
      return false;
    }
    
    // Check for access token
    if (!session.accessToken) {
      return false;
    }
    
    // Check token expiry
    if (session.accessTokenExpires && Date.now() >= session.accessTokenExpires) {
      return false;
    }
    
    return true;
  }

  /**
   * Get session with automatic refresh if needed
   */
  async getValidSession() {
    let session = await this.getSession();
    
    // If session is invalid, try to refresh
    if (!this.isSessionValid(session)) {
      console.log('⚠️ Session invalid, attempting refresh...');
      session = await this.getSession(true); // Force refresh
    }
    
    return session;
  }

  /**
   * Handle authentication errors
   */
  handleAuthError(error, session) {
    console.error('❌ Authentication error:', error);
    
    // Clear cache on critical errors
    if (session?.critical) {
      this.clearCache();
    }
    
    // Return appropriate error response
    return {
      error: error.message || 'Authentication failed',
      critical: session?.critical || false,
      session: null
    };
  }
}

// Create singleton instance
const sessionManager = new EnhancedSessionManager();

export default sessionManager;

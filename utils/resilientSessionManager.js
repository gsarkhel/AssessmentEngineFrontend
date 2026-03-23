/**
 * Resilient Session Manager
 * 
 * This module provides robust session management that handles:
 * - Network connectivity issues
 * - Automatic session restoration from cookies/localStorage
 * - Token refresh with exponential backoff retry
 * - Offline detection and graceful degradation
 * - Cross-tab session synchronization
 */

import { getSession, signOut, update } from 'next-auth/react';

class ResilientSessionManager {
  constructor() {
    this.isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    this.retryAttempts = 0;
    this.maxRetries = 3;
    this.baseRetryDelay = 1000; // 1 second
    this.maxRetryDelay = 30000; // 30 seconds
    this.refreshInProgress = false;
    this.lastRefreshTime = 0;
    this.refreshThreshold = 5 * 60 * 1000; // 5 minutes before expiry
    this.warningThreshold = 10 * 60 * 1000; // 10 minutes warning
    this.retryTimeoutId = null;
    this.periodicCheckId = null;
    this.eventListeners = new Map();
    this.sessionCache = new Map();
    this.isInitialized = false;
    
    // Session storage keys
    this.STORAGE_KEYS = {
      SESSION_BACKUP: 'resilient_session_backup',
      REFRESH_TOKEN: 'resilient_refresh_token',
      SESSION_EXPIRY: 'resilient_session_expiry',
      LAST_REFRESH: 'resilient_last_refresh',
      NETWORK_STATUS: 'resilient_network_status'
    };

    this.initialize();
  }

  /**
   * Initialize the session manager
   */
  initialize() {
    if (this.isInitialized) return;
    
    this.setupNetworkListeners();
    this.setupStorageListeners();
    this.restoreSessionFromStorage();
    this.startPeriodicSessionCheck();
    this.isInitialized = true;
    
    console.log('🔄 ResilientSessionManager initialized');
  }

  /**
   * Setup network connectivity listeners
   */
  setupNetworkListeners() {
    if (typeof window === 'undefined') return;

    // Listen for online/offline events
    window.addEventListener('online', this.handleOnline.bind(this));
    window.addEventListener('offline', this.handleOffline.bind(this));

    // Listen for visibility change (tab focus)
    document.addEventListener('visibilitychange', this.handleVisibilityChange.bind(this));

    // Listen for storage changes (cross-tab sync)
    window.addEventListener('storage', this.handleStorageChange.bind(this));
  }

  /**
   * Setup storage event listeners for cross-tab synchronization
   */
  setupStorageListeners() {
    // Listen for custom storage events
    if (typeof window !== 'undefined') {
      window.addEventListener('sessionUpdated', this.handleSessionUpdate.bind(this));
      window.addEventListener('sessionExpired', this.handleSessionExpiry.bind(this));
    }
  }

  /**
   * Handle network coming online
   */
  async handleOnline() {
    console.log('🌐 Network is back online');
    this.isOnline = true;
    this.emit('networkOnline');
    
    // Try to restore session immediately when network comes back
    await this.restoreSessionFromStorage();
    
    // Attempt to refresh session if it was failing due to network
    if (this.retryAttempts > 0) {
      await this.refreshSession(true);
    }
  }

  /**
   * Handle network going offline
   */
  handleOffline() {
    console.log('📡 Network is offline');
    this.isOnline = false;
    this.emit('networkOffline');
    
    // Save current session state for restoration
    this.saveSessionToStorage();
  }

  /**
   * Handle tab visibility change
   */
  async handleVisibilityChange() {
    if (!document.hidden) {
      // Tab became visible, check session status
      await this.checkSessionStatus();
    }
  }

  /**
   * Handle storage changes (cross-tab synchronization)
   */
  handleStorageChange(event) {
    if (event.key === this.STORAGE_KEYS.SESSION_BACKUP) {
      try {
        const sessionData = JSON.parse(event.newValue);
        if (sessionData) {
          this.sessionCache.set('backup', sessionData);
          this.emit('sessionRestored', sessionData);
        }
      } catch (error) {
        console.warn('Failed to parse session data from storage:', error);
      }
    }
  }

  /**
   * Handle session update events
   */
  handleSessionUpdate(event) {
    const sessionData = event.detail;
    this.sessionCache.set('current', sessionData);
    this.saveSessionToStorage(sessionData);
  }

  /**
   * Handle session expiry events
   */
  handleSessionExpiry() {
    console.log('⏰ Session expired');
    this.clearSessionStorage();
    this.emit('sessionExpired');
  }

  /**
   * Save session data to persistent storage
   */
  saveSessionToStorage(sessionData = null) {
    if (typeof window === 'undefined') return;

    try {
      // Get current session if not provided
      if (!sessionData) {
        sessionData = this.sessionCache.get('current');
      }

      if (sessionData) {
        const backupData = {
          ...sessionData,
          timestamp: Date.now(),
          networkStatus: this.isOnline
        };

        localStorage.setItem(this.STORAGE_KEYS.SESSION_BACKUP, JSON.stringify(backupData));
        
        // Also save to sessionStorage as backup
        sessionStorage.setItem(this.STORAGE_KEYS.SESSION_BACKUP, JSON.stringify(backupData));
        
        console.log('💾 Session saved to storage');
      }
    } catch (error) {
      console.warn('Failed to save session to storage:', error);
    }
  }

  /**
   * Restore session from persistent storage
   */
  async restoreSessionFromStorage() {
    if (typeof window === 'undefined') return null;

    try {
      // Try localStorage first
      let sessionData = localStorage.getItem(this.STORAGE_KEYS.SESSION_BACKUP);
      
      // Fallback to sessionStorage
      if (!sessionData) {
        sessionData = sessionStorage.getItem(this.STORAGE_KEYS.SESSION_BACKUP);
      }

      if (sessionData) {
        const parsedData = JSON.parse(sessionData);
        
        // Check if session is not too old (max 24 hours)
        const maxAge = 24 * 60 * 60 * 1000; // 24 hours
        if (Date.now() - parsedData.timestamp < maxAge) {
          this.sessionCache.set('backup', parsedData);
          console.log('🔄 Session restored from storage');
          this.emit('sessionRestored', parsedData);
          return parsedData;
        } else {
          console.log('🗑️ Stored session is too old, clearing');
          this.clearSessionStorage();
        }
      }
    } catch (error) {
      console.warn('Failed to restore session from storage:', error);
      this.clearSessionStorage();
    }

    return null;
  }

  /**
   * Clear session storage
   */
  clearSessionStorage() {
    if (typeof window === 'undefined') return;

    try {
      Object.values(this.STORAGE_KEYS).forEach(key => {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
      });
      
      this.sessionCache.clear();
      console.log('🧹 Session storage cleared');
    } catch (error) {
      console.warn('Failed to clear session storage:', error);
    }
  }

  /**
   * Get current session with fallback to stored session
   */
  async getCurrentSession(forceRefresh = false) {
    try {
      // First try to get live session
      if (!forceRefresh) {
        const liveSession = await getSession();
        if (liveSession && !liveSession.error) {
          this.sessionCache.set('current', liveSession);
          return liveSession;
        }
      }

      // Fallback to stored session
      const storedSession = this.sessionCache.get('backup') || await this.restoreSessionFromStorage();
      if (storedSession) {
        console.log('🔄 Using stored session as fallback');
        return storedSession;
      }

      return null;
    } catch (error) {
      console.warn('Failed to get current session:', error);
      return null;
    }
  }

  /**
   * Refresh session with network resilience
   */
  async refreshSession(forceRefresh = false) {
    // Prevent multiple simultaneous refresh attempts
    if (this.refreshInProgress && !forceRefresh) {
      console.log('🔄 Session refresh already in progress');
      return false;
    }

    // Check if we're online
    if (!this.isOnline) {
      console.log('📡 Network offline, skipping refresh');
      this.emit('refreshSkipped', { reason: 'network_offline' });
      return false;
    }

    // Check if enough time has passed since last refresh
    const now = Date.now();
    if (!forceRefresh && (now - this.lastRefreshTime) < this.refreshThreshold) {
      console.log('⏰ Refresh too soon, skipping');
      return true;
    }

    this.refreshInProgress = true;
    this.lastRefreshTime = now;

    try {
      console.log(`🔄 Attempting session refresh (attempt ${this.retryAttempts + 1}/${this.maxRetries + 1})`);

      // Force session update
      const result = await update({ forceRefresh: true });
      
      if (result?.error) {
        throw new Error(`Session refresh failed: ${result.error}`);
      }

      // Get updated session
      const updatedSession = await getSession();
      
      if (updatedSession && !updatedSession.error) {
        this.sessionCache.set('current', updatedSession);
        this.saveSessionToStorage(updatedSession);
        this.retryAttempts = 0; // Reset retry count on success
        
        console.log('✅ Session refreshed successfully');
        this.emit('sessionRefreshed', updatedSession);
        return true;
      } else {
        throw new Error('Session update returned invalid session');
      }

    } catch (error) {
      console.error('Session refresh error:', error);
      
      // Handle specific error types
      if (error.message?.includes('invalid_grant') || 
          error.message?.includes('RefreshAccessTokenError') ||
          error.message?.includes('unauthorized')) {
        console.log('🔐 Critical refresh error, session expired');
        this.handleSessionExpiry();
        return false;
      }

      // Handle network errors with retry
      if (this.isNetworkError(error)) {
        return await this.handleRefreshRetry(error);
      }

      this.emit('refreshFailed', { error: error.message });
      return false;

    } finally {
      this.refreshInProgress = false;
    }
  }

  /**
   * Handle refresh retry with exponential backoff
   */
  async handleRefreshRetry(error) {
    if (this.retryAttempts >= this.maxRetries) {
      console.error(`Max retries (${this.maxRetries}) reached for session refresh`);
      this.retryAttempts = 0;
      this.emit('refreshFailed', { error: error.message, maxRetriesReached: true });
      return false;
    }

    this.retryAttempts++;
    const delay = Math.min(
      this.baseRetryDelay * Math.pow(2, this.retryAttempts - 1),
      this.maxRetryDelay
    );

    console.log(`🔄 Retrying session refresh in ${delay}ms (attempt ${this.retryAttempts}/${this.maxRetries})`);
    this.emit('refreshRetry', { attempt: this.retryAttempts, delay });

    return new Promise((resolve) => {
      this.retryTimeoutId = setTimeout(async () => {
        const success = await this.refreshSession(true);
        resolve(success);
      }, delay);
    });
  }

  /**
   * Check if error is network-related
   */
  isNetworkError(error) {
    const networkErrors = [
      'Network Error',
      'Failed to fetch',
      'ERR_NETWORK',
      'ERR_INTERNET_DISCONNECTED',
      'ERR_CONNECTION_REFUSED',
      'ERR_CONNECTION_TIMED_OUT',
      'ERR_CONNECTION_RESET'
    ];

    return networkErrors.some(networkError => 
      error.message?.includes(networkError) || 
      error.name?.includes(networkError) ||
      error.code === 'NETWORK_ERROR'
    );
  }

  /**
   * Check session status and handle warnings/expiry
   */
  async checkSessionStatus() {
    try {
      const session = await this.getCurrentSession();
      
      if (!session) {
        this.emit('sessionExpired');
        return { status: 'expired', session: null };
      }

      // Check if session has expiry information
      if (session.accessTokenExpires) {
        const now = Date.now();
        const timeUntilExpiry = session.accessTokenExpires - now;
        
        if (timeUntilExpiry <= 0) {
          console.log('⏰ Session has expired');
          this.handleSessionExpiry();
          return { status: 'expired', session: null };
        }

        if (timeUntilExpiry <= this.warningThreshold) {
          const minutesLeft = Math.ceil(timeUntilExpiry / (60 * 1000));
          console.log(`⚠️ Session will expire in ${minutesLeft} minutes`);
          this.emit('sessionWarning', { minutesLeft, timeUntilExpiry });
          
          // Auto-refresh if close to expiry
          if (timeUntilExpiry <= this.refreshThreshold) {
            await this.refreshSession();
          }
        }
      }

      return { status: 'valid', session };
    } catch (error) {
      console.error('Session status check failed:', error);
      return { status: 'error', session: null, error };
    }
  }

  /**
   * Start periodic session monitoring
   */
  startPeriodicSessionCheck() {
    // Check every 2 minutes for more responsive session management
    this.periodicCheckId = setInterval(async () => {
      await this.checkSessionStatus();
    }, 2 * 60 * 1000);
  }

  /**
   * Stop periodic session monitoring
   */
  stopPeriodicSessionCheck() {
    if (this.periodicCheckId) {
      clearInterval(this.periodicCheckId);
      this.periodicCheckId = null;
    }
  }

  /**
   * Event emitter functionality
   */
  on(event, callback) {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event).push(callback);
  }

  off(event, callback) {
    if (this.eventListeners.has(event)) {
      const listeners = this.eventListeners.get(event);
      const index = listeners.indexOf(callback);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    }
  }

  emit(event, data = null) {
    if (this.eventListeners.has(event)) {
      this.eventListeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in event listener for ${event}:`, error);
        }
      });
    }
  }

  /**
   * Cleanup resources
   */
  destroy() {
    this.stopPeriodicSessionCheck();
    
    if (this.retryTimeoutId) {
      clearTimeout(this.retryTimeoutId);
    }

    // Remove event listeners
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
      window.removeEventListener('offline', this.handleOffline);
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      window.removeEventListener('storage', this.handleStorageChange);
    }

    this.eventListeners.clear();
    this.sessionCache.clear();
    this.isInitialized = false;
    
    console.log('🧹 ResilientSessionManager destroyed');
  }

  /**
   * Get session manager status
   */
  getStatus() {
    return {
      isOnline: this.isOnline,
      isInitialized: this.isInitialized,
      refreshInProgress: this.refreshInProgress,
      retryAttempts: this.retryAttempts,
      lastRefreshTime: this.lastRefreshTime,
      hasStoredSession: this.sessionCache.has('backup'),
      hasCurrentSession: this.sessionCache.has('current')
    };
  }
}

// Create singleton instance
const resilientSessionManager = new ResilientSessionManager();

export default resilientSessionManager;

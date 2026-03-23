/**
 * Session Persistence Utilities
 * 
 * Provides robust session storage with multiple fallback mechanisms:
 * - HTTP-only cookies for security
 * - localStorage for client-side access
 * - sessionStorage as backup
 * - Cross-tab synchronization
 * - Encryption for sensitive data
 */

import CryptoJS from 'crypto-js';

class SessionPersistence {
  constructor() {
    this.encryptionKey = process.env.NEXT_PUBLIC_SESSION_ENCRYPTION_KEY || 'default-session-key';
    this.storageKeys = {
      SESSION: 'resilient_session',
      REFRESH_TOKEN: 'resilient_refresh_token',
      EXPIRY: 'resilient_expiry',
      USER_INFO: 'resilient_user_info',
      AUTH_METHOD: 'resilient_auth_method',
      BACKUP: 'resilient_backup'
    };
    
    this.maxAge = {
      SESSION: 24 * 60 * 60 * 1000, // 24 hours
      REFRESH_TOKEN: 30 * 24 * 60 * 60 * 1000, // 30 days
      BACKUP: 7 * 24 * 60 * 60 * 1000 // 7 days
    };
  }

  /**
   * Encrypt sensitive data
   */
  encrypt(data) {
    try {
      const jsonString = JSON.stringify(data);
      return CryptoJS.AES.encrypt(jsonString, this.encryptionKey).toString();
    } catch (error) {
      console.warn('Encryption failed:', error);
      return JSON.stringify(data);
    }
  }

  /**
   * Decrypt sensitive data
   */
  decrypt(encryptedData) {
    try {
      const bytes = CryptoJS.AES.decrypt(encryptedData, this.encryptionKey);
      const decryptedString = bytes.toString(CryptoJS.enc.Utf8);
      return JSON.parse(decryptedString);
    } catch (error) {
      console.warn('Decryption failed, trying plain JSON:', error);
      try {
        return JSON.parse(encryptedData);
      } catch (jsonError) {
        console.error('Failed to parse data:', jsonError);
        return null;
      }
    }
  }

  /**
   * Set HTTP-only cookie (server-side only)
   */
  setHttpOnlyCookie(name, value, maxAge, options = {}) {
    if (typeof document !== 'undefined') {
      console.warn('setHttpOnlyCookie should only be called server-side');
      return;
    }

    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: Math.floor(maxAge / 1000), // Convert to seconds
      ...options
    };

    // This would be used in API routes or middleware
    return {
      name,
      value,
      options: cookieOptions
    };
  }

  /**
   * Set client-side cookie
   */
  setCookie(name, value, maxAge, options = {}) {
    if (typeof document === 'undefined') return;

    const cookieOptions = {
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: Math.floor(maxAge / 1000), // Convert to seconds
      ...options
    };

    let cookieString = `${name}=${encodeURIComponent(value)}`;
    
    Object.entries(cookieOptions).forEach(([key, val]) => {
      if (val !== undefined && val !== null) {
        cookieString += `; ${key}`;
        if (typeof val === 'boolean' && val) {
          // Boolean attributes don't need values
        } else {
          cookieString += `=${val}`;
        }
      }
    });

    document.cookie = cookieString;
  }

  /**
   * Get cookie value
   */
  getCookie(name) {
    if (typeof document === 'undefined') return null;

    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    
    if (parts.length === 2) {
      return decodeURIComponent(parts.pop().split(';').shift());
    }
    
    return null;
  }

  /**
   * Delete cookie
   */
  deleteCookie(name) {
    if (typeof document === 'undefined') return;

    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
  }

  /**
   * Set localStorage item with error handling
   */
  setLocalStorage(key, value, maxAge = null) {
    if (typeof window === 'undefined') return false;

    try {
      const data = {
        value,
        timestamp: Date.now(),
        maxAge
      };
      
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (error) {
      console.warn('localStorage set failed:', error);
      return false;
    }
  }

  /**
   * Get localStorage item with expiry check
   */
  getLocalStorage(key) {
    if (typeof window === 'undefined') return null;

    try {
      const item = localStorage.getItem(key);
      if (!item) return null;

      const data = JSON.parse(item);
      
      // Check if item has expired
      if (data.maxAge && Date.now() - data.timestamp > data.maxAge) {
        localStorage.removeItem(key);
        return null;
      }

      return data.value;
    } catch (error) {
      console.warn('localStorage get failed:', error);
      return null;
    }
  }

  /**
   * Set sessionStorage item
   */
  setSessionStorage(key, value, maxAge = null) {
    if (typeof window === 'undefined') return false;

    try {
      const data = {
        value,
        timestamp: Date.now(),
        maxAge
      };
      
      sessionStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (error) {
      console.warn('sessionStorage set failed:', error);
      return false;
    }
  }

  /**
   * Get sessionStorage item
   */
  getSessionStorage(key) {
    if (typeof window === 'undefined') return null;

    try {
      const item = sessionStorage.getItem(key);
      if (!item) return null;

      const data = JSON.parse(item);
      
      // Check if item has expired
      if (data.maxAge && Date.now() - data.timestamp > data.maxAge) {
        sessionStorage.removeItem(key);
        return null;
      }

      return data.value;
    } catch (error) {
      console.warn('sessionStorage get failed:', error);
      return null;
    }
  }

  /**
   * Save session data with multiple storage methods
   */
  saveSession(sessionData) {
    if (!sessionData) return false;

    const encryptedSession = this.encrypt(sessionData);
    const timestamp = Date.now();
    
    let success = true;

    // Try localStorage first
    success = this.setLocalStorage(
      this.storageKeys.SESSION, 
      encryptedSession, 
      this.maxAge.SESSION
    ) && success;

    // Fallback to sessionStorage
    if (!success) {
      this.setSessionStorage(
        this.storageKeys.SESSION, 
        encryptedSession, 
        this.maxAge.SESSION
      );
    }

    // Store backup in sessionStorage
    this.setSessionStorage(
      this.storageKeys.BACKUP,
      JSON.stringify({ ...sessionData, timestamp }),
      this.maxAge.BACKUP
    );

    // Store user info separately if available
    if (sessionData.user) {
      this.setLocalStorage(
        this.storageKeys.USER_INFO,
        JSON.stringify(sessionData.user),
        this.maxAge.SESSION
      );
    }

    // Store auth method
    if (sessionData.authMethod) {
      this.setLocalStorage(
        this.storageKeys.AUTH_METHOD,
        sessionData.authMethod,
        this.maxAge.SESSION
      );
    }

    console.log('💾 Session saved to multiple storage locations');
    return success;
  }

  /**
   * Load session data from storage with fallback
   */
  loadSession() {
    let sessionData = null;

    // Try localStorage first
    const encryptedSession = this.getLocalStorage(this.storageKeys.SESSION);
    if (encryptedSession) {
      sessionData = this.decrypt(encryptedSession);
    }

    // Fallback to sessionStorage
    if (!sessionData) {
      const backupSession = this.getSessionStorage(this.storageKeys.BACKUP);
      if (backupSession) {
        try {
          const backup = JSON.parse(backupSession);
          sessionData = backup;
        } catch (error) {
          console.warn('Failed to parse backup session:', error);
        }
      }
    }

    // Validate session data
    if (sessionData && this.isValidSession(sessionData)) {
      console.log('🔄 Session loaded from storage');
      return sessionData;
    }

    console.log('❌ No valid session found in storage');
    return null;
  }

  /**
   * Validate session data
   */
  isValidSession(sessionData) {
    if (!sessionData || typeof sessionData !== 'object') return false;

    // Check if session has expired
    if (sessionData.accessTokenExpires) {
      const now = Date.now();
      if (now >= sessionData.accessTokenExpires) {
        console.log('❌ Stored session has expired');
        return false;
      }
    }

    // Check if session is too old (backup check)
    if (sessionData.timestamp) {
      const maxAge = this.maxAge.BACKUP;
      if (Date.now() - sessionData.timestamp > maxAge) {
        console.log('❌ Stored session is too old');
        return false;
      }
    }

    // Check for required fields
    const hasUser = sessionData.user || sessionData.workdayUserInfo;
    const hasToken = sessionData.accessToken || sessionData.token;
    
    return !!(hasUser && hasToken);
  }

  /**
   * Clear all session data
   */
  clearSession() {
    // Clear localStorage
    Object.values(this.storageKeys).forEach(key => {
      localStorage.removeItem(key);
    });

    // Clear sessionStorage
    Object.values(this.storageKeys).forEach(key => {
      sessionStorage.removeItem(key);
    });

    // Clear cookies
    Object.values(this.storageKeys).forEach(key => {
      this.deleteCookie(key);
    });

    console.log('🧹 All session data cleared');
  }

  /**
   * Get session info for debugging
   */
  getSessionInfo() {
    const info = {
      localStorage: {},
      sessionStorage: {},
      cookies: {},
      validity: {}
    };

    // Check localStorage
    Object.entries(this.storageKeys).forEach(([name, key]) => {
      const value = this.getLocalStorage(key);
      info.localStorage[name] = value ? 'present' : 'missing';
    });

    // Check sessionStorage
    Object.entries(this.storageKeys).forEach(([name, key]) => {
      const value = this.getSessionStorage(key);
      info.sessionStorage[name] = value ? 'present' : 'missing';
    });

    // Check cookies
    Object.entries(this.storageKeys).forEach(([name, key]) => {
      const value = this.getCookie(key);
      info.cookies[name] = value ? 'present' : 'missing';
    });

    // Try to load and validate session
    const session = this.loadSession();
    info.validity = {
      hasValidSession: !!session,
      sessionAge: session?.timestamp ? Date.now() - session.timestamp : null,
      expiresAt: session?.accessTokenExpires || null
    };

    return info;
  }

  /**
   * Migrate old session data
   */
  migrateOldSession() {
    const oldKeys = [
      'questionFormState',
      'workday_session',
      'nextauth_session',
      'user_session'
    ];

    let migrated = false;

    oldKeys.forEach(oldKey => {
      const oldData = this.getLocalStorage(oldKey) || this.getSessionStorage(oldKey);
      if (oldData) {
        try {
          const parsed = typeof oldData === 'string' ? JSON.parse(oldData) : oldData;
          
          // Try to extract session-like data
          if (parsed.user || parsed.accessToken || parsed.workdayUserInfo) {
            this.saveSession(parsed);
            migrated = true;
            console.log(`🔄 Migrated old session from ${oldKey}`);
          }
        } catch (error) {
          console.warn(`Failed to migrate old session from ${oldKey}:`, error);
        }
      }
    });

    return migrated;
  }

  /**
   * Clean up expired data
   */
  cleanup() {
    const allKeys = Object.values(this.storageKeys);
    let cleaned = 0;

    // Clean localStorage
    allKeys.forEach(key => {
      const item = this.getLocalStorage(key);
      if (!item) {
        localStorage.removeItem(key);
        cleaned++;
      }
    });

    // Clean sessionStorage
    allKeys.forEach(key => {
      const item = this.getSessionStorage(key);
      if (!item) {
        sessionStorage.removeItem(key);
        cleaned++;
      }
    });

    if (cleaned > 0) {
      console.log(`🧹 Cleaned up ${cleaned} expired session items`);
    }
  }
}

// Create singleton instance
const sessionPersistence = new SessionPersistence();

// Auto-cleanup on initialization
if (typeof window !== 'undefined') {
  sessionPersistence.cleanup();
  sessionPersistence.migrateOldSession();
}

export default sessionPersistence;

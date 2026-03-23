/**
 * Comprehensive Cache Management Utility
 * Handles clearing all authentication-related caches to resolve login issues
 */

/**
 * Clear all authentication-related browser storage
 */
export const clearAllAuthCache = async () => {
  if (typeof window === 'undefined') {
    console.log('🧹 Cache clearing skipped - server side');
    return;
  }

  console.log('🧹 Starting comprehensive cache clearing...');

  try {
    // 1. Clear localStorage
    const localStorageKeys = [
      'sso_access_token',
      'sso_user_data',
      'redux-persist:auth',
      'redux-persist:user',
      'redux-persist:global',
      'nextauth.session-token',
      '__Secure-nextauth.session-token',
      'workday_auth',
      'workday_user_info',
      'workday_auth_method'
    ];

    localStorageKeys.forEach(key => {
      try {
        localStorage.removeItem(key);
        console.log(`✅ Removed localStorage key: ${key}`);
      } catch (error) {
        console.warn(`⚠️ Failed to remove localStorage key ${key}:`, error);
      }
    });

    // Clear any remaining localStorage items that might be auth-related
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && (
        key.includes('auth') || 
        key.includes('token') || 
        key.includes('session') ||
        key.includes('workday') ||
        key.includes('sso') ||
        key.includes('nextauth')
      )) {
        try {
          localStorage.removeItem(key);
          console.log(`✅ Removed additional localStorage key: ${key}`);
        } catch (error) {
          console.warn(`⚠️ Failed to remove additional localStorage key ${key}:`, error);
        }
      }
    }

    // 2. Clear sessionStorage
    try {
      sessionStorage.clear();
      console.log('✅ Cleared sessionStorage');
    } catch (error) {
      console.warn('⚠️ Failed to clear sessionStorage:', error);
    }

    // 3. Clear cookies (client-side)
    const cookiesToClear = [
      'next-auth.session-token',
      '__Secure-next-auth.session-token',
      'next-auth.csrf-token',
      '__Host-next-auth.csrf-token',
      'workday_access_token',
      'workday_refresh_token',
      'workday_token_expiry',
      'workday_user_info',
      'workday_auth',
      'workday_auth_method',
      'workday_session_id',
      'oauth_state'
    ];

    cookiesToClear.forEach(cookieName => {
      try {
        // Clear for current domain
        document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
        // Clear for parent domain
        document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${window.location.hostname};`;
        // Clear for subdomain
        document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.${window.location.hostname};`;
        console.log(`✅ Cleared cookie: ${cookieName}`);
      } catch (error) {
        console.warn(`⚠️ Failed to clear cookie ${cookieName}:`, error);
      }
    });

    // 4. Clear any cached API responses
    if ('caches' in window) {
      try {
        const cacheNames = await caches.keys();
        await Promise.all(
          cacheNames.map(cacheName => {
            console.log(`✅ Clearing cache: ${cacheName}`);
            return caches.delete(cacheName);
          })
        );
      } catch (error) {
        console.warn('⚠️ Failed to clear service worker caches:', error);
      }
    }

    // 5. Clear IndexedDB if it exists
    if ('indexedDB' in window) {
      try {
        // Clear any auth-related IndexedDB stores
        const dbNames = ['auth', 'session', 'workday', 'nextauth'];
        for (const dbName of dbNames) {
          try {
            const deleteReq = indexedDB.deleteDatabase(dbName);
            deleteReq.onsuccess = () => console.log(`✅ Cleared IndexedDB: ${dbName}`);
            deleteReq.onerror = () => console.warn(`⚠️ Failed to clear IndexedDB: ${dbName}`);
          } catch (error) {
            console.warn(`⚠️ Failed to clear IndexedDB ${dbName}:`, error);
          }
        }
      } catch (error) {
        console.warn('⚠️ Failed to clear IndexedDB:', error);
      }
    }

    console.log('✅ Comprehensive cache clearing completed');

  } catch (error) {
    console.error('❌ Error during cache clearing:', error);
  }
};

/**
 * Clear server-side authentication caches via API
 */
export const clearServerAuthCache = async () => {
  try {
    console.log('🧹 Clearing server-side authentication caches...');

    // Clear Workday session
    try {
      await fetch('/api/workday/session', {
        method: 'DELETE',
        credentials: 'include'
      });
      console.log('✅ Cleared Workday session');
    } catch (error) {
      console.warn('⚠️ Failed to clear Workday session:', error);
    }

    // Clear Workday tokens
    try {
      await fetch('/api/workday/tokens', {
        method: 'DELETE',
        credentials: 'include'
      });
      console.log('✅ Cleared Workday tokens');
    } catch (error) {
      console.warn('⚠️ Failed to clear Workday tokens:', error);
    }

    // Clear NextAuth session
    try {
      await fetch('/api/auth/signout', {
        method: 'POST',
        credentials: 'include'
      });
      console.log('✅ Cleared NextAuth session');
    } catch (error) {
      console.warn('⚠️ Failed to clear NextAuth session:', error);
    }

    console.log('✅ Server-side cache clearing completed');

  } catch (error) {
    console.error('❌ Error clearing server-side caches:', error);
  }
};

/**
 * Complete authentication reset - clears all caches and redirects to login
 */
export const performCompleteAuthReset = async () => {
  console.log('🔄 Performing complete authentication reset...');
  
  try {
    // Clear all client-side caches
    await clearAllAuthCache();
    
    // Clear server-side caches
    await clearServerAuthCache();
    
    // Wait a moment for all operations to complete
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Redirect to login page
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    
    console.log('✅ Complete authentication reset completed');
    
  } catch (error) {
    console.error('❌ Error during complete auth reset:', error);
    // Still redirect to login even if there was an error
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }
};

/**
 * Check if there are any stale authentication tokens
 */
export const detectStaleAuthTokens = () => {
  if (typeof window === 'undefined') return false;

  try {
    // Check localStorage for expired tokens
    const ssoToken = localStorage.getItem('sso_access_token');
    if (ssoToken) {
      try {
        // Basic JWT token expiry check
        const payload = JSON.parse(atob(ssoToken.split('.')[1]));
        if (payload.exp && payload.exp < Date.now() / 1000) {
          console.warn('⚠️ Detected expired SSO token in localStorage');
          return true;
        }
      } catch (error) {
        console.warn('⚠️ Invalid SSO token format in localStorage');
        return true;
      }
    }

    // Check for old NextAuth session tokens
    const nextAuthToken = localStorage.getItem('nextauth.session-token');
    if (nextAuthToken) {
      console.warn('⚠️ Detected NextAuth token in localStorage (should be in cookies)');
      return true;
    }

    // Check for conflicting authentication methods
    const workdayAuth = localStorage.getItem('workday_auth');
    const ssoAuth = localStorage.getItem('sso_access_token');
    if (workdayAuth && ssoAuth) {
      console.warn('⚠️ Detected conflicting authentication methods');
      return true;
    }

    return false;
  } catch (error) {
    console.error('❌ Error detecting stale tokens:', error);
    return true; // Assume stale if we can't check
  }
};

/**
 * Auto-clear stale tokens on app initialization
 */
export const autoClearStaleTokens = async () => {
  if (typeof window === 'undefined') return;

  try {
    if (detectStaleAuthTokens()) {
      console.log('🧹 Auto-clearing stale authentication tokens...');
      await clearAllAuthCache();
    }
  } catch (error) {
    console.error('❌ Error during auto-clear:', error);
  }
};

export default {
  clearAllAuthCache,
  clearServerAuthCache,
  performCompleteAuthReset,
  detectStaleAuthTokens,
  autoClearStaleTokens
};

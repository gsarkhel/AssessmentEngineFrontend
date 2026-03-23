/**
 * Comprehensive Login Cache Fix
 * Addresses inconsistent login behavior due to cache conflicts
 */

/**
 * Clear all authentication-related caches comprehensively
 */
export const clearAllAuthCaches = async () => {
  if (typeof window === 'undefined') {
    console.log('🧹 Cache clearing skipped - server side');
    return;
  }

  console.log('🧹 Starting comprehensive authentication cache clearing...');

  try {
    // 1. Clear localStorage
    const authKeys = [
      // NextAuth keys
      'nextauth.session-token',
      '__Secure-nextauth.session-token',
      'nextauth.csrf-token',
      '__Host-next-auth.csrf-token',
      
      // Workday keys
      'workday_auth',
      'workday_user_info',
      'workday_auth_method',
      'workday_session_id',
      'workday_access_token',
      'workday_refresh_token',
      'workday_token_expiry',
      
      // SSO keys
      'sso_access_token',
      'sso_user_data',
      'sso_session_id',
      
      // Redux persist keys
      'persist:auth',
      'persist:user',
      'persist:global',
      'redux-persist:auth',
      'redux-persist:user',
      'redux-persist:global',
      
      // Generic auth keys
      'auth_token',
      'access_token',
      'refresh_token',
      'user_session',
      'auth_session',
      'oauth_state',
      'auth_method'
    ];

    authKeys.forEach(key => {
      try {
        localStorage.removeItem(key);
        console.log(`✅ Removed localStorage key: ${key}`);
      } catch (error) {
        console.warn(`⚠️ Failed to remove localStorage key ${key}:`, error);
      }
    });

    // 2. Clear sessionStorage
    try {
      sessionStorage.clear();
      console.log('✅ Cleared sessionStorage');
    } catch (error) {
      console.warn('⚠️ Failed to clear sessionStorage:', error);
    }

    // 3. Clear cookies
    const cookieNames = [
      'next-auth.session-token',
      '__Secure-next-auth.session-token',
      'next-auth.csrf-token',
      '__Host-next-auth.csrf-token',
      'workday_session_id',
      'workday_auth',
      'workday_access_token',
      'workday_refresh_token',
      'workday_token_expiry',
      'workday_user_info',
      'workday_auth_method',
      'sso_session_id',
      'auth_token',
      'access_token',
      'refresh_token'
    ];

    cookieNames.forEach(cookieName => {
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

    // 4. Clear IndexedDB (if available)
    if ('indexedDB' in window) {
      try {
        const databases = await indexedDB.databases();
        for (const db of databases) {
          if (db.name && (db.name.includes('auth') || db.name.includes('session') || db.name.includes('workday'))) {
            indexedDB.deleteDatabase(db.name);
            console.log(`✅ Deleted IndexedDB: ${db.name}`);
          }
        }
      } catch (error) {
        console.warn('⚠️ Failed to clear IndexedDB:', error);
      }
    }

    // 5. Clear service worker caches
    if ('caches' in window) {
      try {
        const cacheNames = await caches.keys();
        for (const cacheName of cacheNames) {
          if (cacheName.includes('auth') || cacheName.includes('session') || cacheName.includes('workday')) {
            await caches.delete(cacheName);
            console.log(`✅ Deleted cache: ${cacheName}`);
          }
        }
      } catch (error) {
        console.warn('⚠️ Failed to clear service worker caches:', error);
      }
    }

    console.log('✅ Comprehensive cache clearing completed');
  } catch (error) {
    console.error('❌ Error during comprehensive cache clearing:', error);
  }
};

/**
 * Clear server-side authentication caches
 * @param {boolean} skipSignout - If true, skip NextAuth signout (useful during login to prevent interference)
 */
export const clearServerAuthCaches = async (skipSignout = false) => {
  try {
    console.log('🧹 Clearing server-side authentication caches...');
    
    // Only clear NextAuth session if not during login (prevents signout from interfering with login flow)
    if (!skipSignout) {
      try {
        // Use non-blocking fetch with timeout to prevent hanging
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000); // 2 second timeout
        
        await fetch('/api/auth/signout', {
          method: 'POST',
          credentials: 'include',
          signal: controller.signal
        });
        
        clearTimeout(timeoutId);
      } catch (signoutError) {
        // Ignore signout errors - they're not critical during cache clearing
        if (signoutError.name !== 'AbortError') {
          console.warn('⚠️ Signout call failed (non-critical):', signoutError.message);
        }
      }
    } else {
      console.log('⏭️ Skipping NextAuth signout to prevent login interference');
    }

    // Clear Workday session (non-blocking)
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      
      await fetch('/api/workday/session', {
        method: 'DELETE',
        credentials: 'include',
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
    } catch (error) {
      console.warn('⚠️ Failed to clear Workday session (non-critical):', error.message);
    }

    // Clear SSO session (non-blocking)
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      
      await fetch('/api/sso-session', {
        method: 'DELETE',
        credentials: 'include',
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
    } catch (error) {
      console.warn('⚠️ Failed to clear SSO session (non-critical):', error.message);
    }

    console.log('✅ Server-side cache clearing completed');
  } catch (error) {
    console.warn('⚠️ Error clearing server-side caches:', error);
  }
};

/**
 * Perform complete authentication reset
 * @param {boolean} skipSignout - If true, skip NextAuth signout (useful during login to prevent interference)
 */
export const performCompleteAuthReset = async (skipSignout = false) => {
  console.log('🔄 Performing complete authentication reset...');
  
  try {
    // Clear all client-side caches
    await clearAllAuthCaches();
    
    // Clear server-side caches (skip signout if during login)
    await clearServerAuthCaches(skipSignout);
    
    // Wait a moment for caches to clear (reduced delay during login)
    const delay = skipSignout ? 200 : 500;
    await new Promise(resolve => setTimeout(resolve, delay));
    
    console.log('✅ Complete authentication reset completed');
    return true;
  } catch (error) {
    console.error('❌ Error during complete authentication reset:', error);
    return false;
  }
};

/**
 * Detect and clear stale authentication tokens
 */
export const detectAndClearStaleTokens = () => {
  if (typeof window === 'undefined') {
    return;
  }

  console.log('🔍 Detecting stale authentication tokens...');

  const tokenKeys = [
    'sso_access_token',
    'workday_access_token',
    'access_token',
    'auth_token'
  ];

  let staleCount = 0;

  tokenKeys.forEach(key => {
    try {
      const value = localStorage.getItem(key);
      if (value) {
        // Check if it's a JWT token
        if (value.includes('.')) {
          try {
            const payload = JSON.parse(atob(value.split('.')[1]));
            if (payload.exp && payload.exp < Date.now() / 1000) {
              localStorage.removeItem(key);
              console.log(`✅ Removed expired token: ${key}`);
              staleCount++;
            }
          } catch (error) {
            // Invalid token format, remove it
            localStorage.removeItem(key);
            console.log(`✅ Removed invalid token: ${key}`);
            staleCount++;
          }
        }
      }
    } catch (error) {
      console.warn(`⚠️ Error processing token ${key}:`, error);
    }
  });

  if (staleCount > 0) {
    console.log(`✅ Removed ${staleCount} stale tokens`);
  } else {
    console.log('✅ No stale tokens found');
  }
};

/**
 * Auto-clear stale tokens on app initialization
 */
export const autoClearStaleTokens = () => {
  if (typeof window === 'undefined') {
    return;
  }

  // Run on page load
  detectAndClearStaleTokens();

  // Run periodically every 5 minutes
  setInterval(detectAndClearStaleTokens, 5 * 60 * 1000);
};

/**
 * Enhanced login with cache clearing
 */
export const enhancedLogin = async (loginFunction, ...args) => {
  console.log('🚀 Starting enhanced login with cache clearing...');
  
  try {
    // Clear all caches before login
    await performCompleteAuthReset();
    
    // Wait for cache clearing to complete
    await new Promise(resolve => setTimeout(resolve, 300));
    
    // Perform login
    const result = await loginFunction(...args);
    
    console.log('✅ Enhanced login completed');
    return result;
  } catch (error) {
    console.error('❌ Enhanced login failed:', error);
    throw error;
  }
};

/**
 * Fix for login button not working
 */
export const fixLoginButton = () => {
  if (typeof window === 'undefined') {
    return;
  }

  // Only fix buttons that are not part of forms (standalone buttons)
  const standaloneButtons = document.querySelectorAll('button[onclick*="login"], button[onclick*="signin"]');
  
  standaloneButtons.forEach(button => {
    // Only fix if it's not a submit button (form buttons should be handled by React)
    if (button.type !== 'submit') {
      // Clone the button to remove all event listeners
      const newButton = button.cloneNode(true);
      button.parentNode.replaceChild(newButton, button);
    }
  });

  console.log('✅ Standalone login button event listeners reset');
};

export default {
  clearAllAuthCaches,
  clearServerAuthCaches,
  performCompleteAuthReset,
  detectAndClearStaleTokens,
  autoClearStaleTokens,
  enhancedLogin,
  fixLoginButton
};

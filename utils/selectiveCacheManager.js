/**
 * Selective Cache Management Utility
 * Provides targeted cache clearing for specific authentication conflicts
 * instead of clearing all caches which can cause login issues
 */

/**
 * Clear only NextAuth-related caches (for Workday login)
 */
export const clearNextAuthCaches = async () => {
  if (typeof window === 'undefined') {
    console.log('🧹 NextAuth cache clearing skipped - server side');
    return;
  }

  console.log('🧹 Clearing NextAuth-related caches...');

  try {
    // Clear NextAuth localStorage keys
    const nextAuthKeys = [
      'nextauth.session-token',
      '__Secure-nextauth.session-token',
      'redux-persist:auth',
      'redux-persist:user',
      'redux-persist:global'
    ];

    nextAuthKeys.forEach(key => {
      try {
        localStorage.removeItem(key);
        console.log(`✅ Removed NextAuth localStorage key: ${key}`);
      } catch (error) {
        console.warn(`⚠️ Failed to remove NextAuth localStorage key ${key}:`, error);
      }
    });

    // Clear NextAuth cookies (client-side)
    const nextAuthCookies = [
      'next-auth.session-token',
      '__Secure-next-auth.session-token',
      'next-auth.csrf-token',
      '__Host-next-auth.csrf-token'
    ];

    nextAuthCookies.forEach(cookieName => {
      try {
        document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
        document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${window.location.hostname};`;
        console.log(`✅ Cleared NextAuth cookie: ${cookieName}`);
      } catch (error) {
        console.warn(`⚠️ Failed to clear NextAuth cookie ${cookieName}:`, error);
      }
    });

    console.log('✅ NextAuth cache clearing completed');
  } catch (error) {
    console.error('❌ Error during NextAuth cache clearing:', error);
  }
};

/**
 * Clear only Workday-related caches (for NextAuth login)
 */
export const clearWorkdayCaches = async () => {
  if (typeof window === 'undefined') {
    console.log('🧹 Workday cache clearing skipped - server side');
    return;
  }

  console.log('🧹 Clearing Workday-related caches...');

  try {
    // Clear Workday localStorage keys
    const workdayKeys = [
      'workday_auth',
      'workday_user_info',
      'workday_auth_method',
      'sso_access_token',
      'sso_user_data'
    ];

    workdayKeys.forEach(key => {
      try {
        localStorage.removeItem(key);
        console.log(`✅ Removed Workday localStorage key: ${key}`);
      } catch (error) {
        console.warn(`⚠️ Failed to remove Workday localStorage key ${key}:`, error);
      }
    });

    // Clear Workday cookies (client-side)
    const workdayCookies = [
      'workday_access_token',
      'workday_refresh_token',
      'workday_token_expiry',
      'workday_user_info',
      'workday_auth',
      'workday_auth_method',
      'workday_session_id',
      'oauth_state'
    ];

    workdayCookies.forEach(cookieName => {
      try {
        document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
        document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${window.location.hostname};`;
        console.log(`✅ Cleared Workday cookie: ${cookieName}`);
      } catch (error) {
        console.warn(`⚠️ Failed to clear Workday cookie ${cookieName}:`, error);
      }
    });

    // Clear server-side Workday session
    try {
      await fetch('/api/workday/session', {
        method: 'DELETE',
        credentials: 'include'
      });
      console.log('✅ Cleared Workday server session');
    } catch (error) {
      console.warn('⚠️ Failed to clear Workday server session:', error);
    }

    console.log('✅ Workday cache clearing completed');
  } catch (error) {
    console.error('❌ Error during Workday cache clearing:', error);
  }
};

/**
 * Clear only stale authentication tokens
 */
export const clearStaleTokens = async () => {
  if (typeof window === 'undefined') {
    console.log('🧹 Stale token clearing skipped - server side');
    return;
  }

  console.log('🧹 Clearing stale authentication tokens...');

  try {
    const staleKeys = [
      'sso_access_token',
      'sso_user_data',
      'workday_auth',
      'workday_user_info'
    ];

    staleKeys.forEach(key => {
      try {
        const value = localStorage.getItem(key);
        if (value) {
          // Basic check for expired tokens
          if (key.includes('token') && value.includes('.')) {
            try {
              const payload = JSON.parse(atob(value.split('.')[1]));
              if (payload.exp && payload.exp < Date.now() / 1000) {
                localStorage.removeItem(key);
                console.log(`✅ Removed expired token: ${key}`);
                return;
              }
            } catch (error) {
              // Invalid token format, remove it
              localStorage.removeItem(key);
              console.log(`✅ Removed invalid token: ${key}`);
              return;
            }
          }
          // For non-token keys, just remove if they exist
          localStorage.removeItem(key);
          console.log(`✅ Removed stale key: ${key}`);
        }
      } catch (error) {
        console.warn(`⚠️ Failed to process stale key ${key}:`, error);
      }
    });

    console.log('✅ Stale token clearing completed');
  } catch (error) {
    console.error('❌ Error during stale token clearing:', error);
  }
};

/**
 * Clear sessionStorage (safe to clear as it's temporary)
 */
export const clearSessionStorage = () => {
  if (typeof window === 'undefined') {
    console.log('🧹 SessionStorage clearing skipped - server side');
    return;
  }

  try {
    sessionStorage.clear();
    console.log('✅ Cleared sessionStorage');
  } catch (error) {
    console.warn('⚠️ Failed to clear sessionStorage:', error);
  }
};

export default {
  clearNextAuthCaches,
  clearWorkdayCaches,
  clearStaleTokens,
  clearSessionStorage
};

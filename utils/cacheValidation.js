/**
 * Cache Validation Utility
 * Validates and fixes cache inconsistencies that cause login issues
 */

/**
 * Validate authentication cache consistency
 */
export const validateAuthCache = () => {
  if (typeof window === 'undefined') {
    return { valid: true, issues: [] };
  }

  const issues = [];
  const warnings = [];

  try {
    // Check localStorage consistency
    const nextAuthToken = localStorage.getItem('nextauth.session-token');
    const workdayAuth = localStorage.getItem('workday_auth');
    const ssoToken = localStorage.getItem('sso_access_token');

    // Check for conflicting authentication states
    if (nextAuthToken && workdayAuth) {
      issues.push('Conflicting authentication states: Both NextAuth and Workday tokens present');
    }

    if (nextAuthToken && ssoToken) {
      issues.push('Conflicting authentication states: Both NextAuth and SSO tokens present');
    }

    if (workdayAuth && ssoToken) {
      issues.push('Conflicting authentication states: Both Workday and SSO tokens present');
    }

    // Check for expired tokens
    const tokenKeys = ['sso_access_token', 'workday_access_token', 'access_token'];
    tokenKeys.forEach(key => {
      const value = localStorage.getItem(key);
      if (value && value.includes('.')) {
        try {
          const payload = JSON.parse(atob(value.split('.')[1]));
          if (payload.exp && payload.exp < Date.now() / 1000) {
            issues.push(`Expired token found: ${key}`);
          }
        } catch (error) {
          issues.push(`Invalid token format: ${key}`);
        }
      }
    });

    // Check for stale Redux persist data
    const persistKeys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('persist:')) {
        persistKeys.push(key);
      }
    }

    if (persistKeys.length > 0) {
      // Check if persist data is stale (older than 1 hour)
      persistKeys.forEach(key => {
        try {
          const value = localStorage.getItem(key);
          const data = JSON.parse(value);
          if (data._persist && data._persist.timestamp) {
            const age = Date.now() - data._persist.timestamp;
            if (age > 60 * 60 * 1000) { // 1 hour
              warnings.push(`Stale Redux persist data: ${key}`);
            }
          }
        } catch (error) {
          issues.push(`Corrupted Redux persist data: ${key}`);
        }
      });
    }

    // Check for orphaned cookies
    const expectedCookies = [
      'next-auth.session-token',
      'workday_session_id',
      'sso_session_id'
    ];

    expectedCookies.forEach(cookieName => {
      const cookieValue = document.cookie
        .split(';')
        .find(cookie => cookie.trim().startsWith(`${cookieName}=`));
      
      if (cookieValue) {
        const value = cookieValue.split('=')[1];
        if (!value || value === 'undefined' || value === 'null') {
          issues.push(`Orphaned cookie: ${cookieName}`);
        }
      }
    });

    return {
      valid: issues.length === 0,
      issues,
      warnings
    };
  } catch (error) {
    return {
      valid: false,
      issues: [`Cache validation error: ${error.message}`],
      warnings: []
    };
  }
};

/**
 * Fix cache inconsistencies
 */
export const fixCacheInconsistencies = async () => {
  if (typeof window === 'undefined') {
    return { success: false, message: 'Server-side execution not supported' };
  }

  console.log('🔧 Fixing cache inconsistencies...');

  try {
    const validation = validateAuthCache();
    
    if (validation.valid) {
      console.log('✅ No cache inconsistencies found');
      return { success: true, message: 'No issues found' };
    }

    console.log('🔧 Found cache issues:', validation.issues);
    console.log('⚠️ Warnings:', validation.warnings);

    // Fix conflicting authentication states
    const nextAuthToken = localStorage.getItem('nextauth.session-token');
    const workdayAuth = localStorage.getItem('workday_auth');
    const ssoToken = localStorage.getItem('sso_access_token');

    // If multiple auth methods are present, clear all and let user re-login
    if ((nextAuthToken && workdayAuth) || (nextAuthToken && ssoToken) || (workdayAuth && ssoToken)) {
      console.log('🔧 Clearing conflicting authentication states...');
      
      // Clear all authentication data
      const authKeys = [
        'nextauth.session-token',
        '__Secure-nextauth.session-token',
        'workday_auth',
        'workday_user_info',
        'workday_auth_method',
        'sso_access_token',
        'sso_user_data',
        'sso_session_id'
      ];

      authKeys.forEach(key => {
        localStorage.removeItem(key);
      });

      // Clear cookies
      const cookieNames = [
        'next-auth.session-token',
        '__Secure-next-auth.session-token',
        'workday_session_id',
        'sso_session_id'
      ];

      cookieNames.forEach(cookieName => {
        document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
      });

      console.log('✅ Conflicting authentication states cleared');
    }

    // Fix expired tokens
    const tokenKeys = ['sso_access_token', 'workday_access_token', 'access_token'];
    tokenKeys.forEach(key => {
      const value = localStorage.getItem(key);
      if (value && value.includes('.')) {
        try {
          const payload = JSON.parse(atob(value.split('.')[1]));
          if (payload.exp && payload.exp < Date.now() / 1000) {
            localStorage.removeItem(key);
            console.log(`✅ Removed expired token: ${key}`);
          }
        } catch (error) {
          localStorage.removeItem(key);
          console.log(`✅ Removed invalid token: ${key}`);
        }
      }
    });

    // Fix corrupted Redux persist data
    const persistKeys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('persist:')) {
        persistKeys.push(key);
      }
    }

    persistKeys.forEach(key => {
      try {
        const value = localStorage.getItem(key);
        JSON.parse(value); // Test if valid JSON
      } catch (error) {
        localStorage.removeItem(key);
        console.log(`✅ Removed corrupted persist data: ${key}`);
      }
    });

    // Clear orphaned cookies
    const expectedCookies = [
      'next-auth.session-token',
      'workday_session_id',
      'sso_session_id'
    ];

    expectedCookies.forEach(cookieName => {
      const cookieValue = document.cookie
        .split(';')
        .find(cookie => cookie.trim().startsWith(`${cookieName}=`));
      
      if (cookieValue) {
        const value = cookieValue.split('=')[1];
        if (!value || value === 'undefined' || value === 'null') {
          document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
          console.log(`✅ Cleared orphaned cookie: ${cookieName}`);
        }
      }
    });

    console.log('✅ Cache inconsistencies fixed');
    return { success: true, message: 'Cache inconsistencies fixed' };
  } catch (error) {
    console.error('❌ Error fixing cache inconsistencies:', error);
    return { success: false, message: error.message };
  }
};

/**
 * Auto-fix cache issues on app initialization
 */
export const autoFixCacheIssues = () => {
  if (typeof window === 'undefined') {
    return;
  }

  // Run on page load
  setTimeout(() => {
    fixCacheInconsistencies();
  }, 1000);

  // Run periodically every 10 minutes
  setInterval(() => {
    fixCacheInconsistencies();
  }, 10 * 60 * 1000);
};

export default {
  validateAuthCache,
  fixCacheInconsistencies,
  autoFixCacheIssues
};

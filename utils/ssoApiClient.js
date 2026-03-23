/**
 * SSO API Client Utility
 * Provides functions to access SSO token and user data for API calls
 */

/**
 * Get the current SSO access token from localStorage
 * @returns {string|null} The SSO access token or null if not available
 */
export const getSsoToken = () => {
  if (typeof window === 'undefined') {
    return null; // Server-side rendering
  }
  
  try {
    return localStorage.getItem('sso_access_token');
  } catch (error) {
    console.warn('Failed to get SSO token from localStorage:', error);
    return null;
  }
};

/**
 * Get the current SSO user data from localStorage
 * @returns {Object|null} The SSO user data or null if not available
 */
export const getSsoUserData = () => {
  if (typeof window === 'undefined') {
    return null; // Server-side rendering
  }
  
  try {
    const userData = localStorage.getItem('sso_user_data');
    return userData ? JSON.parse(userData) : null;
  } catch (error) {
    console.warn('Failed to get SSO user data from localStorage:', error);
    return null;
  }
};

/**
 * Check if SSO token is available
 * @returns {boolean} True if SSO token is available
 */
export const hasSsoToken = () => {
  return !!getSsoToken();
};

/**
 * Get headers for API calls with SSO token
 * @param {Object} additionalHeaders - Additional headers to include
 * @returns {Object} Headers object with SSO token
 */
export const getSsoHeaders = (additionalHeaders = {}) => {
  const token = getSsoToken();
  
  if (!token) {
    console.warn('No SSO token available for API call');
    return additionalHeaders;
  }
  
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    ...additionalHeaders
  };
};

/**
 * Make an API call with SSO token
 * @param {string} url - The API endpoint URL
 * @param {Object} options - Fetch options
 * @returns {Promise<Response>} The fetch response
 */
export const ssoApiCall = async (url, options = {}) => {
  const headers = getSsoHeaders(options.headers);
  
  const response = await fetch(url, {
    ...options,
    headers
  });
  
  return response;
};

/**
 * Clear SSO data from localStorage
 */
export const clearSsoData = () => {
  if (typeof window === 'undefined') {
    return; // Server-side rendering
  }
  
  try {
    localStorage.removeItem('sso_access_token');
    localStorage.removeItem('sso_user_data');
    console.log('🧹 SSO data cleared from localStorage');
  } catch (error) {
    console.warn('Failed to clear SSO data from localStorage:', error);
  }
};

/**
 * Store SSO data in localStorage
 * @param {string} token - The SSO access token
 * @param {Object} userData - The SSO user data
 */
export const storeSsoData = (token, userData) => {
  if (typeof window === 'undefined') {
    return; // Server-side rendering
  }
  
  try {
    if (token) {
      localStorage.setItem('sso_access_token', token);
    }
    if (userData) {
      localStorage.setItem('sso_user_data', JSON.stringify(userData));
    }
    console.log('💾 SSO data stored in localStorage');
  } catch (error) {
    console.warn('Failed to store SSO data in localStorage:', error);
  }
};

/**
 * Create a session-like object for API calls that includes SSO token
 * This can be used with existing API modules that expect session.accessToken
 * @returns {Object|null} Session object with accessToken or null if no SSO token
 */
export const createSsoSession = () => {
  const token = getSsoToken();
  const userData = getSsoUserData();
  
  if (!token) {
    return null;
  }
  
  return {
    accessToken: token,
    user: userData,
    sso: true, // Flag to indicate this is an SSO session
    // Add other properties that might be expected by existing API modules
    refreshToken: null, // SSO tokens typically don't have refresh tokens
    expires: null // SSO tokens typically don't have expiration info in localStorage
  };
};

/**
 * Enhanced API call function that automatically uses SSO token if available
 * Falls back to regular fetch if no SSO token
 * @param {string} url - The API endpoint URL
 * @param {Object} options - Fetch options
 * @returns {Promise<Response>} The fetch response
 */
export const apiCallWithSso = async (url, options = {}) => {
  const ssoSession = createSsoSession();
  
  if (ssoSession) {
    console.log('🔑 Using SSO token for API call:', url);
    return ssoApiCall(url, options);
  } else {
    console.log('⚠️ No SSO token available, making regular API call:', url);
    return fetch(url, options);
  }
};

/**
 * Update the Workday session with SSO token
 * This makes the SSO token available as session.accessToken for existing API modules
 * @param {string} ssoToken - The SSO access token
 * @param {Object} ssoUserData - The SSO user data
 * @returns {Promise<boolean>} True if successful, false otherwise
 */
export const updateSessionWithSsoToken = async (ssoToken, ssoUserData, ssoTokenData = null) => {
  if (!ssoToken) {
    console.warn('⚠️ No SSO token provided for session update');
    return false;
  }

  try {
    console.log('🔄 Updating Workday session with SSO token...');
    
    // Extract expiration information from SSO token data if provided
    let expiresIn = null;
    let expiresAt = null;
    
    if (ssoTokenData) {
      expiresIn = ssoTokenData.expires_in || ssoTokenData.expiresIn;
      expiresAt = ssoTokenData.expires_at || ssoTokenData.expiresAt;
      
      // If expires_at is a timestamp in milliseconds, keep it
      // If it's a date string or ISO string, convert to timestamp
      if (expiresAt) {
        if (typeof expiresAt === 'string') {
          const parsed = new Date(expiresAt).getTime();
          expiresAt = isNaN(parsed) ? null : parsed;
        } else if (typeof expiresAt === 'number' && expiresAt < Date.now() + (365 * 24 * 60 * 60 * 1000)) {
          // If it's a reasonable timestamp (within a year), assume it's in milliseconds
          expiresAt = expiresAt;
        }
      }
    }
    
    // Prepare update body with expiration if available
    const updateBody = {
      accessToken: ssoToken,
      userInfo: ssoUserData,
      ssoToken: true, // Flag to indicate this is an SSO token
      tokenType: 'sso'
    };
    
    if (expiresIn) {
      updateBody.expiresIn = expiresIn;
    }
    if (expiresAt) {
      updateBody.expiresAt = expiresAt;
    }
    
    console.log('🔄 Updating session with expiration:', {
      hasExpiresIn: !!expiresIn,
      hasExpiresAt: !!expiresAt,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null
    });
    
    // Call the session update API endpoint
    const response = await fetch('/api/workday/session', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(updateBody),
    });

    if (response.ok) {
      const result = await response.json();
      console.log('✅ Session updated with SSO token successfully:', result);
      return true;
    } else {
      console.error('❌ Failed to update session with SSO token:', response.status);
      return false;
    }
  } catch (error) {
    console.error('❌ Error updating session with SSO token:', error);
    return false;
  }
};

/**
 * Get the current session access token (SSO token if available, otherwise Workday token)
 * @returns {string|null} The current access token
 */
export const getCurrentSessionToken = () => {
  // First try to get SSO token
  const ssoToken = getSsoToken();
  if (ssoToken) {
    return ssoToken;
  }
  
  // Fallback to checking if there's a session with access token
  // This would need to be implemented based on your session management
  return null;
};

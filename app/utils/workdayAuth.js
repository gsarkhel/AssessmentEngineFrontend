// Workday authentication utilities
export const workdayAuth = {
  // Check if user is authenticated with Workday
  isAuthenticated() {
    if (typeof window === 'undefined') return false;
    
    const cookies = document.cookie.split(';');
    const authCookie = cookies.find(cookie => cookie.trim().startsWith('workday_auth='));
    return authCookie && authCookie.split('=')[1] === 'true';
  },

  // Get user information
  getUserInfo() {
    if (typeof window === 'undefined') return null;
    
    const cookies = document.cookie.split(';');
    const userInfoCookie = cookies.find(cookie => cookie.trim().startsWith('workday_user_info='));
    
    if (userInfoCookie) {
      try {
        const userInfo = decodeURIComponent(userInfoCookie.split('=')[1]);
        return JSON.parse(userInfo);
      } catch (error) {
        console.error('Error parsing user info:', error);
        return null;
      }
    }
    return null;
  },

  // Get authentication method
  getAuthMethod() {
    if (typeof window === 'undefined') return null;
    
    const cookies = document.cookie.split(';');
    const authMethodCookie = cookies.find(cookie => cookie.trim().startsWith('workday_auth_method='));
    return authMethodCookie ? authMethodCookie.split('=')[1] : 'oauth';
  },

  // Clear all Workday authentication data
  logout() {
    if (typeof window === 'undefined') return;
    
    const cookies = [
      'workday_access_token',
      'workday_refresh_token', 
      'workday_auth',
      'workday_user_info',
      'workday_token_expiry',
      'workday_auth_method',
      'oauth_state'
    ];
    
    cookies.forEach(cookieName => {
      document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
    });
  }
};

// Get Workday authentication data from URL parameters (for OAuth callback)
export const getWorkdayAuthData = () => {
  if (typeof window === 'undefined') return null;
  
  const urlParams = new URLSearchParams(window.location.search);
  const accessToken = urlParams.get('access_token');
  const refreshToken = urlParams.get('refresh_token');
  const userInfo = urlParams.get('user_info');
  
  if (accessToken && refreshToken) {
    return {
      accessToken,
      refreshToken,
      userInfo: userInfo ? JSON.parse(decodeURIComponent(userInfo)) : null
    };
  }
  
  return null;
};

// Store Workday tokens in cookies
export const storeWorkdayTokens = (accessToken, refreshToken, userInfo) => {
  if (typeof window === 'undefined') return;
  
  // Store tokens in cookies
  document.cookie = `workday_access_token=${accessToken}; path=/; max-age=3600; secure; samesite=lax`;
  document.cookie = `workday_refresh_token=${refreshToken}; path=/; max-age=2592000; secure; samesite=lax`;
  document.cookie = `workday_auth=true; path=/; max-age=3600; secure; samesite=lax`;
  
  if (userInfo) {
    document.cookie = `workday_user_info=${encodeURIComponent(JSON.stringify(userInfo))}; path=/; max-age=3600; secure; samesite=lax`;
  }
  
  // Clear URL parameters
  const newUrl = new URL(window.location);
  newUrl.searchParams.delete('access_token');
  newUrl.searchParams.delete('refresh_token');
  newUrl.searchParams.delete('user_info');
  window.history.replaceState({}, '', newUrl);
};

// Clear all Workday tokens (for logout functionality)
export const clearWorkdayTokens = async () => {
  if (typeof window === 'undefined') return;
  
  try {
    // Clear tokens via API endpoint (which clears HTTP-only cookies)
    await fetch('/api/workday/tokens', {
      method: 'DELETE',
      credentials: 'include', // Include cookies
    });
    
    console.log('✅ Workday tokens cleared successfully');
  } catch (error) {
    console.error('❌ Error clearing Workday tokens:', error);
    // Fallback to client-side cookie clearing
    const cookies = [
      'workday_access_token',
      'workday_refresh_token', 
      'workday_auth',
      'workday_user_info',
      'workday_token_expiry',
      'workday_auth_method',
      'oauth_state'
    ];
    
    cookies.forEach(cookieName => {
      document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
    });
  }
};

export default workdayAuth; 
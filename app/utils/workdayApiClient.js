// Workday API Client with automated token management using HTTP-only cookies and proxy endpoint

class WorkdayApiClient {
  constructor() {
    this.accessToken = null;
    this.refreshToken = null;
    this.tokenExpiry = null;
    this.isRefreshing = false;
    this.refreshPromise = null;
  }

  // Step 1: Obtain Access Token Using Refresh Token
  async obtainAccessToken(refreshToken = null) {
    try {
      // Use provided refresh token or get from storage
      const tokenToUse = refreshToken || this.refreshToken || await this.getStoredRefreshToken();
      
      if (!tokenToUse) {
        throw new Error('No refresh token available');
      }

      console.log('🔄 Obtaining access token using refresh token...');

      const response = await fetch('/api/workday/tokens', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          refresh_token: tokenToUse,
        }),
        credentials: 'include',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to obtain access token');
      }

      // Store tokens and calculate expiry
      this.accessToken = data.access_token;
      this.refreshToken = data.refresh_token || tokenToUse;
      this.tokenExpiry = Date.now() + (data.expires_in * 1000);

      console.log('✅ Access token obtained successfully');
      return this.accessToken;

    } catch (error) {
      console.error('❌ Error obtaining access token:', error);
      await this.clearTokens();
      throw error;
    }
  }

  // Step 2: Use Proxy Endpoint to Call Workday API Securely
  async callSecureApi(endpoint, options = {}) {
    try {
      // Ensure we have a valid access token
      const token = await this.getValidAccessToken();
      
      console.log(`🌐 Calling Workday API via proxy: ${endpoint}`);

      const method = options.method || 'GET';
      const url = `/api/workday/proxy?endpoint=${encodeURIComponent(endpoint)}`;

      const requestOptions = {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        credentials: 'include', // Include cookies
      };

      // Add body for POST requests
      if (method === 'POST' && options.body) {
        requestOptions.body = JSON.stringify(options.body);
      }

      const response = await fetch(url, requestOptions);
      const data = await response.json();

      if (!response.ok) {
        // If token is expired, try to refresh and retry once
        if (response.status === 401 && !options._retried) {
          console.log('🔄 Token expired, refreshing and retrying...');
          await this.refreshAccessToken();
          return this.callSecureApi(endpoint, { ...options, _retried: true });
        }
        
        throw new Error(`API call failed: ${response.status} - ${data.message || 'Unknown error'}`);
      }

      console.log('✅ API call successful');
      return data;

    } catch (error) {
      console.error('❌ Error calling Workday API:', error);
      throw error;
    }
  }

  // Step 3: Automate Access Token Refresh in Code
  async getValidAccessToken() {
    // Check if we have a stored token
    if (!this.accessToken) {
      const stored = await this.getStoredTokens();
      if (stored) {
        this.accessToken = stored.accessToken;
        this.refreshToken = stored.refreshToken;
        this.tokenExpiry = stored.expiry;
      }
    }

    // Check if token is expired or will expire soon (within 5 minutes)
    const isExpired = !this.tokenExpiry || Date.now() > (this.tokenExpiry - 300000);

    if (!this.accessToken || isExpired) {
      // Prevent multiple simultaneous refresh attempts
      if (this.isRefreshing) {
        return this.refreshPromise;
      }

      this.isRefreshing = true;
      this.refreshPromise = this.refreshAccessToken();
      
      try {
        await this.refreshPromise;
      } finally {
        this.isRefreshing = false;
        this.refreshPromise = null;
      }
    }

    return this.accessToken;
  }

  async refreshAccessToken() {
    try {
      console.log('🔄 Refreshing access token...');
      await this.obtainAccessToken();
      console.log('✅ Access token refreshed successfully');
    } catch (error) {
      console.error('❌ Failed to refresh access token:', error);
      await this.clearTokens();
      throw error;
    }
  }

  // Helper methods for token storage - Using HTTP-only cookies via API
  async getStoredTokens() {
    console.log('getStoredTokens')
    try {
      const response = await fetch('/api/workday/tokens', {
        method: 'GET',
        credentials: 'include',
      });
      
      console.log('Token response status:', response.status)
      if (!response.ok) {
        if (response.status === 404) {
          // No tokens case
          return null;
        }
        throw new Error(`API error: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Token data received:', { 
        hasAccessToken: !!data.accessToken, 
        hasRefreshToken: !!data.refreshToken,
        authenticated: data.authenticated 
      });
      
      if (data.authenticated && data.accessToken) {
        return {
          accessToken: data.accessToken,
          refreshToken: data.refreshToken || null, // Handle missing refresh token
          expiry: data.expiry ? parseInt(data.expiry) : null, // Ensure expiry is a number
        };
      }

      return null;
    } catch (error) {
      console.error('Error retrieving stored tokens:', error);
      return null;
    }
  }

  async getStoredRefreshToken() {
    try {
      const stored = await this.getStoredTokens();
      return stored?.refreshToken || null;
    } catch (error) {
      console.error('Error retrieving refresh token:', error);
      return null;
    }
  }

  async clearTokens() {
    try {
      await fetch(`${window.location.origin}/api/workday/tokens`, {
        method: 'DELETE',
        credentials: 'include', // Include cookies
      });
      
      this.accessToken = null;
      this.refreshToken = null;
      this.tokenExpiry = null;
    } catch (error) {
      console.error('Error clearing tokens:', error);
    }
  }

  // Convenience methods for common API calls
  async getCurrentUser() {
    // Check if we have test tokens (don't make real API calls with test tokens)
    const stored = await this.getStoredTokens();
    if (stored && stored.accessToken && stored.accessToken.startsWith('test_')) {
      console.log('🧪 Test token detected, returning mock user data');
      return {
        name: 'Test Workday User',
        email: 'test@workday.com',
        sub: 'test_workday_user',
        authMethod: 'workday_test'
      };
    }
    
    try {
      return await this.callSecureApi('/workers/me');
    } catch (error) {
      console.warn('⚠️ Workday API call failed, using fallback user data:', error.message);
      
      // Return fallback user data when Workday API fails
      return {
        name: 'Workday User',
        email: 'workday@user.com',
        sub: 'workday_user',
        authMethod: 'workday_sso',
        fallback: true
      };
    }
  }

  // Call external SSO login API to notify server and retrieve user data
  async notifySSOLogin(accessToken, office, office_location) {
    try {
      console.log('🔄 Notifying external server of SSO login...');
      
      // Use local proxy endpoint to avoid CORS issues
      const response = await fetch('/api/sso-login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          token: accessToken,
          // office: office,
          office_location: office_location
        }),
        credentials: 'include',
      });

      if (response.ok) {
        const ssoData = await response.json();
        console.log('✅ External SSO login notification successful:', ssoData);
        return ssoData;
      } else {
        console.warn('⚠️ External SSO login notification failed:', {
          status: response.status,
          statusText: response.statusText
        });
        return null;
      }
    } catch (error) {
      console.error('❌ Error notifying external SSO login:', error);
      return null;
    }
  }

  // Update NextAuth session with Workday data
  async updateNextAuthSession(userInfo, accessToken, refreshToken, expiresIn) {
    try {
      console.log('🔄 Updating NextAuth session with Workday data...');
      
      const response = await fetch('/api/auth/update-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          userInfo,
          accessToken,
          refreshToken,
          expiresIn
        }),
        credentials: 'include',
      });

      if (response.ok) {
        const result = await response.json();
        console.log('✅ NextAuth session updated successfully:', result);
        return result;
      } else {
        console.warn('⚠️ Failed to update NextAuth session:', {
          status: response.status,
          statusText: response.statusText
        });
        return null;
      }
    } catch (error) {
      console.error('❌ Error updating NextAuth session:', error);
      return null;
    }
  }

  async getUserProfile(userId) {
    return this.callSecureApi(`/workers/${userId}`);
  }

  async getUsers(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return this.callSecureApi(`/workers${queryString ? `?${queryString}` : ''}`);
  }

  async getOrganizations() {
    return this.callSecureApi('/organizations');
  }

  async getPositions() {
    return this.callSecureApi('/positions');
  }

  // Check if user is authenticated
  async isAuthenticated() {
    try {
      const stored = await this.getStoredTokens();
      
      // Basic check: must have stored data and access token
      if (!stored || !stored.accessToken) {
        console.log('🔍 isAuthenticated: No stored data or access token', {
          hasStored: !!stored,
          hasAccessToken: !!(stored && stored.accessToken)
        });
        return false;
      }
      
      // Check expiry if it exists
      const currentTime = Date.now();
      const isExpired = stored.expiry ? currentTime >= stored.expiry : false;
      
      console.log('🔍 isAuthenticated check:', {
        hasStored: !!stored,
        hasAccessToken: !!stored.accessToken,
        hasExpiry: !!stored.expiry,
        currentTime,
        expiryTime: stored.expiry,
        isExpired,
        result: !isExpired,
        accessTokenPreview: stored.accessToken ? `${stored.accessToken.substring(0, 20)}...` : null
      });
      
      // Return true if we have a valid access token and it's not expired
      return !isExpired;
    } catch (error) {
      console.error('❌ Error in isAuthenticated:', error);
      return false;
    }
  }

  // Get authentication status with details
  async getAuthStatus() {
    try {
      const stored = await this.getStoredTokens();
      if (!stored) {
        return { authenticated: false, reason: 'No tokens found' };
      }

      if (Date.now() >= stored.expiry) {
        return { authenticated: false, reason: 'Token expired' };
      }

      return { 
        authenticated: true, 
        expiresIn: Math.floor((stored.expiry - Date.now()) / 1000) 
      };
    } catch (error) {
      return { authenticated: false, reason: 'Error checking authentication' };
    }
  }
}

// Create singleton instance
const workdayApiClient = new WorkdayApiClient();

export default workdayApiClient; 
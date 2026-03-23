"use client";

import { useState, useEffect, useCallback } from 'react';
import workdayApiClient from '@/app/utils/workdayApiClient';

// DISABLED - Using useWorkdayAuthSession instead
export const useWorkdayAuth_DISABLED = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [userInfo, setUserInfo] = useState(null);
  const [error, setError] = useState(null);
  const [authMethod, setAuthMethod] = useState('oauth');
  const [initialized, setInitialized] = useState(false);
  const [userInfoAttempted, setUserInfoAttempted] = useState(false);

  // Initialize authentication state
  useEffect(() => {
    // Prevent running during SSR/hydration
    if (typeof window === 'undefined') {
      return;
    }

    // Don't auto-initialize on login page to prevent flickering
    if (window.location.pathname === '/login') {
      console.log('🔄 useWorkdayAuth: On login page, skipping auto-initialization...');
      setIsLoading(false);
      return;
    }

    const initializeAuth = async () => {
      // Prevent multiple initializations
      if (initialized) {
        console.log('🔄 useWorkdayAuth: Already initialized, skipping...');
        return;
      }
      
      try {
        console.log('🔄 useWorkdayAuth: Initializing authentication...');
        setIsLoading(true);
        setError(null);
        setInitialized(true);

        // Check if NextAuth session exists and is valid first to avoid conflicts
        try {
          const response = await fetch('/api/auth/session');
          const nextAuthSession = await response.json();
          
          // Only skip Workday if NextAuth session is valid and not expired
          if (nextAuthSession && !nextAuthSession.error && nextAuthSession.user) {
            console.log('🔄 useWorkdayAuth: Valid NextAuth session detected, skipping Workday auto-initialization');
            setIsLoading(false);
            setIsAuthenticated(false);
            return;
          } else {
            console.log('🔄 useWorkdayAuth: No valid NextAuth session found, proceeding with Workday check');
          }
        } catch (nextAuthError) {
          console.log('🔄 useWorkdayAuth: Could not check NextAuth session, proceeding with Workday check');
        }

        // Check if we have stored tokens first
        const isAuth = await workdayApiClient.isAuthenticated();
        console.log('🔍 useWorkdayAuth: Authentication check result:', isAuth);
        
        // Additional debugging
        if (!isAuth) {
          console.log('❌ useWorkdayAuth: Authentication failed, checking stored tokens...');
          const stored = await workdayApiClient.getStoredTokens();
          console.log('🔍 useWorkdayAuth: Stored tokens debug:', {
            hasStored: !!stored,
            hasAccessToken: !!(stored && stored.accessToken),
            hasExpiry: !!(stored && stored.expiry),
            expiryValue: stored?.expiry,
            currentTime: Date.now(),
            isExpired: stored?.expiry ? Date.now() >= stored.expiry : 'no expiry'
          });
        }
        
        if (isAuth) {
          console.log('✅ useWorkdayAuth: User is authenticated');
          setIsAuthenticated(true);
          
          // Try to get current user info (but don't fail if this doesn't work)
          if (!userInfoAttempted) {
            setUserInfoAttempted(true);
            try {
              const user = await workdayApiClient.getCurrentUser();
              console.log('✅ useWorkdayAuth: User info retrieved:', user);
              setUserInfo(user);
            } catch (userError) {
              console.warn('⚠️ useWorkdayAuth: Could not fetch user info:', userError);
              // Still authenticated, just no user info - set a default user info
              // This prevents the infinite loop when Workday API calls fail
              setUserInfo({
                name: 'Workday User',
                email: 'user@workday.com',
                sub: 'workday_user',
                authMethod: 'workday'
              });
            }
          } else {
            console.log('🔄 useWorkdayAuth: User info already attempted, skipping...');
          }
        } else {
          console.log('❌ useWorkdayAuth: User is not authenticated');
          setIsAuthenticated(false);
        }

      } catch (err) {
        console.error('❌ useWorkdayAuth: Error initializing Workday auth:', err);
        setError(err.message);
        setIsAuthenticated(false);
      } finally {
        setIsLoading(false);
      }
    };

    // Add a small delay to ensure Next.js is fully booted
    const timer = setTimeout(() => {
      initializeAuth();
    }, 100);

    return () => {
      clearTimeout(timer);
    };
  }, []);

  // Manual initialization function
  const initializeAuth = useCallback(async () => {
    if (initialized) {
      console.log('🔄 useWorkdayAuth: Already initialized, skipping...');
      return;
    }
    
    try {
      console.log('🔄 useWorkdayAuth: Manual initialization...');
      setIsLoading(true);
      setError(null);
      setInitialized(true);

      // Check if we have stored tokens first
      const isAuth = await workdayApiClient.isAuthenticated();
      console.log('🔍 useWorkdayAuth: Authentication check result:', isAuth);
      
      // Additional debugging
      if (!isAuth) {
        console.log('❌ useWorkdayAuth: Authentication failed, checking stored tokens...');
        const stored = await workdayApiClient.getStoredTokens();
        console.log('🔍 useWorkdayAuth: Stored tokens debug:', {
          hasStored: !!stored,
          hasAccessToken: !!(stored && stored.accessToken),
          hasExpiry: !!(stored && stored.expiry),
          expiryValue: stored?.expiry,
          currentTime: Date.now(),
          isExpired: stored?.expiry ? Date.now() >= stored.expiry : 'no expiry'
        });
      }
      
      if (isAuth) {
        console.log('✅ useWorkdayAuth: User is authenticated');
        setIsAuthenticated(true);
        
        // Try to get user info (SSO login API call is optional)
        if (!userInfoAttempted) {
          setUserInfoAttempted(true);
          try {
            // First try to get user info from stored tokens
            const stored = await workdayApiClient.getStoredTokens();
            let user = null;
            
            if (stored && stored.userInfo) {
              // Use user info from stored tokens
              user = stored.userInfo;
              console.log('✅ useWorkdayAuth: User info from stored tokens:', user);
              
              // Note: NextAuth session update is not needed for Workday authentication
              // Workday authentication works independently
            } else {
              // Try SSO login API call (optional)
              console.log('🔄 useWorkdayAuth: Attempting SSO login API call...');
              try {
                const ssoData = await workdayApiClient.notifySSOLogin(stored.accessToken, user?.office, user?.office_location );
                if (ssoData) {
                  user = {
                    ...ssoData,
                    authMethod: 'workday_sso'
                  };
                  console.log('✅ useWorkdayAuth: SSO login successful, user info:', user);
                }
              } catch (ssoError) {
                console.warn('⚠️ useWorkdayAuth: SSO login failed, using fallback:', ssoError);
              }
              
              // Fallback to regular user info call
              if (!user) {
                user = await workdayApiClient.getCurrentUser();
                console.log('✅ useWorkdayAuth: User info from API call:', user);
              }
            }
            
            if (!user) {
              // Set default user info if all else fails
              user = {
                name: 'Workday User',
                email: 'user@workday.com',
                sub: 'workday_user',
                authMethod: 'workday'
              };
            }
            
            setUserInfo(user);
          } catch (userError) {
            console.warn('⚠️ useWorkdayAuth: Could not fetch user info:', userError);
            // Still authenticated, just no user info - set a default user info
            setUserInfo({
              name: 'Workday User',
              email: 'user@workday.com',
              sub: 'workday_user',
              authMethod: 'workday'
            });
          }
        }
      } else {
        console.log('❌ useWorkdayAuth: User is not authenticated');
        setIsAuthenticated(false);
      }

    } catch (err) {
      console.error('❌ useWorkdayAuth: Error initializing Workday auth:', err);
      setError(err.message);
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  }, [initialized, userInfoAttempted]);

  // Login function with authentication method support
  const login = useCallback(async (method = 'oauth') => {
    try {
      setError(null);
      setIsLoading(true);
      setAuthMethod(method);

      console.log(`🔄 Initiating Workday login with ${method} authentication`);

      // Redirect to the login endpoint with the specified authentication method
      window.location.href = `/api/workday/login?auth_method=${encodeURIComponent(method)}`;
    } catch (err) {
      console.error('Workday login error:', err);
      setError(err.message);
      setIsLoading(false);
    }
  }, []);

  // Logout function
  const logout = useCallback(() => {
    workdayApiClient.clearTokens();
    setIsAuthenticated(false);
    setUserInfo(null);
    setError(null);
    setAuthMethod('oauth');
  }, []);

  // Refresh authentication
  const refreshAuth = useCallback(async () => {
    try {
      setError(null);
      setIsLoading(true);

      if (await workdayApiClient.isAuthenticated()) {
        await workdayApiClient.refreshAccessToken();
        setIsAuthenticated(true);
        
        // Try to get updated user info
        try {
          const user = await workdayApiClient.getCurrentUser();
          setUserInfo(user);
        } catch (userError) {
          console.warn('Could not fetch user info after refresh:', userError);
        }
      } else {
        setIsAuthenticated(false);
      }
    } catch (err) {
      console.error('Error refreshing authentication:', err);
      setError(err.message);
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // API call wrapper
  const callApi = useCallback(async (endpoint, options = {}) => {
    try {
      setError(null);
      return await workdayApiClient.callSecureApi(endpoint, options);
    } catch (err) {
      console.error('API call error:', err);
      setError(err.message);
      throw err;
    }
  }, []);

  // Get authentication status
  const getAuthStatus = useCallback(async () => {
    return await workdayApiClient.getAuthStatus();
  }, []);

  return {
    // State
    isAuthenticated,
    isLoading,
    userInfo,
    error,
    authMethod,
    
    // Actions
    login,
    logout,
    refreshAuth,
    callApi,
    getAuthStatus,
    initializeAuth, // Manual initialization function
    
    // Direct access to client for advanced usage
    client: workdayApiClient,
  };
}; 
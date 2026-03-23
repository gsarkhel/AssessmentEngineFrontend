"use client";

import { useState, useEffect, useCallback } from 'react';

// Global singleton state
let globalSessionState = {
  isAuthenticated: false,
  isLoading: true,
  userInfo: null,
  error: null,
  initialized: false,
  accessToken: null,
  workdayAccessToken: null,
  accessTokenExpires: null,
  expires: null,
  refreshToken: null
};
let globalInitializationPromise = null;
let globalStateListeners = new Set();
let isRefreshing = false; // Lock to prevent concurrent refreshes
let refreshPromise = null; // Promise for ongoing refresh

// Function to reset global state
const resetGlobalState = () => {
  globalSessionState = {
    isAuthenticated: false,
    isLoading: true,
    userInfo: null,
    error: null,
    initialized: false,
    accessToken: null,
    workdayAccessToken: null,
    accessTokenExpires: null,
    expires: null,
    refreshToken: null
  };
  globalInitializationPromise = null;
  globalStateListeners.clear();
};

// Function to mark session as invalid (for SSO login failures)
export const markWorkdaySessionInvalid = (errorMessage = 'Authentication failed') => {
  globalSessionState.isAuthenticated = false;
  globalSessionState.userInfo = null;
  globalSessionState.accessToken = null;
  globalSessionState.workdayAccessToken = null;
  globalSessionState.accessTokenExpires = null;
  globalSessionState.expires = null;
  globalSessionState.refreshToken = null;
  globalSessionState.error = errorMessage;
  globalSessionState.isLoading = false;
  globalSessionState.initialized = true; // Mark as initialized so it doesn't retry
  notifyListeners();
  console.log('🔄 Workday session marked as invalid:', errorMessage);
};

// Notify all listeners of state changes
const notifyListeners = () => {
  globalStateListeners.forEach(listener => {
    try {
      listener(globalSessionState);
    } catch (err) {
      // Silent error handling
    }
  });
};

// Global initialization function
const performInitialization = async () => {
  // If already initialized, return cached state
  if (globalSessionState.initialized) {
    return globalSessionState;
  }

  // If initialization is already in progress, wait for it
  if (globalInitializationPromise) {
    return await globalInitializationPromise;
  }

  // Start new initialization
  globalInitializationPromise = (async () => {
    try {
      globalSessionState.isLoading = true;
      globalSessionState.error = null;
      notifyListeners();

      // CRITICAL: Check if NextAuth session exists FIRST - if NextAuth is active, skip Workday initialization
      // This prevents Workday session checks during NextAuth login, which causes page refreshes
      try {
        const nextAuthResponse = await fetch('/api/auth/session', {
          credentials: 'include',
        });
        
        if (nextAuthResponse.ok) {
          const nextAuthSession = await nextAuthResponse.json();
          
          // If NextAuth session exists and is valid (not an error), skip Workday initialization
          if (nextAuthSession && !nextAuthSession.error && nextAuthSession.user) {
            console.log('🛑 useWorkdayAuthSession: Valid NextAuth session detected, skipping Workday initialization');
            globalSessionState.isAuthenticated = false;
            globalSessionState.userInfo = null;
            globalSessionState.accessToken = null;
            globalSessionState.workdayAccessToken = null;
            globalSessionState.accessTokenExpires = null;
            globalSessionState.expires = null;
            globalSessionState.refreshToken = null;
            globalSessionState.error = null; // No error, just not using Workday
            globalSessionState.isLoading = false;
            globalSessionState.initialized = true; // Mark as initialized to prevent retries
            notifyListeners();
            return globalSessionState;
          }
        }
      } catch (nextAuthError) {
        // If NextAuth check fails, proceed with Workday check (might be in transition state)
        console.log('🔄 useWorkdayAuthSession: NextAuth check failed, proceeding with Workday check');
      }

      // Add small delay if we just updated session to allow server to persist
      await new Promise(resolve => setTimeout(resolve, 200));

      const response = await fetch('/api/workday/session');

      if (!response.ok) {
        throw new Error(`API call failed: ${response.status}`);
      }

      const sessionData = await response.json();

      // Check if session is valid - use bestUserInfo or workdayUserInfo as fallback
      const bestUserInfo = sessionData.userInfo || sessionData.workdayUserInfo;
      const hasValidUserInfo = bestUserInfo && Object.keys(bestUserInfo).length > 0;
      
      console.log('🔍 Session fetch result:', {
        success: sessionData.success,
        isExpired: sessionData.session?.isExpired,
        hasUserInfo: !!sessionData.userInfo,
        userInfoKeys: sessionData.userInfo ? Object.keys(sessionData.userInfo).length : 0,
        hasWorkdayUserInfo: !!sessionData.workdayUserInfo,
        workdayUserInfoKeys: sessionData.workdayUserInfo ? Object.keys(sessionData.workdayUserInfo).length : 0,
        bestUserInfoKeys: bestUserInfo ? Object.keys(bestUserInfo).length : 0,
        hasAccessToken: !!sessionData.accessToken,
        tokenType: sessionData.session?.tokenType,
        error: sessionData.error
      });

      // More flexible validation: authenticate if we have valid userInfo OR workdayAccessToken
      // If we have workdayAccessToken but no userInfo yet (callback flow), still authenticate to allow SSO login to proceed
      // SSO login will provide userInfo, so we allow authentication with just workdayAccessToken
      const hasWorkdayToken = sessionData.workdayAccessToken;
      const shouldAuthenticate = sessionData.success && 
                                 !sessionData.session?.isExpired && 
                                 (hasValidUserInfo || hasWorkdayToken) && // Allow auth with userInfo OR workdayAccessToken
                                 (sessionData.accessToken || hasWorkdayToken); // Either SSO token OR Workday token
      
      if (shouldAuthenticate) {
        globalSessionState.isAuthenticated = true;
        globalSessionState.userInfo = bestUserInfo || null; // Use best available userInfo, or null if none (SSO login will provide it)
        globalSessionState.accessToken = sessionData.accessToken;
        globalSessionState.workdayAccessToken = sessionData.workdayAccessToken;
        globalSessionState.accessTokenExpires = sessionData.accessTokenExpires;
        globalSessionState.expires = sessionData.expires;
        globalSessionState.refreshToken = sessionData.refreshToken;
        globalSessionState.error = null;
        
        console.log('✅ Session state updated with data:', {
          isAuthenticated: true,
          userInfoKeys: bestUserInfo ? Object.keys(bestUserInfo).length : 0,
          hasUserInfo: !!bestUserInfo,
          hasAccessToken: !!sessionData.accessToken,
          hasWorkdayAccessToken: !!sessionData.workdayAccessToken,
          tokenType: sessionData.session?.tokenType,
          note: !bestUserInfo ? 'No userInfo yet - SSO login will provide it' : 'UserInfo available'
        });
      } else {
        // Only clear state if session is actually expired or truly invalid
        // If session exists but just missing some data temporarily, preserve state
        const isTrulyInvalid = sessionData.session?.isExpired || 
                              (!sessionData.success && sessionData.error?.includes('expired')) ||
                              (!hasValidUserInfo && !sessionData.workdayUserInfo);
        
        if (isTrulyInvalid) {
          console.log('❌ Clearing session state - session truly invalid:', {
            isExpired: sessionData.session?.isExpired,
            hasError: !!sessionData.error,
            hasValidUserInfo: hasValidUserInfo,
            hasAccessToken: !!sessionData.accessToken
          });
          globalSessionState.isAuthenticated = false;
          globalSessionState.userInfo = null;
          globalSessionState.accessToken = null;
          globalSessionState.workdayAccessToken = null;
          globalSessionState.accessTokenExpires = null;
          globalSessionState.expires = null;
          globalSessionState.refreshToken = null;
          globalSessionState.error = sessionData.error || 'No valid Workday session';
        } else {
          // Preserve existing state if session exists but might be temporarily incomplete
          // This prevents clearing during session updates
          console.log('⚠️ Session fetch incomplete but preserving existing state:', {
            hasUserInfo: hasValidUserInfo,
            hasAccessToken: !!sessionData.accessToken,
            error: sessionData.error,
            preservingExisting: globalSessionState.userInfo ? 'Yes' : 'No'
          });
          // Only update error, don't clear state
          globalSessionState.error = sessionData.error || 'Session data incomplete';
        }
      }

      globalSessionState.isLoading = false;
      // Only mark as initialized if we have a definitive result (valid session or truly invalid)
      // Don't mark initialized if session data is temporarily incomplete during updates
      const hadExistingUserInfo = globalSessionState.userInfo && Object.keys(globalSessionState.userInfo).length > 0;
      const hasValidResult = globalSessionState.isAuthenticated || 
                            globalSessionState.error?.includes('expired') ||
                            globalSessionState.error?.includes('not found');
      
      if (hasValidResult || hadExistingUserInfo) {
        globalSessionState.initialized = true;
      } else {
        // Session data is incomplete but not definitively invalid - allow retry
        console.log('⚠️ Session data incomplete, keeping initialized=false to allow retry');
      }
      notifyListeners();

      return globalSessionState;
    } catch (err) {
      globalSessionState.isAuthenticated = false;
      globalSessionState.userInfo = null;
      globalSessionState.accessToken = null;
      globalSessionState.workdayAccessToken = null;
      globalSessionState.accessTokenExpires = null;
      globalSessionState.expires = null;
      globalSessionState.refreshToken = null;
      globalSessionState.error = err.message;
      globalSessionState.isLoading = false;
      globalSessionState.initialized = true;
      notifyListeners();
      return globalSessionState;
    } finally {
      globalInitializationPromise = null;
    }
  })();

  return await globalInitializationPromise;
};

export const useWorkdayAuthSession = () => {
  const [localState, setLocalState] = useState(globalSessionState);

  // Register this hook instance as a listener
  useEffect(() => {
    const listener = (newState) => {
      setLocalState({ ...newState });
    };
    
    globalStateListeners.add(listener);
    setLocalState({ ...globalSessionState });
    
    return () => {
      globalStateListeners.delete(listener);
    };
  }, []);

  // Initialize authentication state
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    // On login page, completely skip initialization and set static state
    if (window.location.pathname === '/login') {
      setLocalState({
        isAuthenticated: false,
        isLoading: false,
        userInfo: null,
        error: null,
        initialized: true,
        accessToken: null,
        workdayAccessToken: null,
        accessTokenExpires: null,
        expires: null,
        refreshToken: null
      });
      return;
    }

    // Helper function to check NextAuth before initializing Workday
    const checkNextAuthBeforeInit = async () => {
      try {
        const response = await fetch('/api/auth/session', {
          credentials: 'include',
        });
        if (response.ok) {
          const nextAuthSession = await response.json();
          // If NextAuth session exists and is valid, mark Workday as initialized (but not authenticated)
          // This prevents loading state from blocking API session detection
          if (nextAuthSession && !nextAuthSession.error && nextAuthSession.user) {
            console.log('🛑 useWorkdayAuthSession: NextAuth active, marking Workday as initialized (not authenticated)');
            // Update global state to mark as initialized but not authenticated
            // This is critical to prevent loading state from blocking API session detection
            globalSessionState.isAuthenticated = false;
            globalSessionState.userInfo = null;
            globalSessionState.accessToken = null;
            globalSessionState.workdayAccessToken = null;
            globalSessionState.accessTokenExpires = null;
            globalSessionState.expires = null;
            globalSessionState.refreshToken = null;
            globalSessionState.error = null; // No error, just not using Workday
            globalSessionState.isLoading = false;
            globalSessionState.initialized = true; // Critical: Mark as initialized so useAuthMethod knows loading is complete
            notifyListeners(); // Notify all listeners immediately - this will update localState via the listener
            return false; // Skip initialization
          }
        }
      } catch (err) {
        // Continue with Workday check if NextAuth check fails
      }
      return true; // Proceed with initialization
    };

    // Initialize if not already done, but check NextAuth first
    if (!globalSessionState.initialized) {
      checkNextAuthBeforeInit().then(shouldInit => {
        if (shouldInit) {
          performInitialization();
        }
      });
    }
    
    // Retry initialization if session data was incomplete and initialized is still false
    // This handles the race condition where session is being updated when we first fetch
    // BUT: Check NextAuth first before retrying
    const retryTimeout = setTimeout(async () => {
      if (!globalSessionState.initialized && !globalSessionState.isLoading) {
        const shouldRetry = await checkNextAuthBeforeInit();
        if (shouldRetry) {
          console.log('⚠️ Session initialization incomplete after delay, retrying...');
          performInitialization();
        }
      }
    }, 1500); // Wait 1.5 seconds before retry to allow SSO update to complete
    
    return () => clearTimeout(retryTimeout);
  }, []);

  // Login function
  const login = useCallback(async (method = 'oauth') => {
    window.location.href = `/api/workday/login?auth_method=${encodeURIComponent(method)}`;
  }, []);

  // Refresh session function with locking to prevent concurrent refreshes
  const refreshSession = useCallback(async () => {
    // If a refresh is already in progress, return the existing promise
    if (isRefreshing && refreshPromise) {
      console.log('⏳ Refresh already in progress, waiting for existing refresh...');
      return await refreshPromise;
    }

    // Set refresh lock
    isRefreshing = true;
    
    refreshPromise = (async () => {
      try {
        console.log('🔄 Refreshing Workday session...');
        
        // Preserve existing state before refresh (don't clear it)
        const previousState = { ...globalSessionState };
        
        // Mark as loading but don't clear authentication state
        globalSessionState.isLoading = true;
        notifyListeners(); // Notify that we're refreshing
        
        // Small delay to ensure server-side session update is complete
        await new Promise(resolve => setTimeout(resolve, 300));
        
        // Fetch fresh session data (this won't clear state if fetch fails)
        const response = await fetch('/api/workday/session');
        
        if (!response.ok) {
          throw new Error(`API call failed: ${response.status}`);
        }
        
        const sessionData = await response.json();
        
        // Check if session is valid - use bestUserInfo or workdayUserInfo as fallback
        const bestUserInfo = sessionData.userInfo || sessionData.workdayUserInfo;
        const hasValidUserInfo = bestUserInfo && Object.keys(bestUserInfo).length > 0;
        
        console.log('🔍 Session refresh fetch result:', {
          success: sessionData.success,
          isExpired: sessionData.session?.isExpired,
          hasUserInfo: !!sessionData.userInfo,
          hasWorkdayUserInfo: !!sessionData.workdayUserInfo,
          bestUserInfoKeys: bestUserInfo ? Object.keys(bestUserInfo).length : 0,
          hasAccessToken: !!sessionData.accessToken,
          tokenType: sessionData.session?.tokenType
        });

        // More flexible validation: authenticate if we have valid userInfo
        // If we have workdayAccessToken but no accessToken yet, still authenticate to allow SSO login to proceed
        const hasWorkdayToken = sessionData.workdayAccessToken;
        const shouldAuthenticate = sessionData.success && 
                                   !sessionData.session?.isExpired && 
                                   hasValidUserInfo &&
                                   (sessionData.accessToken || hasWorkdayToken); // Either SSO token OR Workday token
        
        if (shouldAuthenticate) {
          globalSessionState.isAuthenticated = true;
          globalSessionState.userInfo = bestUserInfo;
          globalSessionState.accessToken = sessionData.accessToken;
          globalSessionState.workdayAccessToken = sessionData.workdayAccessToken;
          globalSessionState.accessTokenExpires = sessionData.accessTokenExpires;
          globalSessionState.expires = sessionData.expires;
          globalSessionState.refreshToken = sessionData.refreshToken;
          globalSessionState.error = null;
          globalSessionState.initialized = true;
          
          console.log('✅ Session refresh completed with new data:', {
            isAuthenticated: true,
            userInfoKeys: Object.keys(bestUserInfo).length,
            hasAccessToken: !!sessionData.accessToken,
            hasWorkdayAccessToken: !!sessionData.workdayAccessToken
          });
        } else {
          // If session fetch failed but we had previous state, preserve it
          if (previousState.isAuthenticated && previousState.userInfo) {
            console.log('⚠️ Session refresh failed, preserving previous state');
            Object.assign(globalSessionState, {
              ...previousState,
              isLoading: false,
              error: sessionData.error || 'Session fetch issue, using cached state'
            });
          } else {
            // No previous state to preserve, clear it
            globalSessionState.isAuthenticated = false;
            globalSessionState.userInfo = null;
            globalSessionState.accessToken = null;
            globalSessionState.workdayAccessToken = null;
            globalSessionState.error = sessionData.error || 'No valid Workday session';
            globalSessionState.initialized = true;
          }
        }
        
        globalSessionState.isLoading = false;
        notifyListeners();
        
        return globalSessionState;
      } catch (err) {
        console.error('❌ Error refreshing session:', err);
        // On error, preserve previous state if it exists
        if (globalSessionState.isAuthenticated && globalSessionState.userInfo) {
          console.log('⚠️ Refresh error, preserving existing authenticated state');
          globalSessionState.isLoading = false;
          globalSessionState.error = err.message;
          globalSessionState.initialized = true;
        } else {
          // No previous state, mark as unauthenticated
          globalSessionState.isAuthenticated = false;
          globalSessionState.userInfo = null;
          globalSessionState.accessToken = null;
          globalSessionState.workdayAccessToken = null;
          globalSessionState.error = err.message;
          globalSessionState.isLoading = false;
          globalSessionState.initialized = true;
        }
        notifyListeners();
        throw err;
      } finally {
        // Release refresh lock
        isRefreshing = false;
        refreshPromise = null;
      }
    })();
    
    return await refreshPromise;
  }, []);

  // Logout function
  const logout = useCallback(async () => {
    try {
      await fetch('/api/workday/session', {
        method: 'DELETE',
        credentials: 'include',
      });

      // Clear all global state and listeners
      resetGlobalState();
      
      // Clear localStorage and sessionStorage
      if (typeof window !== 'undefined') {
        try {
          // Clear SSO data
          localStorage.removeItem('sso_access_token');
          localStorage.removeItem('sso_user_data');
          
          // Clear Redux persisted state
          const keysToRemove = [];
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith('persist:')) {
              keysToRemove.push(key);
            }
          }
          keysToRemove.forEach(key => localStorage.removeItem(key));
          
          // Clear session storage
          sessionStorage.clear();
          
          console.log('✅ All storage cleared during Workday logout');
        } catch (error) {
          console.warn('⚠️ Failed to clear storage during Workday logout:', error);
        }
      }
      
      window.location.href = '/login';
    } catch (err) {
      // Silent error handling
    }
  }, []);

  return {
    isAuthenticated: localState.isAuthenticated,
    isLoading: localState.isLoading,
    userInfo: localState.userInfo,
    error: localState.error,
    authMethod: 'workday',
    // Add NextAuth-compatible fields
    accessToken: localState.accessToken,
    workdayAccessToken: localState.workdayAccessToken,
    accessTokenExpires: localState.accessTokenExpires,
    expires: localState.expires,
    refreshToken: localState.refreshToken,
    login,
    logout,
    refreshSession,
  };
};
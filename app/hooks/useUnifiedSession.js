"use client";

import { useSession } from "next-auth/react";
import { useAuthMethod } from "./useAuthMethod";

/**
 * Unified Session Hook
 * 
 * This hook provides a unified interface for accessing session data
 * regardless of whether the user is authenticated via NextAuth or Workday SSO.
 * 
 * @returns {Object} Unified session object and authentication state
 */
export const useUnifiedSession = () => {
  const { data: session, status } = useSession();
  const {
    authMethod,
    isAuthenticated,
    isLoading: authLoading,
    error: authError,
    userInfo,
    isNextAuth,
    isWorkday
  } = useAuthMethod();

  // Get the appropriate session object for API calls
  const getApiSession = () => {
    if (isNextAuth && session) {
      // Use NextAuth session
      return session;
    } else if (isWorkday && userInfo) {
      // Use Workday SSO session (which now contains SSO token)
      return userInfo;
    }
    return null;
  };

  // Check if we have a valid session for API calls
  const hasValidSession = () => {
    return !!getApiSession();
  };

  // Get authentication status
  const isLoading = authLoading || status === "loading";
  const isAuthenticatedUnified = isAuthenticated && hasValidSession();

  // Debug information (can be removed in production)
  const debugInfo = {
    authMethod,
    isAuthenticated,
    isNextAuth,
    isWorkday,
    hasNextAuthSession: !!session,
    hasWorkdayUserInfo: !!userInfo,
    sessionAccessToken: session?.accessToken ? `${session.accessToken.substring(0, 20)}...` : 'N/A',
    workdayAccessToken: userInfo?.accessToken ? `${userInfo.accessToken.substring(0, 20)}...` : 'N/A',
    apiSessionAvailable: hasValidSession()
  };

  return {
    // Session data
    session: getApiSession(),
    nextAuthSession: session,
    workdayUserInfo: userInfo,
    
    // Authentication state
    isAuthenticated: isAuthenticatedUnified,
    isLoading,
    error: authError,
    
    // Authentication method info
    authMethod,
    isNextAuth,
    isWorkday,
    
    // Utility functions
    getApiSession,
    hasValidSession,
    
    // Debug info (remove in production)
    debugInfo
  };
};

/**
 * Higher-order component for pages that need unified authentication
 * 
 * @param {React.Component} WrappedComponent - The component to wrap
 * @param {Object} options - Configuration options
 * @returns {React.Component} Wrapped component with authentication
 */
export const withUnifiedAuth = (WrappedComponent, options = {}) => {
  const {
    redirectTo = '/login',
    showLoading = true,
    loadingMessage = 'Loading...',
    showError = true
  } = options;

  return function AuthenticatedComponent(props) {
    const {
      session,
      isAuthenticated,
      isLoading,
      error,
      debugInfo
    } = useUnifiedSession();

    // Debug logging (remove in production)
    console.log('🔍 Unified Auth Debug:', debugInfo);

    // Show loading state
    if (showLoading && isLoading) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
            <p className="mt-4 text-gray-600">{loadingMessage}</p>
          </div>
        </div>
      );
    }

    // Show error state
    if (showError && error) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-red-600 mb-4">Authentication Error</h1>
            <p className="text-gray-600 mb-4">{error}</p>
            <button 
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.location.href = redirectTo;
                }
              }}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Go to Login
            </button>
          </div>
        </div>
      );
    }

    // Redirect if not authenticated
    if (!isAuthenticated) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-red-600 mb-4">Authentication Required</h1>
            <p className="text-gray-600 mb-4">Please log in to access this page.</p>
            <button 
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.location.href = redirectTo;
                }
              }}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Go to Login
            </button>
          </div>
        </div>
      );
    }

    // Render the wrapped component with session data
    return <WrappedComponent {...props} session={session} />;
  };
};

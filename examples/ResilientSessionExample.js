/**
 * Example: Using Resilient Session Management
 * 
 * This example demonstrates how to integrate the resilient session management
 * system into your React components.
 */

import React, { useEffect, useState } from 'react';
import { useResilientSession } from '@/hooks/useResilientSession';

/**
 * Example Component with Resilient Session Management
 */
export default function ResilientSessionExample() {
  const [userData, setUserData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // Initialize resilient session management
  const {
    session,
    isLoading: sessionLoading,
    error: sessionError,
    isOnline,
    sessionWarning,
    isSessionValid,
    isSessionExpiring,
    isSessionExpired,
    refreshSession,
    clearWarning
  } = useResilientSession({
    enableAutoRefresh: true,
    enableWarnings: true,
    refreshThreshold: 5 * 60 * 1000, // 5 minutes before expiry
    warningThreshold: 30 * 60 * 1000 // 30 minutes warning
  });

  // Fetch user data when session is available
  useEffect(() => {
    if (session && isSessionValid && !isLoading) {
      fetchUserData();
    }
  }, [session, isSessionValid]);

  const fetchUserData = async () => {
    setIsLoading(true);
    try {
      // Your API call here
      const response = await fetch('/api/user/profile', {
        headers: {
          'Authorization': `Bearer ${session.accessToken}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch user data');
      }

      const data = await response.json();
      setUserData(data);
    } catch (error) {
      console.error('Error fetching user data:', error);
      
      // If it's an auth error, try to refresh session
      if (error.message.includes('401') || error.message.includes('Unauthorized')) {
        const refreshSuccess = await refreshSession(true);
        if (refreshSuccess) {
          // Retry the request
          await fetchUserData();
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleManualRefresh = async () => {
    const success = await refreshSession(true);
    if (success) {
      console.log('Session refreshed successfully');
    } else {
      console.error('Session refresh failed');
    }
  };

  // Show loading state
  if (sessionLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading session...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (sessionError) {
    return (
      <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
        <div className="flex items-center justify-between">
          <div>
            <i className="fas fa-exclamation-triangle mr-2"></i>
            <span>Session Error: {sessionError}</span>
          </div>
          <button
            onClick={handleManualRefresh}
            className="bg-red-500 text-white px-3 py-1 rounded text-sm hover:bg-red-600"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Show offline indicator
  if (!isOnline) {
    return (
      <div className="bg-orange-100 border border-orange-400 text-orange-700 px-4 py-3 rounded">
        <div className="flex items-center">
          <i className="fas fa-wifi mr-2"></i>
          <span>You're currently offline. Some features may be limited.</span>
        </div>
      </div>
    );
  }

  // Show session warning
  if (sessionWarning) {
    return (
      <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded">
        <div className="flex items-center justify-between">
          <div>
            <i className="fas fa-exclamation-triangle mr-2"></i>
            <span>Session Warning: {sessionWarning.minutesLeft} minutes remaining</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleManualRefresh}
              className="bg-yellow-500 text-white px-3 py-1 rounded text-sm hover:bg-yellow-600"
            >
              Refresh
            </button>
            <button
              onClick={clearWarning}
              className="bg-gray-200 text-gray-700 px-3 py-1 rounded text-sm hover:bg-gray-300"
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Show expired session
  if (isSessionExpired) {
    return (
      <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
        <div className="flex items-center justify-between">
          <div>
            <i className="fas fa-exclamation-circle mr-2"></i>
            <span>Your session has expired. Please refresh the page.</span>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="bg-red-500 text-white px-3 py-1 rounded text-sm hover:bg-red-600"
          >
            Refresh Page
          </button>
        </div>
      </div>
    );
  }

  // Main component content
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-4">Resilient Session Example</h1>
        
        {/* Session Status */}
        <div className="bg-gray-100 p-4 rounded-lg mb-4">
          <h2 className="font-semibold mb-2">Session Status</h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="font-medium">Valid:</span>
              <span className={`ml-2 px-2 py-1 rounded text-xs ${
                isSessionValid ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}>
                {isSessionValid ? 'Yes' : 'No'}
              </span>
            </div>
            <div>
              <span className="font-medium">Expiring:</span>
              <span className={`ml-2 px-2 py-1 rounded text-xs ${
                isSessionExpiring ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-800'
              }`}>
                {isSessionExpiring ? 'Yes' : 'No'}
              </span>
            </div>
            <div>
              <span className="font-medium">Online:</span>
              <span className={`ml-2 px-2 py-1 rounded text-xs ${
                isOnline ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}>
                {isOnline ? 'Yes' : 'No'}
              </span>
            </div>
            <div>
              <span className="font-medium">User ID:</span>
              <span className="ml-2 text-gray-600">
                {session?.user?.id || 'N/A'}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4 mb-6">
          <button
            onClick={handleManualRefresh}
            className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
            disabled={isLoading}
          >
            {isLoading ? 'Loading...' : 'Refresh Session'}
          </button>
          
          <button
            onClick={fetchUserData}
            className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600"
            disabled={isLoading || !isSessionValid}
          >
            {isLoading ? 'Loading...' : 'Fetch User Data'}
          </button>
        </div>

        {/* User Data Display */}
        {userData && (
          <div className="bg-white border border-gray-200 p-4 rounded-lg">
            <h2 className="font-semibold mb-2">User Data</h2>
            <pre className="text-sm bg-gray-100 p-3 rounded overflow-auto">
              {JSON.stringify(userData, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Example: Custom Hook with Resilient Session
 */
export function useApiWithResilientSession() {
  const { session, isSessionValid, refreshSession, isOnline } = useResilientSession();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const makeApiCall = async (url, options = {}) => {
    if (!session || !isSessionValid) {
      throw new Error('No valid session available');
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          'Authorization': `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
          ...options.headers
        }
      });

      if (response.status === 401) {
        // Try to refresh session and retry
        const refreshSuccess = await refreshSession(true);
        if (refreshSuccess) {
          // Retry with new session
          return makeApiCall(url, options);
        } else {
          throw new Error('Session refresh failed');
        }
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.json();
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  return {
    makeApiCall,
    isLoading,
    error,
    isSessionValid,
    isOnline,
    session
  };
}

/**
 * Example: Network Status Component
 */
export function NetworkStatusIndicator() {
  const { isOnline, sessionWarning } = useResilientSession();

  if (!isOnline) {
    return (
      <div className="fixed top-4 right-4 bg-orange-500 text-white px-4 py-2 rounded-lg shadow-lg z-50">
        <i className="fas fa-wifi mr-2"></i>
        Offline
      </div>
    );
  }

  if (sessionWarning) {
    return (
      <div className="fixed top-4 right-4 bg-yellow-500 text-white px-4 py-2 rounded-lg shadow-lg z-50">
        <i className="fas fa-clock mr-2"></i>
        Session expires in {sessionWarning.minutesLeft} minutes
      </div>
    );
  }

  return null;
}

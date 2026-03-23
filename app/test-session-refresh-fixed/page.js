"use client";

import { useSession } from 'next-auth/react';
import { useSessionVisibilityHandler } from '@/hooks/useSessionVisibilityHandler';
import SessionWarningBanner from '@/components/SessionWarningBanner';
import { useState, useEffect } from 'react';

export default function TestSessionRefreshFixed() {
  const { data: session, status, update } = useSession();
  const [refreshCount, setRefreshCount] = useState(0);
  const [lastRefreshTime, setLastRefreshTime] = useState(null);
  
  const {
    sessionStatus,
    timeUntilExpiry,
    sessionWarning,
    isSessionValid,
    isSessionExpiring,
    isSessionExpired,
    validateAndRefreshSession,
    clearWarning,
    getFormattedTimeUntilExpiry
  } = useSessionVisibilityHandler({
    refreshThreshold: 5, // 5 minutes before expiry
    warningThreshold: 10, // 10 minutes warning
    showWarnings: true,
    enableLogging: true
  });

  // Track refresh events
  useEffect(() => {
    if (session?.lastRefreshed) {
      setRefreshCount(prev => prev + 1);
      setLastRefreshTime(new Date(session.lastRefreshed).toLocaleString());
    }
  }, [session?.lastRefreshed]);

  const handleManualRefresh = async () => {
    console.log('Manual refresh triggered');
    const success = await validateAndRefreshSession(true);
    if (success) {
      console.log('Manual refresh successful');
    } else {
      console.log('Manual refresh failed');
    }
  };

  const formatTime = (milliseconds) => {
    if (!milliseconds || milliseconds <= 0) return "Expired";
    
    const minutes = Math.floor(milliseconds / (1000 * 60));
    const seconds = Math.floor((milliseconds % (1000 * 60)) / 1000);
    
    if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    }
    return `${seconds}s`;
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading session...</p>
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Not Authenticated</h1>
          <p className="text-gray-600 mb-4">Please log in to test session refresh functionality.</p>
          <button 
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.location.href = '/login';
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

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-lg p-6">
          <h1 className="text-3xl font-bold text-gray-800 mb-6">
            Session Refresh Test - Fixed Implementation
          </h1>
          
          {/* Session Warning Banner */}
          <div className="mb-6">
            <SessionWarningBanner
              warning={sessionWarning}
              onRefresh={handleManualRefresh}
              onClearWarning={clearWarning}
              isExpiring={isSessionExpiring}
              isExpired={isSessionExpired}
              isRefreshing={sessionStatus === 'refreshing'}
            />
          </div>

          {/* Session Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="bg-gray-50 p-4 rounded-lg">
              <h2 className="text-lg font-semibold text-gray-800 mb-3">Session Status</h2>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600">Status:</span>
                  <span className={`font-medium ${
                    isSessionValid ? 'text-green-600' : 
                    isSessionExpiring ? 'text-yellow-600' : 
                    isSessionExpired ? 'text-red-600' : 'text-gray-600'
                  }`}>
                    {sessionStatus}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Auth Method:</span>
                  <span className="text-gray-800">{session?.authMethod || 'Standard'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">User ID:</span>
                  <span className="text-gray-800">{session?.user?.id || 'N/A'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Email:</span>
                  <span className="text-gray-800">{session?.user?.email || 'N/A'}</span>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 p-4 rounded-lg">
              <h2 className="text-lg font-semibold text-gray-800 mb-3">Token Information</h2>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600">Time Until Expiry:</span>
                  <span className={`font-mono ${
                    timeUntilExpiry && timeUntilExpiry > 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {formatTime(timeUntilExpiry)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Expires At:</span>
                  <span className="text-gray-800 text-sm">
                    {session?.accessTokenExpires ? 
                      new Date(session.accessTokenExpires).toLocaleString() : 'N/A'
                    }
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Refresh Count:</span>
                  <span className="text-gray-800">{refreshCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Last Refresh:</span>
                  <span className="text-gray-800 text-sm">{lastRefreshTime || 'Never'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Test Controls */}
          <div className="bg-blue-50 p-4 rounded-lg mb-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-3">Test Controls</h2>
            <div className="flex gap-4">
              <button
                onClick={handleManualRefresh}
                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
              >
                Force Refresh Session
              </button>
              <button
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    window.location.reload();
                  }
                }}
                className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors"
              >
                Reload Page
              </button>
            </div>
          </div>

          {/* Instructions */}
          <div className="bg-yellow-50 p-4 rounded-lg">
            <h2 className="text-lg font-semibold text-gray-800 mb-3">How to Test</h2>
            <div className="text-sm text-gray-700 space-y-2">
              <p><strong>Silent Automatic Refresh:</strong> The session will automatically refresh when it has 5 minutes or less remaining - no UI interruption.</p>
              <p><strong>Warning Display:</strong> You'll see a warning when the session has 10 minutes or less remaining.</p>
              <p><strong>No Success Message:</strong> Refresh happens silently in the background without any UI feedback.</p>
              <p><strong>Manual Refresh:</strong> Use the "Force Refresh Session" button to manually trigger a refresh (for testing only).</p>
              <p><strong>Monitoring:</strong> Watch the "Time Until Expiry" counter and "Refresh Count" to verify the refresh is working silently.</p>
            </div>
          </div>

          {/* Raw Session Data (for debugging) */}
          <details className="mt-6">
            <summary className="cursor-pointer text-sm font-medium text-gray-600 hover:text-gray-800">
              Raw Session Data (Click to expand)
            </summary>
            <pre className="mt-2 p-4 bg-gray-100 rounded text-xs overflow-auto">
              {JSON.stringify(session, null, 2)}
            </pre>
          </details>
        </div>
      </div>
    </div>
  );
}

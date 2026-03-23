/**
 * SSO Session Manager
 * Handles SSO token refresh and session monitoring similar to NextAuth
 */

const REFRESH_BUFFER_MINUTES = 5; // Refresh 5 minutes before expiry
const PERIODIC_REFRESH_MINUTES = 30; // Refresh every 30 minutes
const MAX_REFRESH_ATTEMPTS = 3; // Maximum refresh attempts before giving up

/**
 * Check if SSO token needs refresh
 * @param {Object} session - SSO session object
 * @returns {Object} - { needsRefresh: boolean, reason: string, timeUntilExpiry: number }
 */
export function checkTokenRefreshNeeded(session) {
  if (!session || !session.accessToken || !session.expiresAt) {
    return {
      needsRefresh: false,
      reason: 'No valid session or token data',
      timeUntilExpiry: 0
    };
  }

  const now = Date.now();
  const timeUntilExpiry = Math.floor((session.expiresAt - now) / 1000);
  const bufferTime = now + (REFRESH_BUFFER_MINUTES * 60 * 1000);

  // Check if token is expired
  if (now >= session.expiresAt) {
    return {
      needsRefresh: true,
      reason: 'Token has expired',
      timeUntilExpiry: timeUntilExpiry
    };
  }

  // Check if token expires within buffer time
  if (session.expiresAt <= bufferTime) {
    return {
      needsRefresh: true,
      reason: `Token expires in ${Math.abs(timeUntilExpiry)} seconds (within ${REFRESH_BUFFER_MINUTES}min buffer)`,
      timeUntilExpiry: timeUntilExpiry
    };
  }

  // Check if periodic refresh is needed (every 30 minutes)
  const timeSinceLastRefresh = now - (session.lastRefreshed || session.createdAt);
  const periodicRefreshTime = PERIODIC_REFRESH_MINUTES * 60 * 1000;
  
  if (timeSinceLastRefresh >= periodicRefreshTime) {
    return {
      needsRefresh: true,
      reason: `Periodic refresh needed (${PERIODIC_REFRESH_MINUTES} minutes elapsed)`,
      timeUntilExpiry: timeUntilExpiry
    };
  }

  return {
    needsRefresh: false,
    reason: 'Token is valid',
    timeUntilExpiry: timeUntilExpiry
  };
}

/**
 * Refresh SSO token
 * @param {string} sessionId - SSO session ID
 * @returns {Promise<Object>} - Refresh result
 */
export async function refreshSsoToken(sessionId) {
  try {
    console.log(`🔄 Refreshing SSO token for session: ${sessionId}`);

    const response = await fetch('/api/sso-refresh', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
    });

    const data = await response.json();

    if (response.ok && data.success) {
      console.log('✅ SSO token refreshed successfully:', {
        sessionId: sessionId,
        newExpiresAt: new Date(data.expires_at).toISOString(),
        refreshCount: data.refresh_count
      });

      return {
        success: true,
        data: data,
        error: null
      };
    } else {
      console.error('❌ SSO token refresh failed:', data);
      return {
        success: false,
        data: null,
        error: data.error || 'Unknown refresh error'
      };
    }
  } catch (error) {
    console.error('❌ Error refreshing SSO token:', error);
    return {
      success: false,
      data: null,
      error: error.message
    };
  }
}

/**
 * Get current SSO session
 * @returns {Promise<Object|null>} - Current SSO session or null
 */
export async function getCurrentSsoSession() {
  try {
    const response = await fetch('/api/sso-session', {
      method: 'GET',
      credentials: 'include',
    });

    if (response.ok) {
      const data = await response.json();
      return data.session;
    }

    return null;
  } catch (error) {
    console.error('❌ Error getting SSO session:', error);
    return null;
  }
}

/**
 * Monitor SSO session and refresh tokens automatically
 * @param {Function} onTokenRefresh - Callback when token is refreshed
 * @param {Function} onSessionExpired - Callback when session expires
 * @returns {Function} - Cleanup function to stop monitoring
 */
export function monitorSsoSession(onTokenRefresh = null, onSessionExpired = null) {
  let monitoringInterval = null;
  let refreshAttempts = 0;

  const startMonitoring = () => {
    console.log('🔄 Starting SSO session monitoring...');
    
    monitoringInterval = setInterval(async () => {
      try {
        const session = await getCurrentSsoSession();
        
        if (!session) {
          console.log('❌ No SSO session found, stopping monitoring');
          if (onSessionExpired) {
            onSessionExpired('No active session');
          }
          stopMonitoring();
          return;
        }

        const refreshCheck = checkTokenRefreshNeeded(session);
        
        if (refreshCheck.needsRefresh) {
          console.log(`🔄 SSO token refresh needed: ${refreshCheck.reason}`);
          
          // Reset refresh attempts if we have a valid session
          if (refreshCheck.timeUntilExpiry > -300) { // Not expired more than 5 minutes
            refreshAttempts = 0;
          }

          if (refreshAttempts >= MAX_REFRESH_ATTEMPTS) {
            console.error('❌ Maximum refresh attempts reached, stopping monitoring');
            if (onSessionExpired) {
              onSessionExpired('Maximum refresh attempts exceeded');
            }
            stopMonitoring();
            return;
          }

          refreshAttempts++;
          const refreshResult = await refreshSsoToken(session.sessionId || 'unknown');

          if (refreshResult.success) {
            console.log('✅ SSO token refreshed successfully');
            refreshAttempts = 0; // Reset on successful refresh
            if (onTokenRefresh) {
              onTokenRefresh(refreshResult.data);
            }
          } else {
            console.error('❌ SSO token refresh failed:', refreshResult.error);
            if (refreshAttempts >= MAX_REFRESH_ATTEMPTS) {
              if (onSessionExpired) {
                onSessionExpired(`Refresh failed: ${refreshResult.error}`);
              }
              stopMonitoring();
            }
          }
        } else {
          console.log(`🔍 SSO token is valid (expires in ${refreshCheck.timeUntilExpiry}s)`);
          refreshAttempts = 0; // Reset on successful check
        }
      } catch (error) {
        console.error('❌ Error in SSO session monitoring:', error);
      }
    }, 60000); // Check every minute
  };

  const stopMonitoring = () => {
    if (monitoringInterval) {
      console.log('🛑 Stopping SSO session monitoring');
      clearInterval(monitoringInterval);
      monitoringInterval = null;
    }
  };

  // Start monitoring immediately
  startMonitoring();

  // Return cleanup function
  return stopMonitoring;
}

/**
 * Clear SSO session
 * @returns {Promise<boolean>} - Success status
 */
export async function clearSsoSession() {
  try {
    const response = await fetch('/api/sso-session', {
      method: 'DELETE',
      credentials: 'include',
    });

    return response.ok;
  } catch (error) {
    console.error('❌ Error clearing SSO session:', error);
    return false;
  }
}

export default {
  checkTokenRefreshNeeded,
  refreshSsoToken,
  getCurrentSsoSession,
  monitorSsoSession,
  clearSsoSession
};


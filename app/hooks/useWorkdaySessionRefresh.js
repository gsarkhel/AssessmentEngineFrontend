import { useEffect, useRef, useCallback } from 'react';
import { useAuthMethod } from './useAuthMethod';

/**
 * Custom hook for automatic Workday session refresh
 * Monitors session expiration and refreshes before it expires
 * 
 * @param {Object} options - Configuration options
 * @param {number} options.refreshThresholdMinutes - Minutes before expiry to refresh (default: 10)
 * @param {number} options.checkIntervalMinutes - How often to check session status (default: 2)
 * @param {boolean} options.enableLogging - Whether to log refresh events (default: true)
 * @returns {Object} - Refresh status and utilities
 */
export const useWorkdaySessionRefresh = (options = {}) => {
  const {
    refreshThresholdMinutes = 10, // Refresh 10 minutes before expiry
    checkIntervalMinutes = 2, // Check every 2 minutes
    enableLogging = true
  } = options;

  const { isWorkday, isAuthenticated } = useAuthMethod();
  const refreshTimeoutRef = useRef(null);
  const checkIntervalRef = useRef(null);
  const isRefreshingRef = useRef(false);
  const lastRefreshTimeRef = useRef(null);

  /**
   * Refresh Workday session using the refresh API
   */
  const refreshSession = useCallback(async () => {
    // Prevent multiple simultaneous refresh attempts
    if (isRefreshingRef.current) {
      if (enableLogging) console.log('⏳ Workday session refresh already in progress');
      return false;
    }

    // Prevent refreshing too frequently (at least 30 seconds between refreshes)
    if (lastRefreshTimeRef.current) {
      const timeSinceLastRefresh = Date.now() - lastRefreshTimeRef.current;
      if (timeSinceLastRefresh < 30000) {
        if (enableLogging) console.log('⏳ Workday session refresh too soon, skipping');
        return false;
      }
    }

    isRefreshingRef.current = true;
    lastRefreshTimeRef.current = Date.now();

    try {
      if (enableLogging) console.log('🔄 Refreshing Workday session...');

      const response = await fetch('/api/workday/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Session refresh failed');
      }

      if (enableLogging) {
        console.log('✅ Workday session refreshed successfully:', {
          expiresAt: new Date(data.expiresAt).toISOString(),
          timeUntilExpiry: Math.floor(data.timeUntilExpiry / 60) + ' minutes',
          refreshCount: data.refreshCount
        });
      }

      // Schedule next refresh check
      scheduleNextRefresh(data.expiresAt, data.timeUntilExpiry);

      return true;
    } catch (error) {
      if (enableLogging) console.error('❌ Workday session refresh failed:', error);
      
      // If refresh fails, check if session is still valid
      // If not, we might need to redirect to login
      if (error.message?.includes('Session expired') || error.message?.includes('Session not found')) {
        if (enableLogging) console.warn('⚠️ Workday session expired, user may need to re-login');
      }
      
      return false;
    } finally {
      isRefreshingRef.current = false;
    }
  }, [enableLogging]);

  /**
   * Check session status and refresh if needed
   */
  const checkAndRefreshSession = useCallback(async () => {
    // Only check if tab is visible (not hidden)
    if (document.hidden) {
      return;
    }

    // Only check if Workday is active
    if (!isWorkday || !isAuthenticated) {
      return;
    }
    
    // Skip if we're currently refreshing (prevent concurrent refreshes)
    if (isRefreshingRef.current) {
      return;
    }

    try {
      // Fetch current session status
      const response = await fetch('/api/workday/session', {
        method: 'GET',
        credentials: 'include',
      });

      if (!response.ok) {
        if (enableLogging) console.warn('⚠️ Failed to fetch Workday session status');
        return;
      }

      const sessionData = await response.json();

      if (!sessionData.success || !sessionData.session) {
        if (enableLogging) console.warn('⚠️ Workday session not found or invalid');
        return;
      }

      const { expiresAt, isExpired, timeUntilExpiry } = sessionData.session;

      if (isExpired) {
        if (enableLogging) console.warn('⚠️ Workday session has expired');
        // Try to refresh even if expired (might still work)
        await refreshSession();
        return;
      }

      // Check if session expires within threshold
      const timeUntilExpiryMs = timeUntilExpiry * 1000; // Convert to milliseconds
      const refreshThresholdMs = refreshThresholdMinutes * 60 * 1000;

      if (timeUntilExpiryMs <= refreshThresholdMs) {
        if (enableLogging) {
          console.log(`🔄 Workday session expires in ${Math.floor(timeUntilExpiryMs / 60000)} minutes, refreshing...`);
        }
        await refreshSession();
      } else {
        if (enableLogging) {
          console.log(`✅ Workday session valid for ${Math.floor(timeUntilExpiryMs / 60000)} more minutes`);
        }
        // Schedule refresh for when threshold is reached
        scheduleNextRefresh(expiresAt, timeUntilExpiry);
      }
    } catch (error) {
      if (enableLogging) console.error('❌ Error checking Workday session:', error);
    }
  }, [isWorkday, isAuthenticated, refreshThresholdMinutes, enableLogging, refreshSession]);

  /**
   * Schedule next refresh check
   */
  const scheduleNextRefresh = useCallback((expiresAt, timeUntilExpiry) => {
    // Clear existing timeout
    if (refreshTimeoutRef.current) {
      clearTimeout(refreshTimeoutRef.current);
    }

    // Calculate when to refresh (refreshThresholdMinutes before expiry)
    const timeUntilExpiryMs = typeof timeUntilExpiry === 'number' 
      ? timeUntilExpiry * 1000 
      : (new Date(expiresAt).getTime() - Date.now());
    
    const refreshThresholdMs = refreshThresholdMinutes * 60 * 1000;
    const timeUntilRefresh = Math.max(timeUntilExpiryMs - refreshThresholdMs, 0);

    if (timeUntilRefresh > 0) {
      refreshTimeoutRef.current = setTimeout(() => {
        refreshSession();
      }, timeUntilRefresh);

      if (enableLogging) {
        console.log(`⏰ Scheduled Workday session refresh in ${Math.floor(timeUntilRefresh / 60000)} minutes`);
      }
    } else {
      // Refresh immediately if threshold already passed
      refreshSession();
    }
  }, [refreshThresholdMinutes, enableLogging, refreshSession]);

  /**
   * Set up periodic session checks and automatic refresh
   */
  useEffect(() => {
    // Only run for Workday sessions
    if (!isWorkday || !isAuthenticated) {
      return;
    }

    if (enableLogging) {
      console.log('🔍 Starting Workday session refresh monitor');
    }

    // Delay initial check to avoid interfering with initial page load/renders
    const initialCheckTimeout = setTimeout(() => {
      checkAndRefreshSession();
    }, 2000); // Wait 2 seconds after mount

    // Set up periodic checks
    const checkIntervalMs = checkIntervalMinutes * 60 * 1000;
    checkIntervalRef.current = setInterval(() => {
      checkAndRefreshSession();
    }, checkIntervalMs);

    // Cleanup
    return () => {
      clearTimeout(initialCheckTimeout);
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
        refreshTimeoutRef.current = null;
      }
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
        checkIntervalRef.current = null;
      }
    };
  }, [isWorkday, isAuthenticated, checkAndRefreshSession, checkIntervalMinutes, enableLogging]);

  return {
    refreshSession,
    checkAndRefreshSession
  };
};


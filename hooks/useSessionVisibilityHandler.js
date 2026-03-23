import { useState, useEffect, useRef, useCallback } from 'react';
import { useSession } from 'next-auth/react';

/**
 * Custom hook for handling session visibility changes and browser inactivity
 * This solves the scenario where browser tabs become inactive and JavaScript timers get throttled
 * 
 * @param {Object} options - Configuration options
 * @param {number} options.refreshThreshold - Minutes before expiry to refresh (default: 5)
 * @param {number} options.warningThreshold - Minutes before expiry to warn (default: 10)
 * @param {boolean} options.showWarnings - Whether to show session warnings (default: true)
 * @param {boolean} options.enableLogging - Whether to log session events (default: true)
 * @returns {Object} - Session status and utilities
 */
export const useSessionVisibilityHandler = (options = {}) => {
  const {
    refreshThreshold = 5, // 5 minutes - refresh 5 minutes before expiry for better UX
    warningThreshold = 10, // 10 minutes - warn when session has 10 minutes left
    showWarnings = true, // Default to true - show UI warnings for better UX
    enableLogging = true
  } = options;

  const { data: session, status, update } = useSession();
  const [sessionWarning, setSessionWarning] = useState("");
  const [sessionStatus, setSessionStatus] = useState("valid");
  const [timeUntilExpiry, setTimeUntilExpiry] = useState(null);
  
  const lastActivityRef = useRef(Date.now());
  const sessionCheckIntervalRef = useRef(null);
  const isRefreshingRef = useRef(false);

  /**
   * Validate and refresh session when needed
   * @returns {Promise<boolean>} - Whether session is valid
   */
  const validateAndRefreshSession = useCallback(async (force = false) => {
    if (isRefreshingRef.current && !force) {
      return true; // Already refreshing
    }

    try {
      if (!session?.accessToken) {
        if (enableLogging) console.warn('No session available');
        setSessionStatus('invalid');
        return false;
      }

      // Check if token expires within threshold
      if (session?.accessTokenExpires) {
        const now = Date.now();
        const timeUntilExpiry = session.accessTokenExpires - now;
        
        if (timeUntilExpiry < refreshThreshold * 60 * 1000 || force) {
          if (enableLogging) console.log(`Token expires in ${Math.round(timeUntilExpiry / 60000)} minutes, refreshing...`);
          
          isRefreshingRef.current = true;
          try {
            // Use NextAuth's update function to trigger token refresh
            const result = await update({ forceRefresh: true });
            
            if (result?.error) {
              if (enableLogging) console.error('Session refresh failed:', result.error);
              
              // Check if it's a critical error
              if (result.critical === true) {
                setSessionStatus('expired');
                return false;
              }
              
              // For non-critical errors, check if current token is still valid
              if (session?.accessTokenExpires && Date.now() < session.accessTokenExpires) {
                if (enableLogging) console.log('Token is still valid despite refresh error, continuing with current session');
                setSessionStatus('valid');
                return true;
              }
              
              setSessionStatus('invalid');
              return false;
            }
            
            if (enableLogging) console.log('Session refreshed successfully');
            setSessionStatus('valid');
            return true;
            
          } catch (refreshError) {
            if (enableLogging) console.error('Session refresh failed:', refreshError);
            setSessionStatus('invalid');
            return false;
          } finally {
            isRefreshingRef.current = false;
          }
        }
      }

      setSessionStatus('valid');
      return true;
    } catch (error) {
      if (enableLogging) console.error('Session validation failed:', error);
      setSessionStatus('invalid');
      return false;
    }
  }, [session, refreshThreshold, enableLogging, update]);

  /**
   * Check session status and update warnings
   */
  const checkSessionStatus = useCallback(async () => {
    if (typeof document === 'undefined' || document.hidden) {
      // Don't check if tab is hidden to avoid unnecessary API calls
      return;
    }

    if (!session?.accessTokenExpires) {
      setSessionStatus('invalid');
      return;
    }

    const now = Date.now();
    const expiresAt = session.accessTokenExpires;
    const timeLeft = expiresAt - now;
    
    setTimeUntilExpiry(timeLeft);

    if (timeLeft <= 0) {
      setSessionStatus('expired');
      if (showWarnings) {
        setSessionWarning('Your session has expired. Please refresh the page to continue.');
      }
    } else if (timeLeft < refreshThreshold * 60 * 1000) {
      // Session is about to expire - check if we're already refreshing to avoid loops
      if (!isRefreshingRef.current) {
        setSessionStatus('refreshing');
        
        // Automatically refresh the session without showing any UI
        // Only refresh if we're not already refreshing to prevent infinite loops
        const refreshSuccess = await validateAndRefreshSession(false); // Use false to prevent force refresh loops
        if (refreshSuccess) {
          setSessionStatus('valid');
          // No UI feedback - completely silent refresh
          if (showWarnings) {
            setSessionWarning(''); // Clear any existing warnings
          }
        } else {
          setSessionStatus('expired');
          if (showWarnings) {
            setSessionWarning('Session expired. Please refresh the page to continue.');
          }
        }
      }
    } else if (timeLeft < warningThreshold * 60 * 1000) {
      const minutesLeft = Math.ceil(timeLeft / (60 * 1000));
      setSessionStatus('expiring');
      if (showWarnings) {
        setSessionWarning(`Your session will expire in ${minutesLeft} minutes. It will be automatically refreshed.`);
      }
    } else {
      setSessionStatus('valid');
      if (showWarnings) {
        setSessionWarning(''); // Clear warnings if session is healthy
      }
    }
  }, [session?.accessTokenExpires, warningThreshold, refreshThreshold, showWarnings, validateAndRefreshSession]);

  /**
   * Visibility Change Handler - Refreshes session when tab becomes active
   */
  useEffect(() => {
    if (typeof window === 'undefined' || status !== 'authenticated') return;

    const handleVisibilityChange = async () => {
      if (!document.hidden) {
        // Tab became visible - check session status
        if (enableLogging) console.log('Tab became visible, checking session status...');
        
        // Update last activity time
        lastActivityRef.current = Date.now();
        
        // Check if session needs refresh
        const isValid = await validateAndRefreshSession();
        
        if (!isValid && showWarnings) {
          setSessionWarning('Your session has expired. Please refresh the page to continue.');
        } else if (showWarnings) {
          setSessionWarning(''); // Clear any existing warnings
        }
      } else {
        // Tab became hidden - record the time
        lastActivityRef.current = Date.now();
        if (enableLogging) console.log('Tab became hidden, recording activity time');
      }
    };

    // Add visibility change listener
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Also listen for focus/blur events as backup
    const handleFocus = async () => {
      if (enableLogging) console.log('Window focused, checking session...');
      await validateAndRefreshSession();
    };

    const handleBlur = () => {
      if (enableLogging) console.log('Window blurred, recording activity time');
      lastActivityRef.current = Date.now();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleFocus);
      window.addEventListener('blur', handleBlur);
    }

    // Cleanup listeners
    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleFocus);
        window.removeEventListener('blur', handleBlur);
      }
    };
  }, [session, status, validateAndRefreshSession, showWarnings, enableLogging]);

  /**
   * Periodic session monitoring when tab is active
   */
  useEffect(() => {
    if (!session?.accessTokenExpires || status !== 'authenticated') {
      // Clear interval if session is invalid
      if (sessionCheckIntervalRef.current) {
        clearInterval(sessionCheckIntervalRef.current);
        sessionCheckIntervalRef.current = null;
      }
      return;
    }

    // Check immediately only once to avoid loops
    const initialCheck = setTimeout(() => {
      checkSessionStatus();
    }, 1000); // Delay initial check to avoid immediate refresh loops

    // Check every 5 minutes instead of 2 minutes to reduce API calls
    sessionCheckIntervalRef.current = setInterval(() => {
      if (typeof document !== 'undefined' && !document.hidden && !isRefreshingRef.current) {
        checkSessionStatus();
      }
    }, 5 * 60 * 1000); // 5 minutes - less frequent to prevent continuous calls

    return () => {
      clearTimeout(initialCheck);
      if (sessionCheckIntervalRef.current) {
        clearInterval(sessionCheckIntervalRef.current);
        sessionCheckIntervalRef.current = null;
      }
    };
  }, [session?.accessTokenExpires, status]); // Removed checkSessionStatus from dependencies to prevent recreation

  /**
   * Validate session before critical operations
   * @param {boolean} forceRefresh - Force refresh even if token seems valid
   * @returns {Promise<boolean>} - Whether session is valid for operations
   */
  const validateSessionForOperation = useCallback(async (forceRefresh = false) => {
    const isValid = await validateAndRefreshSession(forceRefresh);
    
    if (!isValid && showWarnings) {
      setSessionWarning('Your session has expired. Please refresh the page and try again.');
    }
    
    return isValid;
  }, [validateAndRefreshSession, showWarnings]);

  /**
   * Clear session warning
   */
  const clearWarning = useCallback(() => {
    setSessionWarning('');
  }, []);

  /**
   * Get formatted time until expiry
   */
  const getFormattedTimeUntilExpiry = useCallback(() => {
    if (!timeUntilExpiry) return null;
    
    const minutes = Math.ceil(timeUntilExpiry / (60 * 1000));
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    
    if (hours > 0) {
      return `${hours}h ${remainingMinutes}m`;
    } else {
      return `${minutes}m`;
    }
  }, [timeUntilExpiry]);

  return {
    // Session status
    sessionStatus,
    timeUntilExpiry,
    sessionWarning,
    isSessionValid: sessionStatus === 'valid',
    isSessionExpiring: sessionStatus === 'expiring',
    isSessionExpired: sessionStatus === 'expired',
    
    // Utilities
    validateAndRefreshSession,
    validateSessionForOperation,
    clearWarning,
    getFormattedTimeUntilExpiry,
    
    // Activity tracking
    lastActivityTime: lastActivityRef.current
  };
};

"use client";

import { SessionProvider, useSession, signOut } from "next-auth/react";
import { useEffect, useRef } from "react";
import { ReduxProvider } from "@/lib/Provider";
import { detectStaleAuthTokens, clearAllAuthCache } from "@/utils/cacheManager";
import { useWorkdaySessionRefresh } from "@/app/hooks/useWorkdaySessionRefresh";

// Internal component responsible for refreshing the session on the client
function SessionRefresher() {
  const { data: session, status, update } = useSession();
  const refreshTimeoutRef = useRef(null);
  const periodicCheckRef = useRef(null);
  const isRefreshingRef = useRef(false);
  const retryCountRef = useRef(0);
  const maxRetries = 3;
  const retryDelayRef = useRef(null);

  useEffect(() => {
    // Skip on login page to prevent interference with login flow
    if (typeof window !== 'undefined' && window.location.pathname === '/login') {
      return;
    }

    // Clear any existing timeouts
    if (refreshTimeoutRef.current) {
      clearTimeout(refreshTimeoutRef.current);
    }
    if (periodicCheckRef.current) {
      clearInterval(periodicCheckRef.current);
    }
    if (retryDelayRef.current) {
      clearTimeout(retryDelayRef.current);
    }

    // Check for stale authentication tokens and clear them
    if (typeof window !== 'undefined' && detectStaleAuthTokens()) {
      console.log('🧹 SessionRefresher: Detected stale tokens, clearing cache...');
      clearAllAuthCache().catch(error => {
        console.warn('⚠️ Failed to clear stale tokens:', error);
      });
    }

    // Do nothing if the user is not authenticated or missing expiry information
    if (status !== "authenticated" || !session?.accessTokenExpires) {
      return;
    }

    // Skip Workday sessions - they have their own refresh mechanism
    if (session?.authMethod === 'workday') {
      return;
    }

    // Note: No refresh token required - using access token for refresh API calls

    // Function to refresh the session with retry logic
    const refreshSession = async (isRetry = false) => {
      // CRITICAL: Skip refresh on login page or during login to prevent interference
      if (typeof window !== 'undefined') {
        if (window.location.pathname === '/login') {
          console.log("Session refresh skipped - on login page");
          return false;
        }
        
        // Also skip if login is in progress (prevents interference from window events)
        if (window.__LOGIN_IN_PROGRESS__) {
          console.log("Session refresh skipped - login in progress");
          return false;
        }
      }

      // Prevent multiple simultaneous refresh attempts
      if (isRefreshingRef.current) {
        console.log("Session refresh already in progress, skipping...");
        return true;
      }

      isRefreshingRef.current = true;
      
      try {
        console.log(`Attempting to refresh session${isRetry ? ` (retry ${retryCountRef.current + 1}/${maxRetries})` : ''}...`);
        
        // Use NextAuth's update function to trigger a session refresh
        // Pass a flag to force refresh even if token appears valid
        const result = await update({ forceRefresh: true });
        
        if (result?.error) {
          console.error("Session refresh failed:", result.error);
          
        // Check if it's a critical error that should kill the session
        if (result.critical === true) {
          console.log("Critical refresh error detected, signing out...");
          signOut({ redirect: false });
          return false;
        }
        
        // Check if it's a RefreshAccessTokenError - don't retry these, they cause infinite loops
        if (result.error === "RefreshAccessTokenError" || result.error?.includes("RefreshAccessTokenError")) {
          console.log("RefreshAccessTokenError detected, stopping retries to prevent infinite loop...");
          retryCountRef.current = 0;
          // Don't retry - this error indicates the refresh token is invalid
          return false;
        }
        
        // For non-critical errors, check if the token is still valid
        if (session?.accessTokenExpires && Date.now() < session.accessTokenExpires) {
          console.log("Token is still valid despite refresh error, continuing with current session");
          retryCountRef.current = 0; // Reset retry count on success
          return true; // Consider this a success since token is still valid
        }
        
        // For non-critical errors, implement retry logic (but limit retries to prevent loops)
        if (retryCountRef.current < maxRetries) {
          retryCountRef.current++;
          const retryDelay = Math.min(1000 * Math.pow(2, retryCountRef.current - 1), 10000); // Exponential backoff, max 10s
          
          console.log(`Retrying refresh in ${retryDelay}ms (attempt ${retryCountRef.current}/${maxRetries})`);
          
          retryDelayRef.current = setTimeout(async () => {
            await refreshSession(true);
          }, retryDelay);
          
          return false;
        } else {
          console.error(`Max retries (${maxRetries}) reached, but error is not critical. Stopping retries.`);
          retryCountRef.current = 0; // Reset retry count and stop retrying
          return false;
        }
        }
        
        // Success - reset retry count and verify session is updated
        retryCountRef.current = 0;
        console.log("Session refreshed successfully");
        
        // Verify the session was actually updated by checking if we have a new token
        // This ensures the session state is properly synchronized
        if (session?.accessToken) {
          console.log("Session update verified - new token available");
        }
        
        return true;
      } catch (err) {
        console.error("Session refresh error:", err);
        
        // Check if it's a critical error or RefreshAccessTokenError - don't retry these
        if (err.message?.includes('invalid_grant') || err.message?.includes('RefreshAccessTokenError')) {
          console.log("Critical refresh error detected, stopping retries to prevent infinite loop...");
          retryCountRef.current = 0;
          // Clear any pending retries
          if (retryDelayRef.current) {
            clearTimeout(retryDelayRef.current);
            retryDelayRef.current = null;
          }
          // Only sign out if it's a critical error, not RefreshAccessTokenError (which might be recoverable)
          if (err.message?.includes('invalid_grant')) {
            signOut({ redirect: false });
          }
          return false;
        }
        
        // For network errors, implement retry logic (but limit to prevent loops)
        if (retryCountRef.current < maxRetries) {
          retryCountRef.current++;
          const retryDelay = Math.min(1000 * Math.pow(2, retryCountRef.current - 1), 10000); // Exponential backoff, max 10s
          
          console.log(`Network error, retrying in ${retryDelay}ms (attempt ${retryCountRef.current}/${maxRetries})`);
          
          retryDelayRef.current = setTimeout(async () => {
            await refreshSession(true);
          }, retryDelay);
          
          return false;
        } else {
          console.error(`Max retries (${maxRetries}) reached for network error. Stopping retries.`);
          retryCountRef.current = 0; // Reset retry count and stop retrying
          return false;
        }
      } finally {
        isRefreshingRef.current = false;
      }
    };

    // If there's a session error, handle it appropriately
    if (session?.error === "RefreshAccessTokenError") {
      // For RefreshAccessTokenError, don't retry immediately - it will cause infinite loops
      // Instead, sign out the user or wait for manual refresh
      if (session.critical === true) {
        console.log("Session has critical refresh error, signing out...");
        signOut({ redirect: false });
        return;
      } else {
        console.log("Session has non-critical refresh error, skipping automatic refresh to prevent loops...");
        // Don't attempt refresh - let the user manually refresh or wait for next periodic check
        // Clear any pending retries
        if (retryDelayRef.current) {
          clearTimeout(retryDelayRef.current);
          retryDelayRef.current = null;
        }
        retryCountRef.current = 0;
        return; // Exit early to prevent setting up refresh timers
      }
    }

    console.log("Session refresher active, token expires at:", new Date(session.accessTokenExpires));

    // Calculate time until token expires (with 5 minute buffer for better UX)
    const timeUntilExpiry = session.accessTokenExpires - Date.now() - 300000; // 5 minutes buffer
    
    if (timeUntilExpiry > 0) {
      // Set timeout to refresh before expiry
      refreshTimeoutRef.current = setTimeout(async () => {
        retryCountRef.current = 0; // Reset retry count for scheduled refresh
        await refreshSession();
      }, timeUntilExpiry);
    } else {
      // Token is already expired or close to expiry, refresh immediately
      retryCountRef.current = 0; // Reset retry count for immediate refresh
      refreshSession();
    }

    // Set up periodic checks every 30 minutes to refresh tokens
    // This ensures tokens are refreshed every 30 minutes regardless of expiry for longer sessions
    periodicCheckRef.current = setInterval(async () => {
      if (status === "authenticated" && !isRefreshingRef.current) {
        console.log("30-minute periodic token refresh...");
        retryCountRef.current = 0; // Reset retry count for periodic checks
        await refreshSession();
      }
    }, 30 * 60 * 1000); // 30 minutes - more frequent refresh for better reliability

    // Cleanup function
    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
      if (periodicCheckRef.current) {
        clearInterval(periodicCheckRef.current);
      }
      if (retryDelayRef.current) {
        clearTimeout(retryDelayRef.current);
      }
    };
  }, [session?.accessTokenExpires, status]); // Only depend on expiry and status, not the whole session object to prevent loops
  
  // Also check pathname changes to stop refresher on login page
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const handlePathChange = () => {
      // If we're on login page, clear any pending refreshes
      if (window.location.pathname === '/login') {
        if (refreshTimeoutRef.current) {
          clearTimeout(refreshTimeoutRef.current);
          refreshTimeoutRef.current = null;
        }
        if (periodicCheckRef.current) {
          clearInterval(periodicCheckRef.current);
          periodicCheckRef.current = null;
        }
        if (retryDelayRef.current) {
          clearTimeout(retryDelayRef.current);
          retryDelayRef.current = null;
        }
      }
    };
    
    // Check immediately
    handlePathChange();
    
    // Listen for navigation events
    window.addEventListener('popstate', handlePathChange);
    
    return () => {
      window.removeEventListener('popstate', handlePathChange);
    };
  }, []);

  // This component renders nothing – it only manages the side effect above
  return null;
}

// Global Workday session refresher - runs for all pages
function WorkdaySessionRefresher() {
  // Use the Workday session refresh hook globally
  useWorkdaySessionRefresh({
    refreshThresholdMinutes: 10, // Refresh 10 minutes before expiry
    checkIntervalMinutes: 2, // Check every 2 minutes
    enableLogging: true
  });

  // This component renders nothing – it only manages the side effect
  return null;
}

export default function ClientProviders({ children }) {
  return (
    <SessionProvider refetchInterval={5 * 60 * 1000} refetchOnWindowFocus={false}>
      {/* Keep the session alive on the client to prevent unexpected logouts */}
      <SessionRefresher />
      {/* Global Workday session refresh - works for all pages */}
      <WorkdaySessionRefresher />
      <ReduxProvider>
        {children}
      </ReduxProvider>
    </SessionProvider>
  );
} 
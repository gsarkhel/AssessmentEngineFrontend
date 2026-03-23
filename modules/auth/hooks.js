"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { getMe } from "./api";
import { useRouter } from "next/navigation";
import { getMyProfileApi } from "../user/api";
import { useSession, signOut } from "next-auth/react";
import sessionCache from "../../app/utils/sessionCache";

export const useAuth = () => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const { data: session, status, update } = useSession();
  const lastUserId = useRef();
  const lastToken = useRef();

  useEffect(() => {
    const fetchUser = async () => {
      if (status === "loading") {
        setIsLoading(true);
        return;
      }

      if (status === 'unauthenticated') {
        setIsLoading(false);
        // Clear cache when user is unauthenticated
        sessionCache.clearAll();
        // Don't redirect to login if we're on dashboard - let Workday auth handle it
        if (typeof window !== 'undefined' && window.location.pathname.startsWith('/dashboard')) {
          return;
        }
        router.push('/login');
        return;
      }

      if (session) {
        // Check for token refresh errors
        if (session.error === "RefreshAccessTokenError") {
          console.log("RefreshAccessTokenError detected in auth hooks");
          
          // Check if auto-refresh is currently in progress
          if (typeof window !== 'undefined' && window.autoRefreshInProgress) {
            console.log("Auto-refresh is in progress, ignoring RefreshAccessTokenError to prevent conflicts");
            return; // Don't trigger another refresh
          }
          
          // Check if this error occurred right after an auto-refresh
          // If the session has a recent accessToken, it might be from a successful auto-refresh
          if (session.accessToken && session.accessTokenExpires) {
            const timeUntilExpiry = session.accessTokenExpires - Date.now();
            // If token is still valid (not expired), this might be a false error from auto-refresh
            if (timeUntilExpiry > 0) {
              console.log("Token appears valid despite RefreshAccessTokenError - likely from auto-refresh, ignoring error");
              return; // Don't trigger another refresh
            }
          }
          
          console.error("Token refresh failed, attempting to refresh session");
          
          // Only sign out if it's a critical error
          if (session.critical === true) {
            console.error("Critical refresh error detected, signing out");
            await signOut({ redirect: false });
            // Don't redirect to login if we're on dashboard - let Workday auth handle it
            if (typeof window !== 'undefined' && window.location.pathname.startsWith('/dashboard')) {
              return;
            }
            router.push("/login");
            return;
          }
        }
        
        // For non-critical RefreshAccessTokenError, try to refresh the session with exponential backoff
        if (session.error === "RefreshAccessTokenError" && session.critical !== true) {
          try {
            console.log("Attempting to refresh session for non-critical error...");
            const updateResult = await update();
            
            // Check if the update was successful by looking at the result
            if (updateResult?.error) {
              console.error("Session refresh still failed after update:", updateResult.error);
              // Only sign out if it's a critical error
              if (updateResult.critical === true) {
                await signOut({ redirect: false });
                // Don't redirect to login if we're on dashboard - let Workday auth handle it
                if (typeof window !== 'undefined' && window.location.pathname.startsWith('/dashboard')) {
                  return;
                }
                router.push("/login");
                return;
              }
              // For non-critical errors, just log and continue - don't force logout
              console.log("Non-critical refresh error persists, continuing with current session...");
            } else {
              // If update was successful, continue with normal flow
              console.log("Session refresh successful, continuing...");
            }
          } catch (refreshError) {
            console.error("Failed to refresh session:", refreshError);
            // Only sign out on critical errors, not network issues
            if (refreshError.message?.includes('invalid_grant') || refreshError.message?.includes('unauthorized')) {
              await signOut({ redirect: false });
              // Don't redirect to login if we're on dashboard - let Workday auth handle it
              if (typeof window !== 'undefined' && window.location.pathname.startsWith('/dashboard')) {
                return;
              }
              router.push("/login");
              return;
            }
            // For network errors, just log and continue - don't force logout
            console.log("Network error during refresh, continuing with current session...");
          }
        }

        // Only fetch if user or token changed
        if (
          lastUserId.current !== session.user?.id ||
          lastToken.current !== session.accessToken
        ) {
          lastUserId.current = session.user?.id;
          lastToken.current = session.accessToken;
          
          // Check cache first
          const cachedUser = sessionCache.get(session, 'userProfile');
          if (cachedUser) {
            console.log("Using cached user profile");
            setUser(cachedUser);
            return;
          }
          
          try {
            const data = await getMyProfileApi(session);
            console.trace("user", data);
            const userData = data?.data;
            setUser(userData);
            
            // Cache the user data
            if (userData) {
              sessionCache.set(session, 'userProfile', userData);
            }
          } catch (error) {
            console.error("Error fetching user profile:", error);
            // If it's a 401 error, try to refresh the token first
            if (error.response?.status === 401) {
              console.log("401 error received, attempting to refresh session");
              try {
                await update();
                // Retry the API call with the refreshed token
                const retryData = await getMyProfileApi(session);
                console.log("API call successful after token refresh:", retryData);
                setUser(retryData?.data);
              } catch (refreshError) {
                console.error("Token refresh failed for 401 error:", refreshError);
                await signOut({ redirect: false });
                // Don't redirect to login if we're on dashboard - let Workday auth handle it
                if (typeof window !== 'undefined' && window.location.pathname.startsWith('/dashboard')) {
                  return;
                }
                router.push("/login");
              }
            }
            // If it's a rate limit error, don't retry immediately
            if (error.response?.status === 429) {
              console.warn("Rate limited when fetching user profile");
            }
          }
        }
        setIsLoading(false);
      }
    };

    fetchUser();
  }, [session, status, router, update]);

  return { user, isLoading, session };
};

// Custom hook for automatic token refresh
export const useTokenRefresh = () => {
  const { data: session, update } = useSession();

  const refreshToken = useCallback(async () => {
    try {
      // Force session update which will trigger token refresh in NextAuth
      const result = await update();
      
      if (result?.error) {
        console.error("Token refresh error:", result.error);
        
        // Check if it's a critical error
        if (result.critical === true) {
          console.log("Critical refresh error, session will be terminated");
          return false;
        }
        
        // For non-critical errors, check if current token is still valid
        if (session?.accessTokenExpires && Date.now() < session.accessTokenExpires) {
          console.log("Token is still valid despite refresh error, continuing with current session");
          return true; // Consider this a success since token is still valid
        }
        
        return false;
      }
      
      return true;
    } catch (error) {
      console.error("Token refresh error:", error);
      
      // Check if current token is still valid despite the error
      if (session?.accessTokenExpires && Date.now() < session.accessTokenExpires) {
        console.log("Token is still valid despite refresh error, continuing with current session");
        return true; // Consider this a success since token is still valid
      }
      
      return false;
    }
  }, [update, session]);

  // Automatically refresh the access token a little before it actually expires
  // to avoid sudden log-outs when the user is idle.
  useEffect(() => {
    // Skip Workday sessions - they have their own refresh mechanism
    if (session?.authMethod === 'workday') {
      return;
    }

    // We need both a token and its expiry timestamp to calculate when to refresh.
    if (!session?.accessToken || !session?.accessTokenExpires) return;

    // Refresh 5 minutes before the access token expires for better UX.
    const timeUntilExpiryMs = session.accessTokenExpires - Date.now();
    const refreshInMs = Math.max(timeUntilExpiryMs - 5 * 60 * 1000, 0);

    // If the token is already expired (or will within 5 minutes), refresh immediately.
    if (refreshInMs === 0) {
      console.log("Token expired or expiring soon, refreshing immediately");
      refreshToken();
      return;
    }

    console.log(`Token will be refreshed in ${Math.floor(refreshInMs / 1000)} seconds`);
    const timeout = setTimeout(() => {
      console.log("Scheduled token refresh triggered");
      refreshToken();
    }, refreshInMs);

    // Clear the timeout if the component unmounts or the deps change (e.g. after a
    // successful refresh, when the session object gets new token/expiry values).
    return () => clearTimeout(timeout);
  }, [session?.accessToken, session?.accessTokenExpires, session?.authMethod, refreshToken]);

  // Add periodic refresh as a backup mechanism
  useEffect(() => {
    // Skip Workday sessions - they have their own refresh mechanism
    if (session?.authMethod === 'workday') {
      return;
    }

    // Only set up periodic refresh if we have a valid session
    if (!session?.accessToken || !session?.accessTokenExpires) return;

    // Set up a periodic refresh every 25 minutes as a backup
    // This ensures tokens are refreshed even if the scheduled refresh fails
    const periodicInterval = setInterval(() => {
      console.log("Periodic token refresh triggered (25-minute backup)");
      refreshToken();
    }, 25 * 60 * 1000); // 25 minutes

    return () => clearInterval(periodicInterval);
  }, [session?.accessToken, session?.accessTokenExpires, session?.authMethod, refreshToken]);

  return { refreshToken };
};

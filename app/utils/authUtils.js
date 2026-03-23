import { signOut } from "next-auth/react";
import { clearWorkdayTokens } from "./workdayAuth";
import workdayApiClient from "./workdayApiClient";
import { clearSsoData } from "@/utils/ssoApiClient";
import { store } from "@/store/store";
import { clearAllState } from "@/store/slices/global";

/**
 * Handles logout for both NextAuth and Workday authentication methods
 * @param {Object} options - Logout options
 * @param {boolean} options.redirect - Whether to redirect after logout (default: true)
 * @param {string} options.redirectUrl - URL to redirect to after logout (default: "/login")
 * @param {Function} options.router - Next.js router instance for manual redirects
 */
export const handleLogout = async (options = {}) => {
  const { 
    redirect = true, 
    redirectUrl = "/login", 
    router = null 
  } = options;

  try {
    console.log("Starting logout process...");

    // Clear SSO data from localStorage first
    console.log("Clearing SSO data from localStorage...");
    clearSsoData();

    // Clear Workday tokens (if they exist)
    console.log("Clearing Workday tokens...");
    clearWorkdayTokens();
    workdayApiClient.clearTokens();

    // Clear Redux persisted state
    console.log("Clearing Redux persisted state...");
    if (typeof window !== 'undefined') {
      try {
        // Clear specific localStorage keys used by Redux persist
        const keysToRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('persist:')) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach(key => localStorage.removeItem(key));
        console.log('✅ Redux persisted state cleared from localStorage');
      } catch (error) {
        console.warn('⚠️ Failed to clear Redux persisted state:', error);
      }
    }

    // Clear session storage as well
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.clear();
        console.log('✅ Session storage cleared');
      } catch (error) {
        console.warn('⚠️ Failed to clear session storage:', error);
      }
    }

    // Clear Redux state
    console.log("Clearing Redux state...");
    try {
      store.dispatch(clearAllState());
      console.log('✅ Redux state cleared');
    } catch (error) {
      console.warn('⚠️ Failed to clear Redux state:', error);
    }

    // Then sign out from NextAuth
    console.log("Signing out from NextAuth...");
    await signOut({ 
      redirect: false,
      callbackUrl: redirectUrl
    });

    console.log("Logout completed successfully");

    // Handle redirect
    if (redirect) {
      if (router) {
        // Use Next.js router for client-side navigation
        console.log("Redirecting to:", redirectUrl);
        router.push(redirectUrl);
      } else if (typeof window !== 'undefined') {
        // Fallback to window.location
        console.log("Redirecting to window location:", redirectUrl);
        window.location.href = redirectUrl;
      }
    }

    return { success: true };
  } catch (error) {
    console.error("Logout error:", error);
    
    // Even if there's an error, try to redirect to login
    if (redirect) {
      if (router) {
        console.log("Redirecting to error page:", redirectUrl);

        router.push(redirectUrl);
      } else if (typeof window !== 'undefined') {
        console.log("2 Redirecting to window location:", redirectUrl);

        window.location.href = redirectUrl;
      }
    }

    return { success: false, error: error.message };
  }
};

/**
 * Checks if user is authenticated via either method
 * @returns {Object} Authentication status
 */
export const checkAuthenticationStatus = async () => {
  // Check for Workday authentication
  const workdayAuth = await workdayApiClient.isAuthenticated();
  
  // For NextAuth, we need to check session (this would be called from a component)
  // This is a utility function that can be used in components with useSession
  
  return {
    workdayAuthenticated: workdayAuth,
    hasAnyAuth: workdayAuth, // Will be updated by component calling this
  };
};

/**
 * Gets the current user information from either authentication method
 * @returns {Object|null} User information or null if not authenticated
 */
export const getCurrentUser = async () => {
  // Try to get user from Workday first
  const workdayUser = await workdayApiClient.getStoredTokens();
  
  if (workdayUser) {
    return {
      source: 'workday',
      // Note: Workday user info would need to be fetched from API
      // This is a placeholder - actual implementation would fetch user details
    };
  }
  
  // NextAuth user would be available via useSession hook in components
  return null;
}; 
/**
 * API wrapper with automatic retry on 401 errors
 * Handles session refresh and retries failed requests
 */

import { getApiSession } from '@/app/utils/sessionHelper';

/**
 * Execute an API function with automatic retry on 401 errors
 * @param {Function} apiFunction - The API function to execute
 * @param {Object} session - Current session object
 * @param {Object} authContext - Authentication context (isNextAuth, isWorkday, nextAuthSession, userInfo)
 * @param {...any} args - Arguments to pass to the API function
 * @returns {Promise} - API response or throws error
 */
export async function apiWithRetry(apiFunction, session, authContext, ...args) {
  const { isNextAuth, isWorkday, nextAuthSession, userInfo } = authContext;
  
  try {
    // First attempt with current session
    return await apiFunction(session, ...args);
  } catch (error) {
    // Handle 401 Unauthorized errors
    if (error.response?.status === 401) {
      console.log('🔄 401 error detected, attempting session refresh...');
      
      try {
        // Try to refresh the session
        if (isNextAuth && nextAuthSession) {
          const { update } = await import('next-auth/react');
          await update(); // This will trigger the JWT callback and refresh the token
          console.log('✅ Session refresh attempted, retrying API call...');
          
          // Get refreshed session and retry
          const refreshedSession = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
          if (refreshedSession) {
            return await apiFunction(refreshedSession, ...args);
          }
        }
        
        // If refresh failed or we're using Workday auth
        throw new Error('Session expired. Please refresh the page or log in again.');
      } catch (refreshError) {
        console.error('❌ Session refresh failed:', refreshError);
        throw new Error('Authentication failed. Please refresh the page or log in again.');
      }
    }
    
    // Re-throw non-401 errors
    throw error;
  }
}

/**
 * Create a retry-enabled version of an API function
 * @param {Function} apiFunction - The API function to wrap
 * @returns {Function} - Wrapped function that handles retries
 */
export function createRetryableApi(apiFunction) {
  return async (session, authContext, ...args) => {
    return apiWithRetry(apiFunction, session, authContext, ...args);
  };
}

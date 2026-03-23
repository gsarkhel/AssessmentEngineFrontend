// app/utils/workdaySessionHelper.js

import { getApiSession } from './sessionHelper';

/**
 * Helper function to get API session with proper Workday support
 * This ensures Workday sessions are handled correctly across all dashboard pages
 * 
 * @param {Object} params - Authentication parameters
 * @param {boolean} params.isNextAuth - Is NextAuth being used
 * @param {boolean} params.isWorkday - Is Workday SSO being used
 * @param {Object|null} params.nextAuthSession - NextAuth session object
 * @param {Object|null} params.userInfo - Workday SSO user info object
 * @param {Object|null} params.resilientSession - Resilient session (NextAuth only)
 * @returns {Object|null} - The active session object to be used for APIs
 */
export function getApiSessionWithWorkdaySupport({ 
  isNextAuth, 
  isWorkday, 
  nextAuthSession, 
  userInfo,
  resilientSession = null 
}) {
  // For Workday login, use getApiSession directly (don't rely on resilientSession which only works for NextAuth)
  if (isWorkday) {
    return getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
  }
  
  // For NextAuth login, try resilient session first, then fallback
  return resilientSession || getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
}

/**
 * Validate session for Workday and NextAuth
 * @param {Object} params - Session validation parameters
 * @returns {Promise<Object|null>} - Valid session object or null if invalid
 */
export async function validateSessionForWorkdayAndNextAuth({
  isWorkday,
  isNextAuth,
  nextAuthSession,
  userInfo,
  resilientSession = null,
  isSessionValid = false,
  isSessionExpiring = false,
  resilientRefreshSession = null
}) {
  try {
    // For Workday login, use direct session check
    if (isWorkday) {
      const workdaySession = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
      if (workdaySession && userInfo) {
        // Check if Workday session has access token
        if (workdaySession.accessToken || userInfo.accessToken) {
          return workdaySession;
        }
      }
      console.warn('No valid Workday session found');
      return null;
    }

    // For NextAuth login, use resilient session management
    if (resilientSession && isSessionValid) {
      return resilientSession;
    }

    // If session is expiring, try to refresh it
    if (isSessionExpiring || !isSessionValid) {
      if (resilientRefreshSession) {
        console.log('Session is expiring or invalid, attempting refresh...');
        const refreshSuccess = await resilientRefreshSession(true);
        if (refreshSuccess && resilientSession) {
          return resilientSession;
        }
      }
    }

    // Fallback: get current session
    const currentSession = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    if (!currentSession) {
      console.warn('No valid session found');
      return null;
    }

    return currentSession;
  } catch (error) {
    console.error('Session validation failed:', error);
    
    // For Workday, try to get session directly even if there's an error
    if (isWorkday) {
      const workdaySession = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
      if (workdaySession && userInfo) {
        return workdaySession;
      }
    }
    
    return null;
  }
}


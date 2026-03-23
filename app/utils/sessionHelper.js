// app/utils/sessionHelper.js

/**
 * Decides which session object to use for API calls
 * Supports both NextAuth and Workday SSO authentication
 *
 * @param {object} params
 * @param {boolean} params.isNextAuth - Is NextAuth being used
 * @param {boolean} params.isWorkday - Is Workday SSO being used
 * @param {object|null} params.session - NextAuth session object
 * @param {object|null} params.userInfo - Workday SSO user info object
 * @returns {object|null} - The active session object to be used for APIs
 */
export function getApiSession({ isNextAuth, isWorkday, session, userInfo }) {
    if (isNextAuth && session) {
      return session; // NextAuth session
    }
    if (isWorkday && userInfo) {
      // For Workday, ensure userInfo has accessToken for API calls
      // userInfo from useAuthMethod should already have accessToken, but ensure it's there
      if (!userInfo.accessToken && userInfo.workdayAccessToken) {
        // Fallback to workdayAccessToken if accessToken is not set
        return {
          ...userInfo,
          accessToken: userInfo.workdayAccessToken
        };
      }
      return userInfo; // Workday SSO session (should have accessToken from useAuthMethod)
    }
    return null;
  }
  
  /**
   * Extract access token safely (for logging/debugging)
   *
   * @param {object|null} apiSession - Active session object
   * @returns {string|null} - Access token or null
   */
  export function getAccessToken(apiSession) {
    return apiSession?.accessToken || null;
  }
  
import axios from "axios";

// Get API base URL from environment or use default
const getApiBaseUrl = () => {
  // Check for environment variable first
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    // Development environment
    return process.env.NEXT_PUBLIC_API_BASE_URL //|| "https://assessmentenginedev.mediantlabs.com"|| "https://assessmentengine.mediantlabs.com";
  }
  // Production environment
  return process.env.NEXT_PUBLIC_API_BASE_URL //|| "https://assessmentengine.mediantlabs.com";
};

// Export the base URL for use in other files
export const API_BASE_URL = getApiBaseUrl();

const instance = axios.create({
  baseURL: API_BASE_URL,
});

// Request interceptor - add token from session
instance.interceptors.request.use(async (config) => {
  console.log("🔍 Axios interceptor - URL:", config.url);
  console.log("🔍 Axios interceptor - Existing Authorization:", config.headers.Authorization ? `${config.headers.Authorization.substring(0, 20)}...` : 'None');
  
  // Only add token if not already provided in headers
  if (!config.headers.Authorization) {
    try {
      // Check if we have a Workday session ID cookie to optimize session lookup
      const hasWorkdaySessionCookie = typeof document !== 'undefined' && 
                                       document.cookie.includes('workday_session_id=');
      
      // Priority 1: Try Workday session first (for Workday SSO users)
      // This ensures we get the SSO token if available
      if (hasWorkdaySessionCookie) {
        const workdaySessionResponse = await fetch('/api/workday/session');
        if (workdaySessionResponse.ok) {
          const workdaySessionData = await workdaySessionResponse.json();
          console.log("🔍 Workday session response:", {
            hasAccessToken: !!workdaySessionData.accessToken,
            hasWorkdayAccessToken: !!workdaySessionData.workdayAccessToken,
            tokenType: workdaySessionData.session?.tokenType,
            isSsoToken: workdaySessionData.session?.ssoToken,
            success: workdaySessionData.success
          });
          if (workdaySessionData.accessToken) {
            // CRITICAL: Detect SSO token by format if tokenType is not set correctly
            // SSO tokens from LMS have issuer "https://lms.mediantlabs.com/api/sso-login"  
            // Workday tokens from Okta have issuer "https://wabtec.oktapreview.com/oauth2/default"
            let isSsoTokenByFormat = false;
            const accessToken = workdaySessionData.accessToken;
            
            // Check if token is SSO token by JWT payload format
            if (accessToken && typeof accessToken === 'string' && accessToken.includes('.')) {
              try {
                const tokenParts = accessToken.split('.');
                if (tokenParts.length === 3) {
                  const base64Payload = tokenParts[1];
                  const paddedPayload = base64Payload + '='.repeat((4 - base64Payload.length % 4) % 4);
                  const payloadJson = atob(paddedPayload);
                  const payload = JSON.parse(payloadJson);
                  // SSO tokens have issuer containing "lms.mediantlabs.com" or "sso-login"
                  isSsoTokenByFormat = payload.iss && (
                    payload.iss.includes('lms.mediantlabs.com') || 
                    payload.iss.includes('sso-login')
                  );
                }
              } catch (e) {
                // Ignore JWT parsing errors
              }
            }
            
            // Use SSO token if available (detected by tokenType, ssoToken flag, or format)
            const isSsoToken = workdaySessionData.session?.tokenType === 'sso' || 
                              workdaySessionData.session?.ssoToken === true || 
                              isSsoTokenByFormat;
            
            config.headers.Authorization = `Bearer ${accessToken}`;
            console.log("🔍 Axios interceptor - Added token from Workday session", {
              url: config.url,
              tokenType: workdaySessionData.session?.tokenType || 'workday',
              isSsoToken: isSsoToken,
              detectedByFormat: isSsoTokenByFormat,
              tokenPrefix: accessToken.substring(0, 20) + '...'
            });
            return config;
          } else {
            // If we have a Workday session cookie but no accessToken, SSO login hasn't completed yet
            console.warn("⚠️ Axios interceptor - Workday session has no accessToken (SSO login may not have completed yet)", {
              url: config.url
            });
            // Don't try NextAuth as fallback for Workday users - return without authorization
            return config;
          }
        } else {
          console.warn("⚠️ Axios interceptor - Workday session fetch failed:", workdaySessionResponse.status);
        }
      }
      
      // Priority 2: Try NextAuth (for NextAuth users or as fallback)
      // Only try NextAuth if we don't have a Workday session cookie
      // This optimization prevents unnecessary NextAuth calls for Workday users
      if (!hasWorkdaySessionCookie) {
        const nextAuthModule = await import("next-auth/react");
        const { getSession } = nextAuthModule;
        
        if (typeof getSession === 'function') {
          const session = await getSession();
          if (session?.accessToken) {
            config.headers.Authorization = `Bearer ${session.accessToken}`;
            console.log("🔍 Axios interceptor - Added token from NextAuth session", {
              url: config.url
            });
            return config;
          }
        }
      }
      
      // Priority 3: Fallback - try Workday session even without cookie (in case cookie check failed)
      if (!hasWorkdaySessionCookie) {
        const workdaySessionResponse = await fetch('/api/workday/session');
        if (workdaySessionResponse.ok) {
          const workdaySessionData = await workdaySessionResponse.json();
          if (workdaySessionData.accessToken) {
            config.headers.Authorization = `Bearer ${workdaySessionData.accessToken}`;
            // CRITICAL: Detect SSO token by format if tokenType is not set correctly
            let isSsoTokenByFormat = false;
            const accessToken = workdaySessionData.accessToken;
            if (accessToken && typeof accessToken === 'string' && accessToken.includes('.')) {
              try {
                const tokenParts = accessToken.split('.');
                if (tokenParts.length === 3) {
                  const base64Payload = tokenParts[1];
                  const paddedPayload = base64Payload + '='.repeat((4 - base64Payload.length % 4) % 4);
                  const payloadJson = atob(paddedPayload);
                  const payload = JSON.parse(payloadJson);
                  isSsoTokenByFormat = payload.iss && (
                    payload.iss.includes('lms.mediantlabs.com') || 
                    payload.iss.includes('sso-login')
                  );
                }
              } catch (e) {
                // Ignore JWT parsing errors
              }
            }
            const isSsoToken = workdaySessionData.session?.tokenType === 'sso' || 
                              workdaySessionData.session?.ssoToken === true || 
                              isSsoTokenByFormat;
            
            console.log("🔍 Axios interceptor - Added token from Workday session (fallback)", {
              url: config.url,
              tokenType: workdaySessionData.session?.tokenType || 'workday',
              isSsoToken: isSsoToken,
              detectedByFormat: isSsoTokenByFormat,
              tokenPrefix: accessToken.substring(0, 20) + '...'
            });
            return config;
          }
        }
      }
    } catch (error) {
      console.warn("Session not available for request interceptor:", error);
    }
  } else {
    console.log("🔍 Axios interceptor - Using existing Authorization header");
  }
  return config;
});

// Response interceptor - handle token refresh on 401 errors
instance.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // If the error is 401 and we haven't already tried to refresh
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        // Try to refresh the session using NextAuth
        // This will trigger the JWT callback which handles token refresh
        const nextAuthModule = await import("next-auth/react");
        const { update, getSession } = nextAuthModule;
        
        // Check if update function is available
        if (typeof update === 'function') {
          await update();                // forces JWT callback -> refreshAccessToken()
        } else {
          console.warn("NextAuth update function not available, trying direct session refresh");
        }
        
        const freshSession = await getSession();
        
        if (freshSession?.accessToken) {
          // Update the original request with the new token
          originalRequest.headers.Authorization = `Bearer ${freshSession.accessToken}`;
          return instance(originalRequest);
        }
      } catch (refreshError) {
        console.error("Token refresh failed:", refreshError);
        // Don't redirect to login if we're on dashboard - let Workday auth handle it
        if (typeof window !== "undefined" && !window.location.pathname.startsWith('/dashboard')) {
          window.location.href = "/login";
        }
      }
    }

    return Promise.reject(error);
  }
);

export default instance;

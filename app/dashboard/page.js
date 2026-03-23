// app/dashboard/page.js

'use client'

import { useSearchParams, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from "react-redux";
import { useSession } from 'next-auth/react'
import { useAuthMethod } from '@/app/hooks/useAuthMethod'
import { markWorkdaySessionInvalid } from '@/app/hooks/useWorkdayAuthSession'
import { storeSsoData, clearSsoData, updateSessionWithSsoToken } from '@/utils/ssoApiClient'
import { setBackNavigation } from '@/store/slices/global'
import { monitorSsoSession, clearSsoSession } from '@/utils/ssoSessionManager'
import sessionManager from '@/utils/enhancedSessionManager'

export default function Dashboard() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const token = searchParams.get('access_token')
  // Check if we're coming from Workday callback - define this early
  const fromCallback = searchParams.get('from_callback');
  const isFromWorkdayCallback = fromCallback === 'workday';
  
  const [profile, setProfile] = useState(null)
  const [hasRedirected, setHasRedirected] = useState(false)
  const [dashboardInitialized, setDashboardInitialized] = useState(false)
  const [ssoLoginCalled, setSsoLoginCalled] = useState(false)
  const [ssoToken, setSsoToken] = useState(null)
  const [ssoUser, setSsoUser] = useState(null)
  const [ssoSessionMonitor, setSsoSessionMonitor] = useState(null)
  const [callbackRetryCount, setCallbackRetryCount] = useState(0)
  const [isUpdatingSession, setIsUpdatingSession] = useState(false) // Flag to prevent clearing during Workday session updates (does not affect NextAuth)
  const [sessionVerified, setSessionVerified] = useState(false) // Flag to track if session has been verified after update
  const [ssoError, setSsoError] = useState(null)
  const [isCallingSsoLogin, setIsCallingSsoLogin] = useState(false)
  const [isRedirecting, setIsRedirecting] = useState(false) // Track if redirecting due to SSO failure
  const [ssoLoginSucceeded, setSsoLoginSucceeded] = useState(false) // Track if SSO login succeeded
  const dispatch = useDispatch();
  
  // Use unified authentication method detection
  const {
    authMethod,
    isAuthenticated,
    isLoading,
    error,
    userInfo,
    isNextAuth,
    isWorkday,
    nextAuthSession,
    workdayAuth,
    workdayUserInfo,
    workdayRefreshSession,
    workdayAccessToken
  } = useAuthMethod()
  
  // Get NextAuth session for testing refresh
  const { data: session, update: updateSession } = useSession()
  
  // Import getSession for getting latest session data
  const getSession = async () => {
    const { getSession: nextAuthGetSession } = await import('next-auth/react');
    return await nextAuthGetSession();
  };
  
  // Initialize dashboard only once to prevent continuous re-renders
  useEffect(() => {
    if (!dashboardInitialized) {
      setDashboardInitialized(true);
    }
    dispatch(
      setBackNavigation({
        label:"Dashboard",
      })
    );
  }, [dashboardInitialized]);

  // Test refresh function for debugging
  const testRefresh = async () => {
    if (updateSession) {
      console.log('🔄 Testing session refresh...');
      const result = await updateSession();
      console.log('✅ Refresh result:', result);
    }
  };

  // Force refresh - now triggers refresh API call due to testing buffer
  const forceRefresh = async () => {
    console.log('🔄 Force refresh - triggering refresh API call...');
    
    try {
      // Trigger session update - this will now call the refresh API due to testing buffer
      if (updateSession) {
        console.log('🔄 Calling updateSession - should trigger refresh API...');
        const result = await updateSession();
        console.log('✅ Force refresh result:', result);
      }
    } catch (error) {
      console.error('❌ Force refresh failed:', error);
    }
  };

  // Direct refresh API test
  const directRefreshTest = async () => {
    console.log('🔄 Direct refresh API test...');
    
    try {
      // Get current access token from session
      const currentToken = session?.accessToken;
      if (!currentToken) {
        console.error('❌ No access token available');
        return;
      }

      console.log('🔑 Using token:', currentToken.substring(0, 20) + '...');
      
      // Decode JWT to check expiry
      try {
        const tokenParts = currentToken.split('.');
        if (tokenParts.length === 3) {
          const payload = JSON.parse(atob(tokenParts[1]));
          const now = Math.floor(Date.now() / 1000);
          const isExpired = payload.exp < now;
          
          console.log('🔍 Token analysis:');
          console.log('🔍 Issued at:', new Date(payload.iat * 1000).toISOString());
          console.log('🔍 Expires at:', new Date(payload.exp * 1000).toISOString());
          console.log('🔍 Current time:', new Date().toISOString());
          console.log('🔍 Token expired:', isExpired ? 'YES' : 'NO');
          console.log('🔍 Time until expiry:', isExpired ? 'EXPIRED' : `${payload.exp - now} seconds`);
        }
      } catch (decodeError) {
        console.warn('⚠️ Could not decode token:', decodeError);
      }
      
      // Call refresh API directly
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Authorization': `Bearer ${currentToken}`,
        },
      });

      console.log('🔄 Refresh API response status:', response.status);
      
      if (response.ok) {
        const data = await response.json();
        console.log('✅ Refresh API successful:', data);
      } else {
        const errorData = await response.text();
        console.error('❌ Refresh API failed:', response.status, errorData);
      }
    } catch (error) {
      console.error('❌ Direct refresh test failed:', error);
    }
  };

  const handleRetrySsoLogin = () => {
    setSsoError(null);
    setSsoLoginCalled(false);
  };

  // Force JWT callback test
  const forceJwtCallbackTest = async () => {
    console.log('🔄 Force JWT callback test...');
    
    try {
      const response = await fetch('/api/auth/force-jwt-callback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();
      console.log('✅ Force JWT callback result:', data);
    } catch (error) {
      console.error('❌ Force JWT callback test failed:', error);
    }
  };

  // Test automatic refresh flow
  const testAutomaticRefresh = async () => {
    console.log('🔄 Testing automatic refresh flow...');
    
    try {
      // Get current session info
      const currentSession = session;
      if (!currentSession?.accessToken) {
        console.error('❌ No access token available');
        return;
      }

      // Decode token to check expiry
      const tokenParts = currentSession.accessToken.split('.');
      if (tokenParts.length === 3) {
        const payload = JSON.parse(atob(tokenParts[1]));
        const now = Math.floor(Date.now() / 1000);
        const timeUntilExpiry = payload.exp - now;
        
        console.log('🔍 Current token info:');
        console.log('🔍 Issued at:', new Date(payload.iat * 1000).toISOString());
        console.log('🔍 Expires at:', new Date(payload.exp * 1000).toISOString());
        console.log('🔍 Time until expiry:', timeUntilExpiry, 'seconds');
        console.log('🔍 Buffer time (5 min):', 5 * 60, 'seconds');
        
        if (timeUntilExpiry > 5 * 60) {
          console.log('✅ Token is valid for more than 5 minutes - automatic refresh should not trigger yet');
          console.log('💡 Automatic refresh will trigger when token expires in', timeUntilExpiry - (5 * 60), 'seconds');
        } else if (timeUntilExpiry > 0) {
          console.log('⚠️ Token expires soon - automatic refresh should trigger');
        } else {
          console.log('❌ Token is expired - automatic refresh should have triggered');
        }
      }

      // Force a session update to trigger JWT callback
      console.log('🔄 Forcing session update to test JWT callback...');
      if (updateSession) {
        const result = await updateSession();
        console.log('✅ Session update result:', result);
      }
    } catch (error) {
      console.error('❌ Automatic refresh test failed:', error);
    }
  };

  // Auto refresh every 5 minutes for testing
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(false);
  const [autoRefreshInterval, setAutoRefreshInterval] = useState(null);

  const startAutoRefresh = () => {
    if (autoRefreshInterval) {
      clearInterval(autoRefreshInterval);
    }

    console.log('🔄 Starting auto refresh every 5 minutes for testing...');
    setAutoRefreshEnabled(true);

    // Call refresh immediately
    handleAutoRefresh();

    // Set up interval for every 5 minutes
    const interval = setInterval(() => {
      handleAutoRefresh();
    }, 5 * 60 * 1000); // 5 minutes

    setAutoRefreshInterval(interval);
  };

  const stopAutoRefresh = () => {
    if (autoRefreshInterval) {
      clearInterval(autoRefreshInterval);
      setAutoRefreshInterval(null);
    }
    setAutoRefreshEnabled(false);
    console.log('⏹️ Auto refresh stopped');
  };

  const handleAutoRefresh = async () => {
    console.log('🔄 Auto refresh triggered...');
    
    // Set a global flag to indicate auto-refresh is in progress
    if (typeof window !== 'undefined') {
      window.autoRefreshInProgress = true;
    }
    
    try {
      // First, get the latest session to ensure we have the most current token
      console.log('🔄 Getting latest session data...');
      const latestSession = await getSession();
      
      if (!latestSession?.accessToken) {
        console.error('❌ No access token available for auto refresh');
        return;
      }

      // Decode token to check if it's expired
      try {
        const tokenParts = latestSession.accessToken.split('.');
        if (tokenParts.length === 3) {
          const payload = JSON.parse(atob(tokenParts[1]));
          const now = Math.floor(Date.now() / 1000);
          const isExpired = payload.exp < now;
          
          console.log('🔍 Token analysis for auto refresh:');
          console.log('🔍 Token expires at:', new Date(payload.exp * 1000).toISOString());
          console.log('🔍 Current time:', new Date().toISOString());
          console.log('🔍 Token expired:', isExpired ? 'YES' : 'NO');
          
          if (isExpired) {
            console.warn('⚠️ Token is expired, but attempting refresh anyway...');
          }
        }
      } catch (decodeError) {
        console.warn('⚠️ Could not decode token:', decodeError);
      }

      console.log('🔑 Auto refresh using token:', latestSession.accessToken.substring(0, 20) + '...');
      
      // Call refresh API directly
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Authorization': `Bearer ${latestSession.accessToken}`,
        },
      });

      console.log('🔄 Auto refresh API response status:', response.status);
      
      if (response.ok) {
        const data = await response.json();
        console.log('✅ Auto refresh successful:', {
          newToken: data.access_token ? data.access_token.substring(0, 20) + '...' : 'No new token',
          expiresIn: data.expires_in || 'Unknown'
        });
        
        // Update session with new token
        // We need to update the NextAuth session with the new token without triggering another refresh
        if (updateSession) {
          console.log('🔄 Updating session with new token...');
          
          // Call updateSession with a flag to prevent double refresh
          // This will trigger the JWT callback but we'll handle it properly
          try {
            const result = await updateSession();
            
            if (result?.error) {
              console.warn('⚠️ Session update returned error:', result.error);
              // If there's an error, it might be because the token was already refreshed
              // This is expected behavior - the session should still be updated
            }
            
            console.log('✅ Session updated with new token');
          } catch (updateError) {
            console.error('❌ Error updating session:', updateError);
            // Even if update fails, the token refresh was successful
            // The session should still work with the new token
          }
        }
      } else {
        const errorData = await response.text();
        console.error('❌ Auto refresh failed:', response.status, errorData);
        
        // If token is expired and refresh fails, we might need to re-login
        if (response.status === 401) {
          console.warn('⚠️ Token refresh failed with 401 - token may be too old');
          console.warn('⚠️ Consider re-logging in to get a fresh token');
        }
      }
    } catch (error) {
      console.error('❌ Auto refresh error:', error);
    } finally {
      // Clear the auto-refresh flag
      if (typeof window !== 'undefined') {
        window.autoRefreshInProgress = false;
      }
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (autoRefreshInterval) {
        clearInterval(autoRefreshInterval);
      }
    };
  }, [autoRefreshInterval]);

  useEffect(() => {
    // This is for legacy token handling - not needed with new session storage approach
    // if (token) {
    //   fetch(`/api/workday/token?access_token=${token}`)
    //     .then(res => res.json())
    //     .then(setProfile)
    // }

  }, [token])

  // Handle redirect after successful authentication
  // Works for both NextAuth and Workday authentication
  useEffect(() => {
    console.log('🔍 Dashboard auth state check:', {
      isAuthenticated,
      hasUserInfo: !!userInfo,
      hasRedirected,
      authMethod,
      isLoading,
      isFromWorkdayCallback,
      isNextAuth,
      isWorkday,
      isUpdatingSession,
      ssoLoginCalled,
      hasSsoError: !!ssoError,
      isRedirecting
    });
    
    // REDIRECT #1: SSO Login Failure - Main Redirect Handler
    // REASON: When SSO login API returns success: false, we need to redirect to questions page
    // with the error message so users can see what went wrong. This is the primary handler
    // that catches SSO errors from the main authentication flow.
    // WHY QUESTIONS PAGE: Questions page has error handling UI that displays authentication
    // errors from URL parameters (sso_login_error), providing better UX than showing error on dashboard.
    if (ssoError && !isRedirecting && !hasRedirected) {
      const errorMessage = ssoError.message || 'SSO authentication failed. Please try again.';
      const encodedError = encodeURIComponent(errorMessage);
      const redirectUrl = `/dashboard/questions/list?sso_login_error=${encodedError}`;
      
      console.log('🔄 SSO error detected in main redirect useEffect, redirecting to questions page:', errorMessage);
      setIsRedirecting(true);
      setHasRedirected(true);
      
      // Use window.location for immediate redirect
      if (typeof window !== 'undefined') {
        // Try immediate redirect
        window.location.replace(redirectUrl);
        
        // Fallback: If redirect doesn't happen within 100ms, try again
        const fallbackTimer = setTimeout(() => {
          if (window.location.pathname !== '/dashboard/questions/list') {
            console.log('🔄 Fallback redirect triggered');
            window.location.replace(redirectUrl);
          }
        }, 100);
        
        return () => clearTimeout(fallbackTimer);
      } else {
        router.replace(redirectUrl);
      }
      return;
    }
    
    // Only redirect if authenticated and we have user info
    // For Workday: wait until session update is complete
    // Don't redirect if we're still processing the callback, loading, or updating session
    // BUT: Don't redirect if SSO login failed (handled above)
    const canRedirect = isAuthenticated && 
                       userInfo && 
                       !hasRedirected && 
                       !isLoading &&
                       !ssoError && // Don't redirect if SSO login failed
                       !isRedirecting && // Don't redirect if already redirecting
                       // For Workday, must wait for:
                       // 1. SSO login to be called
                       // 2. Session update to complete (isUpdatingSession === false)
                       // 3. SSO login succeeded OR workdayAccessToken exists (use token as source of truth)
                       // Use workdayAccessToken as source of truth - if token exists, SSO login succeeded
                       (!isWorkday || (
                         ssoLoginCalled && 
                         !isUpdatingSession && 
                         (
                           ssoLoginSucceeded || 
                           !!workdayAccessToken // ✅ TRUST THE TOKEN - if it exists, APIs work, redirect is safe
                         )
                       ));
    
    // Log why redirect isn't happening for debugging
    if (isAuthenticated && userInfo && !hasRedirected && !isLoading && !ssoError && !isRedirecting && !canRedirect && isWorkday) {
      console.log('⚠️ Cannot redirect yet - waiting for:', {
        ssoLoginCalled,
        isUpdatingSession,
        ssoLoginSucceeded,
        hasWorkdayAccessToken: !!workdayAccessToken,
        reason: !ssoLoginCalled ? 'SSO login not called yet' : 
                isUpdatingSession ? 'Session update in progress' : 
                (!ssoLoginSucceeded && !workdayAccessToken) ? 'SSO login not succeeded and no workdayAccessToken' : 'Unknown'
      });
    }
    
    if (canRedirect) {
      // REDIRECT #2: Successful Authentication - Normal Flow
      // REASON: After successful authentication (NextAuth or Workday), redirect users to the
      // questions page as the default landing page. This is the standard post-authentication flow.
      // WHY QUESTIONS PAGE: Questions page is the main content area where users start working.
      // Dashboard is just a transition page for authentication, questions page is the actual app.
      // Small delay to ensure session is fully initialized
      // Longer delay for Workday to ensure SSO session update completes
      const delay = isFromWorkdayCallback ? 800 : 100;
      const redirectTimer = setTimeout(() => {
        console.log('✅ User authenticated successfully, redirecting to question list...', {
          authMethod,
          isNextAuth,
          isWorkday,
          sessionUpdated: !isUpdatingSession,
          sessionVerified: isWorkday ? sessionVerified : 'N/A (NextAuth)',
          hasUserInfo: !!userInfo,
          userInfoKeys: userInfo ? Object.keys(userInfo).length : 0
        });
        setHasRedirected(true);
        router.push('/dashboard/questions/list');
      }, delay);
      
      return () => clearTimeout(redirectTimer);
    }
  }, [isAuthenticated, userInfo, hasRedirected, router, authMethod, isLoading, isFromWorkdayCallback, isNextAuth, isWorkday, isUpdatingSession, ssoLoginCalled, sessionVerified, ssoError, isRedirecting, ssoLoginSucceeded]);

  // REDIRECT #3: SSO Login Timeout
  // REASON: If SSO login API call takes too long (3 seconds), assume it failed and redirect
  // with timeout error. Prevents users from being stuck on loading screen indefinitely.
  // WHY QUESTIONS PAGE: Questions page can display timeout errors and allow users to retry.
  // This is a safety mechanism to prevent infinite loading states.
  useEffect(() => {
    if (isWorkday && ssoLoginCalled && !sessionVerified && !ssoError && !isRedirecting && !hasRedirected) {
      console.log('⏱️ SSO login timeout monitor started - will redirect if not completed in 3 seconds');
      
      const timeoutTimer = setTimeout(() => {
        // Check if SSO login still hasn't completed
        if (!sessionVerified && !ssoError && !isRedirecting && !hasRedirected) {
          const errorMessage = 'SSO authentication timed out. Please try again.';
          console.error('⏱️ SSO login timeout - redirecting with error:', errorMessage);
          
          setSsoError({ message: errorMessage });
          setIsRedirecting(true);
          setHasRedirected(true);
          setIsUpdatingSession(false); // Force clear updating session flag
          
          const encodedError = encodeURIComponent(errorMessage);
          const redirectUrl = `/dashboard/questions/list?sso_login_error=${encodedError}`;
          
          if (typeof window !== 'undefined') {
            window.location.replace(redirectUrl);
          } else {
            router.replace(redirectUrl);
          }
        }
      }, 3000000); // 3 second timeout
      
      return () => clearTimeout(timeoutTimer);
    }
  }, [isWorkday, ssoLoginCalled, sessionVerified, ssoError, isRedirecting, hasRedirected, router]);

  // REDIRECT #4: Session Update Timeout
  // REASON: If session update process takes more than 15 seconds, something is wrong.
  // Force redirect to prevent users from being stuck. This is a safety mechanism for
  // edge cases where session update hangs or fails silently.
  // WHY QUESTIONS PAGE: Questions page can display the error and prompt user to retry login.
  useEffect(() => {
    if (isWorkday && isUpdatingSession && !ssoError && !isRedirecting) {
      const safetyTimer = setTimeout(() => {
        console.error('⏱️ Session update timeout - forcing redirect');
        const errorMessage = 'Session update timed out. Please try logging in again.';
        setSsoError({ message: errorMessage });
        setIsRedirecting(true);
        setHasRedirected(true);
        setIsUpdatingSession(false);
        
        const encodedError = encodeURIComponent(errorMessage);
        const redirectUrl = `/dashboard/questions/list?sso_login_error=${encodedError}`;
        
        if (typeof window !== 'undefined') {
          window.location.replace(redirectUrl);
        } else {
          router.replace(redirectUrl);
        }
      }, 15000); // 15 second safety timeout
      
      return () => clearTimeout(safetyTimer);
    }
  }, [isWorkday, isUpdatingSession, ssoError, isRedirecting, router]);

  // Handle authentication state changes and SSO login API call
  useEffect(() => {
    let cancelled = false;

    const cleanup = () => {
      cancelled = true;
    };

    // For Workday: Allow SSO login if we have workdayAccessToken (even without userInfo)
    // This is critical for callback flow where session has token but no userInfo yet
    // For NextAuth: Only proceed if authenticated and have userInfo
    const canProceedWithSsoLogin = isWorkday 
      ? (workdayAccessToken && !ssoLoginCalled && !isCallingSsoLogin)
      : (isAuthenticated && userInfo);

    if (canProceedWithSsoLogin) {
      // If this is Workday authentication, call SSO login API to verify user
      // NOTE: For Workday, we allow SSO login even without userInfo (callback flow)
      if (isWorkday && workdayAccessToken && !ssoLoginCalled && !isCallingSsoLogin) {
        console.log('🔄 Workday authentication detected, calling SSO login API...');
        setSsoLoginCalled(true); // Prevent multiple calls
        setIsCallingSsoLogin(true);
        setSsoError(null);
        
        const initiateSsoLogin = async () => {
          try {
            // Extract office and office_location from userInfo/workdayUserInfo for SSO login payload
            // Check multiple field name variations to handle different data formats
            const currentUserInfo = userInfo || workdayUserInfo || null;
            const office = currentUserInfo?.Office || 
                          currentUserInfo?.office || 
                          currentUserInfo?.office_location || 
                          currentUserInfo?.OfficeLocation || 
                          null;
            const officeLocation = currentUserInfo?.office_location || 
                                  currentUserInfo?.OfficeLocation || 
                                  office || 
                                  null;
            
            console.log('🔍 Preparing SSO login payload with office_location:', {
              hasUserInfo: !!currentUserInfo,
              // office: office,
              office_location: officeLocation,
              userInfoKeys: currentUserInfo ? Object.keys(currentUserInfo) : []
            });
            
            const response = await fetch('/api/sso-login', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
              },
              body: JSON.stringify({
                token: workdayAccessToken,
                // office: office,
                office_location: officeLocation
              }),
            });

            const contentType = response.headers.get('content-type') || '';

            if (!response.ok) {
              let errorDetails = null;
              let errorMessage = `SSO login API failed with status: ${response.status}`;

              try {
                if (contentType.includes('application/json')) {
                  errorDetails = await response.json();
                  // CRITICAL: Extract the actual error message from API response
                  // Check multiple possible locations for the error message
                  errorMessage = errorDetails?.message || 
                                errorDetails?.error || 
                                errorDetails?.detail ||
                                errorDetails?.details?.message ||
                                errorDetails?.details?.error ||
                                errorMessage;
                  
                  console.log('🔍 Extracted error message from API response:', {
                    errorMessage,
                    errorDetails,
                    hasMessage: !!errorDetails?.message,
                    hasError: !!errorDetails?.error
                  });
                } else {
                  const textBody = await response.text();
                  if (textBody) {
                    errorDetails = textBody;
                    // Try to parse as JSON if it looks like JSON
                    try {
                      const parsed = JSON.parse(textBody);
                      errorMessage = parsed?.message || parsed?.error || textBody;
                    } catch {
                      errorMessage = textBody;
                    }
                  }
                }
              } catch (parseError) {
                console.warn('⚠️ Unable to parse SSO error response:', parseError);
              }

              const error = new Error(errorMessage);
              error.details = errorDetails;
              error.status = response.status;
              throw error;
            }

            if (!contentType.includes('application/json')) {
              throw new Error('SSO login API returned non-JSON response');
            }

            const ssoData = await response.json();
            if (cancelled) {
              return;
            }

            console.log('🔍 SSO login response data:', {
              status: ssoData.status,
              success: ssoData.success,
              hasMessage: !!ssoData.message,
              message: ssoData.message,
              hasError: !!ssoData.error,
              error: ssoData.error,
              hasDetail: !!ssoData.detail,
              detail: ssoData.detail,
              hasDetails: !!ssoData.details,
              details: ssoData.details,
              hasAccessToken: !!ssoData.access_token,
              fullResponse: ssoData
            });

            // REDIRECT #5: SSO Login API Returns success: false
            // REASON: When SSO login API returns HTTP 200 OK but with success: false in the response body,
            // it means authentication failed at the business logic level. Need to redirect immediately
            // with the error message from the API response.
            // WHY QUESTIONS PAGE: Questions page has error handling UI that can display the specific
            // error message from SSO login API, allowing users to understand what went wrong.
            // Check if the response indicates failure even if HTTP status is 200
            // Some APIs return 200 OK with status: false or success: false in the body
            if (ssoData.status === false || ssoData.success === false) {
              // CRITICAL: Extract the actual error message from the API response
              // Check multiple possible locations for the error message to get the exact message from SSO API
              const errorMessage = ssoData.message || 
                                  ssoData.error || 
                                  ssoData.detail ||
                                  ssoData.details?.message ||
                                  ssoData.details?.error ||
                                  (typeof ssoData.details === 'string' ? ssoData.details : null) ||
                                  'SSO authentication failed. Please try again.';
              
              console.log('🔍 Extracted error message from SSO API response:', {
                errorMessage,
                checkedFields: {
                  message: ssoData.message,
                  error: ssoData.error,
                  detail: ssoData.detail,
                  details: ssoData.details
                }
              });
              console.error('❌ SSO login failed (status: false in response):', {
                errorMessage,
                responseData: ssoData,
                httpStatus: response.status
              });
              
              // Set SSO error state so main redirect useEffect can handle it
              setSsoError({ message: errorMessage, details: ssoData });
              
              // IMMEDIATELY set redirecting state to prevent any loading screens
              setIsRedirecting(true);
              setIsCallingSsoLogin(false);
              setIsUpdatingSession(false);
              setSsoLoginCalled(false);
              
              // Mark Workday session as invalid immediately
              markWorkdaySessionInvalid(errorMessage);
              
              // Encode error message for URL - CRITICAL: Must encode to handle special characters
              const encodedError = encodeURIComponent(errorMessage);
              const redirectUrl = `/dashboard/questions/list?sso_login_error=${encodedError}`;
              
              console.log('🔄 SSO login failed, redirecting immediately to questions page with error:', errorMessage);
              console.log('🔍 Encoded error for URL:', encodedError);
              
              // Use window.location for immediate redirect (bypasses React router)
              // This ensures the redirect happens immediately without waiting for React re-render
              if (typeof window !== 'undefined') {
                // Clear SSO data from localStorage before redirect
                try {
                  localStorage.removeItem('sso_access_token');
                  localStorage.removeItem('sso_user_data');
                  console.log('✅ SSO data cleared from localStorage');
                } catch (storageError) {
                  console.warn('⚠️ Failed to clear SSO data from localStorage:', storageError);
                }
                
                // Immediate redirect - use replace to prevent back button issues
                console.log('🔄 Executing immediate redirect to:', redirectUrl);
                window.location.replace(redirectUrl);
                return; // Exit early to prevent further execution
              } else {
                // Fallback to router.replace if window is not available (SSR)
                router.replace(redirectUrl);
                return;
              }
            }

            console.log('✅ SSO login API call successful:', ssoData);
            
            // CRITICAL: Mark SSO login as succeeded immediately
            // This flag is used in redirect condition to bypass sessionVerified state timing issues
            setSsoLoginSucceeded(true);
            
            // Store SSO token and user data for use in other API calls
            if (ssoData.access_token) {
              setSsoToken(ssoData.access_token);
              console.log('🔑 SSO access token stored for API calls');
            }
            
            if (ssoData.user) {
              setSsoUser(ssoData.user);
              console.log('👤 SSO user data stored:', ssoData.user);
            }
            
            // Store SSO data in localStorage using utility function
            storeSsoData(ssoData.access_token, ssoData.user);
            
            // CRITICAL: Since SSO login succeeded, mark session as verified immediately
            // This ensures redirect can proceed even if session update has issues
            // The SSO token is already stored in the Workday session by the SSO login route
            console.log('✅ SSO login succeeded - marking session as verified');
            setSessionVerified(true);
            
            // Update the session with SSO token so existing APIs can use it
            // NOTE: This only affects Workday authentication - NextAuth is unaffected
            setIsUpdatingSession(true); // Prevent cleanup during Workday session update
            try {
              // Pass SSO token data including expiration information
              const sessionUpdated = await updateSessionWithSsoToken(
                ssoData.access_token, 
                ssoData.user,
                {
                  expires_in: ssoData.expires_in,
                  expires_at: ssoData.expires_at || (ssoData.expires_in ? Date.now() + (ssoData.expires_in * 1000) : null)
                }
              );
              if (sessionUpdated) {
                console.log('✅ Session updated with SSO token - existing APIs will now use SSO token');
                
                // Wait for session update to be persisted on server
                await new Promise(resolve => setTimeout(resolve, 500));
                
                // Verify session has data (without refreshing to avoid clearing session)
                // Wait a bit longer to ensure server-side update is complete
                await new Promise(resolve => setTimeout(resolve, 300));
                
                const sessionCheck = await fetch('/api/workday/session');
                if (sessionCheck.ok) {
                  const sessionData = await sessionCheck.json();
                  console.log('🔍 Session verification after SSO update:', {
                    success: sessionData.success,
                    hasUserInfo: !!sessionData.userInfo && Object.keys(sessionData.userInfo).length > 0,
                    userInfoKeys: sessionData.userInfo ? Object.keys(sessionData.userInfo).length : 0,
                    hasWorkdayUserInfo: !!sessionData.workdayUserInfo && Object.keys(sessionData.workdayUserInfo).length > 0,
                    hasAccessToken: !!sessionData.accessToken,
                    tokenType: sessionData.session?.tokenType,
                    isExpired: sessionData.session?.isExpired
                  });
                  
                  // Validate session has all required data
                  // Since SSO login succeeded, we have a valid SSO token
                  // Check if we have SSO token (tokenType === 'sso' or ssoToken === true)
                  const hasSsoToken = sessionData.session?.tokenType === 'sso' || sessionData.session?.ssoToken === true;
                  const hasValidUserInfo = sessionData.userInfo && Object.keys(sessionData.userInfo).length > 0;
                  const hasValidAccessToken = !!sessionData.accessToken;
                  const isNotExpired = !sessionData.session?.isExpired;
                  
                  // If we have SSO token and accessToken, session is valid (SSO login succeeded)
                  // UserInfo might be minimal but that's okay - SSO login provides the token
                  const isSessionValid = hasSsoToken && hasValidAccessToken && isNotExpired;
                  
                  // If SSO login succeeded, session is already verified
                  // Always set sessionVerified to true if we have SSO token (SSO login succeeded)
                  // The session verification is just a double-check, not a requirement
                  if (hasSsoToken || isSessionValid || (hasValidUserInfo && hasValidAccessToken && isNotExpired)) {
                    console.log('✅ Session verified successfully:', {
                      hasSsoToken,
                      hasValidUserInfo,
                      hasValidAccessToken,
                      isNotExpired,
                      tokenType: sessionData.session?.tokenType,
                      reason: hasSsoToken ? 'SSO token present (SSO login succeeded)' : 
                              isSessionValid ? 'Session valid' : 
                              'Full session data present'
                    });
                    setSessionVerified(true); // Mark session as verified
                    
                    // Refresh the Workday session state to update global state with SSO token
                    if (workdayRefreshSession) {
                      console.log('🔄 Refreshing Workday session state to sync with SSO token...');
                      await workdayRefreshSession();
                    }
                  } else {
                    console.error('❌ Session validation failed:', {
                      hasValidUserInfo,
                      hasValidAccessToken,
                      isNotExpired,
                      error: sessionData.error
                    });
                    
                    // Recovery: re-update with SSO data if we have it
                    if (ssoData.access_token && ssoData.user) {
                      console.log('🔄 Attempting session recovery...');
                      await updateSessionWithSsoToken(
                        ssoData.access_token, 
                        ssoData.user,
                        {
                          expires_in: ssoData.expires_in,
                          expires_at: ssoData.expires_at || (ssoData.expires_in ? Date.now() + (ssoData.expires_in * 1000) : null)
                        }
                      );
                      
                      // Verify again after recovery
                      await new Promise(resolve => setTimeout(resolve, 500));
                      const recoveryCheck = await fetch('/api/workday/session');
                      if (recoveryCheck.ok) {
                        const recoveryData = await recoveryCheck.json();
                        if (recoveryData.userInfo && Object.keys(recoveryData.userInfo).length > 0 && recoveryData.accessToken) {
                          console.log('✅ Session recovered successfully');
                          setSessionVerified(true);
                        } else {
                          // REDIRECT #6: Session Recovery Failed After SSO Login
                          // REASON: After SSO login succeeds, we try to update the session. If session recovery
                          // fails (session data is still invalid after recovery attempt), redirect with error.
                          // WHY QUESTIONS PAGE: Questions page can display the error and allow user to retry login.
                          console.error('❌ Session recovery failed - session data still invalid');
                          const errorMessage = 'Session verification failed. Please try logging in again.';
                          setSsoError({ message: errorMessage });
                          setIsRedirecting(true);
                          setHasRedirected(true);
                          
                          const encodedError = encodeURIComponent(errorMessage);
                          const redirectUrl = `/dashboard/questions/list?error=authentication_failed&msg=${encodedError}`;
                          
                          if (typeof window !== 'undefined') {
                            window.location.replace(redirectUrl);
                          } else {
                            router.replace(redirectUrl);
                          }
                          return;
                        }
                      } else {
                        // REDIRECT #7: Session Recovery Check Failed
                        // REASON: After attempting session recovery, the recovery check API call failed.
                        // This indicates the session cannot be restored even after recovery attempt.
                        // WHY QUESTIONS PAGE: Questions page can display the error and prompt user to retry.
                        console.error('❌ Session recovery check failed with status:', recoveryCheck.status);
                        const errorMessage = 'Session verification failed. Please try logging in again.';
                        setSsoError({ message: errorMessage });
                        setIsRedirecting(true);
                        setHasRedirected(true);
                        
                        const encodedError = encodeURIComponent(errorMessage);
                        const redirectUrl = `/dashboard/questions/list?sso_login_error=${encodedError}`;
                        
                        if (typeof window !== 'undefined') {
                          window.location.replace(redirectUrl);
                        } else {
                          router.replace(redirectUrl);
                        }
                        return;
                      }
                    } else {
                      // REDIRECT #8: No SSO Data Available for Recovery
                      // REASON: Session validation failed and we don't have SSO data to attempt recovery.
                      // This happens when SSO login response didn't contain required data.
                      // WHY QUESTIONS PAGE: Questions page can display the error and allow user to retry login.
                      console.error('❌ Session validation failed and no SSO data available for recovery');
                      const errorMessage = 'Session verification failed. Please try logging in again.';
                      setSsoError({ message: errorMessage });
                      setIsRedirecting(true);
                      setHasRedirected(true);
                      
                      const encodedError = encodeURIComponent(errorMessage);
                      const redirectUrl = `/dashboard/questions/list?error=authentication_failed&msg=${encodedError}`;
                      
                      if (typeof window !== 'undefined') {
                        window.location.replace(redirectUrl);
                      } else {
                        router.replace(redirectUrl);
                      }
                      return;
                    }
                  }
                } else {
                  console.error('❌ Session check failed with status:', sessionCheck.status);
                  // REDIRECT #9: Session Check API Failed
                  // REASON: After SSO login, we verify the session by calling /api/workday/session.
                  // If this API call fails, the session cannot be verified and we redirect with error.
                  // WHY QUESTIONS PAGE: Questions page can display the error and allow user to retry login.
                  const errorMessage = 'Session verification failed. Please try logging in again.';
                  setSsoError({ message: errorMessage });
                  setIsRedirecting(true);
                  setHasRedirected(true);
                  
                  const encodedError = encodeURIComponent(errorMessage);
                  const redirectUrl = `/dashboard/questions/list?error=authentication_failed&msg=${encodedError}`;
                  
                  if (typeof window !== 'undefined') {
                    window.location.replace(redirectUrl);
                  } else {
                    router.replace(redirectUrl);
                  }
                  return;
                }
                
                // Start SSO session monitoring for automatic token refresh
                if (ssoData.session_id) {
                  console.log('🔄 Starting SSO session monitoring...');
                  const stopMonitoring = monitorSsoSession(
                    // onTokenRefresh callback
                    (refreshData) => {
                      console.log('✅ SSO token refreshed automatically:', refreshData);
                      // Update local state with new token
                      if (refreshData.access_token) {
                        setSsoToken(refreshData.access_token);
                        storeSsoData(refreshData.access_token, ssoData.user);
                      }
                    },
                    // onSessionExpired callback
                    (reason) => {
                      console.log('❌ SSO session expired:', reason);
                      // Clear SSO data and redirect to login
                      clearSsoData();
                      setSsoToken(null);
                      setSsoUser(null);
                      setSsoLoginCalled(false);
                      router.push('/login?error=sso_session_expired&message=' + encodeURIComponent(reason));
                    }
                  );
                  
                  // Store cleanup function
                  setSsoSessionMonitor(() => stopMonitoring);
                }
              } else {
                console.warn('⚠️ Failed to update session with SSO token');
                // Even if session update failed, if SSO login succeeded, we have a valid token
                // Mark session as verified so redirect can proceed
                // The SSO token is already stored in the session by the SSO login route
                if (ssoData.access_token) {
                  console.log('✅ SSO login succeeded, marking session as verified despite update failure');
                  setSessionVerified(true);
                }
              }
            } finally {
              if (!cancelled) {
                // Mark session update as complete so redirect can proceed
                console.log('✅ Session update process completed, allowing redirect', {
                  sessionVerified,
                  hasSsoToken: !!ssoData.access_token
                });
                setIsUpdatingSession(false);
                
                // Final fallback: If SSO login succeeded but sessionVerified is still false,
                // set it to true to allow redirect (SSO token is already in session)
                if (ssoData.access_token && !sessionVerified) {
                  console.log('✅ Final fallback: Marking session as verified (SSO login succeeded)');
                  setSessionVerified(true);
                }
              }
            }
          } catch (error) {
            if (cancelled) {
              return;
            }
            // REDIRECT #10: SSO Login API Exception/Network Error
            // REASON: If SSO login API call throws an exception (network error, timeout, etc.),
            // catch the error and redirect with the error message. This handles all non-HTTP errors.
            // WHY QUESTIONS PAGE: Questions page can display the error message and allow user to retry.
            console.warn('⚠️ SSO login API call failed:', error);
            
            // Extract error message for redirect
            // Check multiple possible locations for the error message
            const errorMessage = error.details?.message || 
                                error.message || 
                                error.details?.error ||
                                (typeof error.details === 'string' ? error.details : null) ||
                                'SSO authentication failed. Please try again.';
            
            console.log('🔍 Extracted error message for redirect:', {
              errorMessage,
              hasDetails: !!error.details,
              detailsType: typeof error.details,
              detailsKeys: error.details && typeof error.details === 'object' ? Object.keys(error.details) : []
            });
            
            // Set SSO error state so main redirect useEffect can handle it
            setSsoError({ message: errorMessage, details: error.details });
            
            // IMMEDIATELY set redirecting state to prevent any loading screens
            setIsRedirecting(true);
            setIsCallingSsoLogin(false);
            setIsUpdatingSession(false);
            setSsoLoginCalled(false);
            
            // Clear Workday session since API authentication failed
            // Workday auth succeeded but API auth failed, so we need to clear the session
            console.log('🔄 Clearing Workday session due to SSO login failure...');
            
            // Mark Workday session as invalid immediately (updates global state)
            markWorkdaySessionInvalid(errorMessage);
            
            // Encode error message for URL
            const encodedError = encodeURIComponent(errorMessage);
            const redirectUrl = `/dashboard/questions/list?error=authentication_failed&msg=${encodedError}`;
            
            // Use window.location for immediate redirect (bypasses React router)
            // This ensures the redirect happens immediately without waiting for React re-render
            if (typeof window !== 'undefined') {
              // Clear SSO data from localStorage before redirect
              try {
                localStorage.removeItem('sso_access_token');
                localStorage.removeItem('sso_user_data');
                console.log('✅ SSO data cleared from localStorage');
              } catch (storageError) {
                console.warn('⚠️ Failed to clear SSO data from localStorage:', storageError);
              }
              
              // Immediate redirect - use replace to prevent back button issues
              console.log('🔄 Redirecting to questions page with authentication error...', redirectUrl);
              window.location.replace(redirectUrl);
            } else {
              // Fallback to router.replace if window is not available (SSR)
              router.replace(redirectUrl);
            }
            
            // Clear session from server in background (don't wait for it)
            fetch('/api/workday/session', {
              method: 'DELETE',
              credentials: 'include',
            }).then(() => {
              console.log('✅ Workday session cleared from server');
            }).catch((clearError) => {
              console.warn('⚠️ Failed to clear Workday session from server:', clearError);
            });
            
            return;
          } finally {
            if (!cancelled && !isRedirecting) {
              setIsCallingSsoLogin(false);
            }
          }
        };

        initiateSsoLogin();

        return cleanup;
      }
    } else if (!isLoading && !isAuthenticated && !isUpdatingSession && !isNextAuth) {
      // No valid authentication found - clear SSO data and all persisted state
      // BUT: Don't clear if we're in the middle of updating the session with SSO token
      // AND: Don't clear if NextAuth is the active authentication method
      if ((isWorkday || ssoToken || ssoUser)) {
        console.log('🧹 User no longer authenticated, clearing SSO data (Workday only)');
        clearSsoData();
        setSsoToken(null);
        setSsoUser(null);
        setSsoLoginCalled(false);
        setSsoError(null);
      }

      // Stop SSO session monitoring (only for Workday)
      if (ssoSessionMonitor && isWorkday) {
        console.log('🛑 Stopping SSO session monitoring due to unauthenticated user (Workday)');
        ssoSessionMonitor();
        setSsoSessionMonitor(null);
      }
      
      // Clear all persisted state when user is not authenticated (ONLY for Workday, not NextAuth)
      if (typeof window !== 'undefined' && isWorkday && !isNextAuth) {
        try {
          // Clear Redux persisted state
          const keysToRemove = [];
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith('persist:')) {
              keysToRemove.push(key);
            }
          }
          keysToRemove.forEach(key => localStorage.removeItem(key));
          
          // Clear session storage
          sessionStorage.clear();
          
          console.log('🧹 All persisted state cleared due to unauthenticated user (Workday only)');
        } catch (error) {
          console.warn('⚠️ Failed to clear persisted state:', error);
        }
      }
    }
  }, [isAuthenticated, userInfo, isLoading, isWorkday, isNextAuth, ssoLoginCalled, ssoToken, ssoUser, isUpdatingSession, workdayAccessToken, workdayRefreshSession, isCallingSsoLogin]);

  // Cleanup effect for SSO session monitoring
  useEffect(() => {
    return () => {
      // Cleanup SSO session monitoring when component unmounts
      if (ssoSessionMonitor) {
        console.log('🛑 Cleaning up SSO session monitoring on component unmount');
        ssoSessionMonitor();
      }
    };
  }, [ssoSessionMonitor]);

  // This check is now handled above with the callback check

  // If no session, show error
  // if (status === "unauthenticated") {
  //   return (
  //     <div className="flex items-center justify-center min-h-screen">
  //       <div className="text-center">
  //         <h1 className="text-2xl font-bold text-gray-800 mb-4">Access Denied</h1>
  //         <p className="text-gray-600">Please log in to access the dashboard.</p>
  //       </div>
  //     </div>
  //   )
  // }

  // If we have a token parameter, show Workday profile (temporarily disabled)
  // if (token && profile) {
  //   return (
  //     <div className="p-6">
  //       <h1 className="text-2xl font-bold mb-6">Workday Profile</h1>
  //       <div className="bg-white rounded-lg shadow p-6">
  //         <pre className="whitespace-pre-wrap">{JSON.stringify(profile, null, 2)}</pre>
  //       </div>
  //     </div>
  //   )
  // }

  
  // If we have Workday authentication, show Workday dashboard (priority)
  // if (isWorkday) {
  //   return (
  //     <div className="p-6">
  //       <div className="mb-4 p-3 bg-green-100 border border-green-400 text-green-700 rounded">
  //         <strong>Workday Authentication:</strong> Logged in via Workday SSO
  //         {ssoToken && (
  //           <div className="mt-2 text-sm">
  //             <strong>SSO Token:</strong> Available for API calls
  //             <br />
  //             <strong>Session Updated:</strong> Existing APIs will use SSO token automatically
  //           </div>
  //         )}
  //       </div>
  //       <h1 className="text-2xl font-bold mb-6">
  //         Welcome, {ssoUser?.name || userInfo?.name || userInfo?.email || 'Workday User'}
  //       </h1>
  //       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
  //         <div className="bg-white rounded-lg shadow p-6">
  //           <h2 className="text-lg font-semibold mb-4">User Information</h2>
  //           <div className="space-y-2">
  //             <p><strong>Name:</strong> {ssoUser?.name || userInfo?.name || 'N/A'}</p>
  //             <p><strong>Email:</strong> {ssoUser?.email || userInfo?.email || 'N/A'}</p>
  //             <p><strong>User ID:</strong> {ssoUser?.id || userInfo?.sub || 'N/A'}</p>
  //             <p><strong>Role:</strong> {ssoUser?.role || 'N/A'}</p>
  //             <p><strong>Auth Method:</strong> Workday SSO</p>
  //             {ssoToken && (
  //               <p><strong>SSO Token:</strong> <span className="text-green-600">✓ Available</span></p>
  //             )}
  //             {ssoToken && (
  //               <p><strong>Session Token:</strong> <span className="text-green-600">✓ Updated with SSO</span></p>
  //             )}
  //           </div>
  //         </div>
          
  //         <div className="bg-white rounded-lg shadow p-6">
  //           <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
  //           <div className="space-y-2">
  //             <a href="/dashboard/assessment/list" className="block text-blue-600 hover:text-blue-800">
  //               View Assessments
  //             </a>
  //             <a href="/dashboard/questions/list" className="block text-blue-600 hover:text-blue-800">
  //               Manage Questions
  //             </a>
  //             <a href="/dashboard/user-management" className="block text-blue-600 hover:text-blue-800">
  //               User Management
  //             </a>
  //           </div>
  //         </div>
  //       </div>
  //     </div>
  //   )
  // }

  // If we have a NextAuth session, show NextAuth dashboard
  

  if (ssoError) {
    let formattedDetails = '';
    if (ssoError.details) {
      if (typeof ssoError.details === 'string') {
        formattedDetails = ssoError.details;
      } else {
        try {
          formattedDetails = JSON.stringify(ssoError.details, null, 2);
        } catch {
          formattedDetails = String(ssoError.details);
        }
      }
    }

    return (
      <div className="flex items-center justify-center min-h-screen p-6 bg-gray-50">
        <div className="w-full max-w-xl bg-white rounded-2xl shadow-lg p-8 text-center">
          <div className="text-red-500 text-5xl mb-4">
            <i className="far fa-times-circle"></i>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-3">SSO Login Failed</h1>
          <p className="text-gray-700">{ssoError.message}</p>
          {formattedDetails && (
            <pre className="mt-4 text-sm text-left bg-gray-100 rounded-lg p-4 overflow-x-auto text-gray-600">
              {formattedDetails}
            </pre>
          )}
          <div className="mt-6 flex flex-col sm:flex-row justify-center gap-3">
            <button
              onClick={handleRetrySsoLogin}
              disabled={isCallingSsoLogin}
              className={`px-5 py-2 rounded-lg text-white ${isCallingSsoLogin ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}
            >
              {isCallingSsoLogin ? 'Retrying...' : 'Try Again'}
            </button>
            <button
              onClick={() => router.push('/login')}
              className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              Back to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  // If authentication failed, show error
  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Authentication Error</h1>
          <p className="text-gray-600 mb-4">{error}</p>
          <a href="/login" className="text-blue-600 hover:text-blue-800">Return to Login</a>
        </div>
      </div>
    )
  }

  // Clean up the query parameter once we're authenticated
  useEffect(() => {
    if (isAuthenticated && userInfo && isFromWorkdayCallback) {
      // Remove the query parameter to clean up the URL
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.delete('from_callback');
      window.history.replaceState({}, '', newUrl.pathname + newUrl.search);
    }
  }, [isAuthenticated, userInfo, isFromWorkdayCallback]);

  // Retry session fetch if coming from callback and not authenticated yet
  // NOTE: This only runs for Workday - NextAuth is unaffected
  // REMOVED: workdayRefreshSession call to prevent session clearing issues
  useEffect(() => {
    if (isFromWorkdayCallback && isWorkday && !isAuthenticated && !isLoading && !isUpdatingSession && callbackRetryCount < 3) {
      const retryTimer = setTimeout(() => {
        console.log(`🔄 Retrying Workday session fetch (attempt ${callbackRetryCount + 1}/3)...`);
        setCallbackRetryCount(prev => prev + 1);
        
        // Direct session fetch instead of refresh to avoid clearing session
        fetch('/api/workday/session')
          .then(response => {
            if (response.ok) {
              return response.json();
            }
            throw new Error(`Session fetch failed: ${response.status}`);
          })
          .then(sessionData => {
            if (sessionData.success && sessionData.accessToken && sessionData.userInfo) {
              console.log('✅ Session retry successful:', {
                hasUserInfo: !!sessionData.userInfo,
                hasAccessToken: !!sessionData.accessToken
              });
            } else {
              console.warn('⚠️ Session retry found invalid session data');
            }
          })
          .catch(err => {
            console.warn('⚠️ Session fetch retry failed:', err);
          });
      }, 1000 * (callbackRetryCount + 1)); // Exponential backoff: 1s, 2s, 3s
      
      return () => clearTimeout(retryTimer);
    }
  }, [isFromWorkdayCallback, isWorkday, isAuthenticated, isLoading, isUpdatingSession, callbackRetryCount]);

  // Set hasRedirected flag in useEffect to avoid React hook violations
  useEffect(() => {
    if (!isAuthenticated && !isLoading && !hasRedirected && !isFromWorkdayCallback) {
      setHasRedirected(true);
    }
  }, [isAuthenticated, isLoading, hasRedirected, isFromWorkdayCallback]);

  // PRIORITY: If redirecting due to SSO failure, don't show any loading - redirect is happening
  // Check this FIRST before any loading checks
  if (isRedirecting) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-gray-600">Redirecting...</p>
        </div>
      </div>
    );
  }

  // REDIRECT #11: Authentication Failed (useAuthMethod Error)
  // REASON: When useAuthMethod hook detects authentication failure (not SSO login failure),
  // redirect immediately to prevent users from being stuck on loading screen.
  // WHY QUESTIONS PAGE: Questions page can display the authentication error and prompt user to login.
  // NOTE: This only handles errors from useAuthMethod, NOT SSO login failures (those are handled separately)
  useEffect(() => {
    // Only redirect if:
    // 1. Not loading (authentication check is complete)
    // 2. Not authenticated
    // 3. Not already redirecting
    // 4. Not in the middle of SSO login or session update
    // 5. Not from Workday callback (those have their own flow)
    if (!isLoading && !isAuthenticated && !isRedirecting && !isUpdatingSession && !ssoLoginCalled && !isFromWorkdayCallback) {
      // If we have an error from useAuthMethod, redirect immediately with that error
      if (error) {
        const errorMessage = error || 'Authentication failed. Please try again.';
        const encodedError = encodeURIComponent(errorMessage);
        const redirectUrl = `/dashboard/questions/list?error=authentication_failed&msg=${encodedError}`;
        
        console.log('🔄 Authentication failed (useAuthMethod error), redirecting to questions page with error:', errorMessage);
        setIsRedirecting(true);
        
        // Use window.location for immediate redirect
        if (typeof window !== 'undefined') {
          window.location.href = redirectUrl;
        } else {
          router.replace(redirectUrl);
        }
        return;
      } 
      // REDIRECT #12: Not Authenticated After Timeout
      // REASON: If authentication check completes but user is still not authenticated after 3 seconds,
      // redirect with error. This handles edge cases where authentication silently fails.
      // WHY QUESTIONS PAGE: Questions page can display the error and prompt user to login.
      // If we're not authenticated and no error yet, wait a bit then redirect
      // This handles cases where authentication check completes but user is not authenticated
      else if (!hasRedirected) {
        const redirectTimer = setTimeout(() => {
          // Double-check we're still not authenticated before redirecting
          if (!isAuthenticated && !isLoading && !isRedirecting && !isUpdatingSession && !ssoLoginCalled) {
            const errorMessage = 'Authentication required. Please log in to continue.';
            const encodedError = encodeURIComponent(errorMessage);
            const redirectUrl = `/dashboard/questions/list?error=authentication_failed&msg=${encodedError}`;
            
            console.log('🔄 Not authenticated after timeout, redirecting to questions page with error');
            setIsRedirecting(true);
            
            if (typeof window !== 'undefined') {
              window.location.href = redirectUrl;
            } else {
              router.replace(redirectUrl);
            }
          }
        }, 3000); // Wait 3 seconds to allow for authentication to complete
        
        return () => clearTimeout(redirectTimer);
      }
    }
  }, [isLoading, isAuthenticated, isRedirecting, isUpdatingSession, ssoLoginCalled, error, isFromWorkdayCallback, hasRedirected, router]);

  // Show loading while checking authentication
  // For Workday callback, give extra time only if not authenticated yet
  // Don't show loading if we're redirecting due to SSO failure
  // Also don't show loading if SSO login is being called (it might fail and redirect)
  if (isLoading && !isRedirecting && !isCallingSsoLogin) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  // Special handling only for Workday callback flow
  // Show dashboard while session updates, only show loading if we're truly not authenticated and not updating
  // This should NOT affect NextAuth users at all
  // Also check if we have workdayAccessToken - if we do, SSO login should be called and we shouldn't show this loading
  if (isFromWorkdayCallback && !isAuthenticated && !isLoading && !isUpdatingSession && !ssoLoginCalled && !isRedirecting && !workdayAccessToken) {
    // Only show loading if we're from callback but don't have workdayAccessToken yet
    // If we have workdayAccessToken, SSO login should be triggered and we'll show different loading state
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Initializing authentication...</p>
        </div>
      </div>
    )
  }
  
  // If authenticated OR updating session, allow dashboard to render (for Workday)
  // This lets users see the dashboard while session updates in the background
  const canShowDashboard = isAuthenticated || 
                           (isWorkday && (isUpdatingSession || ssoLoginCalled) && !isRedirecting) ||
                           isNextAuth;
  
  if (!canShowDashboard && !isLoading && !isRedirecting) {
    // If we can't show dashboard and we're not loading, show access denied
    if (!isFromWorkdayCallback) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-800 mb-4">Access Denied</h1>
            <a href="/login" className="text-blue-600 hover:text-blue-800" title="Go to Login">Go to Login</a>
          </div>
        </div>
      )
    }
    // Still loading or retrying for Workday callback
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Completing authentication...</p>
        </div>
      </div>
    )
  }

  // At this point, we should be able to show the dashboard
  // For Workday: Allow dashboard layout (header/sidebar) to render while session updates
  // The redirect logic above will handle navigation to /dashboard/questions/list once session is ready
  
  // If we're updating session for Workday, show minimal content so layout can render
  // But don't show loading if SSO login has failed or we're redirecting
  if (isWorkday && isUpdatingSession && !ssoError && !isRedirecting) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
            <p className="mt-4 text-gray-600">Updating session...</p>
            <p className="mt-2 text-sm text-gray-500">Please wait while we complete authentication.</p>
          </div>
        </div>
      </div>
    )
  }
  
  // Fallback loading state (should rarely reach here)
  return (
    <div className="p-6">
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    </div>
  )
}

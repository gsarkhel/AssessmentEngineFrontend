import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SessionStorage } from '../../utils/sessionStorage.js';

export async function POST(request) {
  try {
    const body = await request.json();
    const { token } = body;

    // Validate token presence and format
    if (!token) {
      return NextResponse.json(
        { 
          success: false,
          error: 'Token is required',
          message: 'No authentication token provided'
        },
        { status: 400 }
      );
    }

    // Validate token format
    if (typeof token !== 'string' || token.length < 10) {
      return NextResponse.json(
        { 
          success: false,
          error: 'Invalid token format',
          message: 'Token must be a valid string with minimum length'
        },
        { status: 400 }
      );
    }

    console.log('🔄 Proxying SSO login request to external server...');
    console.log('🔍 Token info:', {
      tokenLength: token.length,
      tokenPrefix: token.substring(0, 20) + '...',
      tokenType: typeof token
    });

    // Retrieve user info from existing Workday session to capture office context
    const cookieStore = await cookies();
    const workdaySessionId = cookieStore.get('workday_session_id')?.value;
    let sessionUserInfo = null;
    let userOffice = null;
    let userOfficeLocation = null;
    let workdayAccessToken = null;

    if (workdaySessionId) {
      const existingSession = SessionStorage.getSession(workdaySessionId);
      if (existingSession) {
        sessionUserInfo = existingSession.userInfo || existingSession.workdayUserInfo || null;
        workdayAccessToken = existingSession.workdayAccessToken || existingSession.accessToken || null;
        
        // If no userInfo in session but we have access token, try to get it
        // First try: Extract from id_token (contains Office field)
        // Second try: Extract from access_token JWT
        // Third try: Fetch from Workday API
        const tokenToUse = workdayAccessToken || token;
        const idToken = existingSession.idToken || null;
        
        if (!sessionUserInfo && (idToken || tokenToUse)) {
          // Try extracting userInfo from id_token first (it has Office field)
          if (idToken) {
            try {
              const idTokenParts = idToken.split('.');
              if (idTokenParts.length === 3) {
                const base64Payload = idTokenParts[1];
                const paddedPayload = base64Payload + '='.repeat((4 - base64Payload.length % 4) % 4);
                const payloadJson = Buffer.from(paddedPayload, 'base64').toString('utf-8');
                const idTokenPayload = JSON.parse(payloadJson);
                
                console.log('🔍 Extracted id_token payload:', {
                  hasSub: !!idTokenPayload.sub,
                  hasEmail: !!idTokenPayload.email,
                  hasOffice: !!idTokenPayload.Office,
                  allKeys: Object.keys(idTokenPayload)
                });
                
                // Extract userInfo from id_token (has Office field)
                sessionUserInfo = {
                  sub: idTokenPayload.sub,
                  email: idTokenPayload.email,
                  name: idTokenPayload.name || `${idTokenPayload.firstName || idTokenPayload.firstname || ''} ${idTokenPayload.lastName || idTokenPayload.lastname || ''}`.trim(),
                  firstName: idTokenPayload.firstName || idTokenPayload.firstname,
                  lastName: idTokenPayload.lastName || idTokenPayload.lastname,
                  Office: idTokenPayload.Office,
                  office_location: idTokenPayload.Office || idTokenPayload.OfficeLocation,
                  OfficeLocation: idTokenPayload.OfficeLocation || idTokenPayload.Office,
                  ssoidORusername: idTokenPayload.ssoidORusername || idTokenPayload.SM_USER,
                  SM_USER: idTokenPayload.SM_USER || idTokenPayload.ssoidORusername,
                  memberOf: idTokenPayload.memberOf,
                  ...idTokenPayload
                };
                
                console.log('✅ UserInfo extracted from id_token:', {
                  hasUserInfo: !!sessionUserInfo,
                  userInfoKeys: Object.keys(sessionUserInfo).length,
                  hasOffice: !!sessionUserInfo.Office,
                  hasOfficeLocation: !!sessionUserInfo.office_location,
                  Office: sessionUserInfo.Office,
                  office_location: sessionUserInfo.office_location
                });
              }
            } catch (idTokenError) {
              console.warn('⚠️ Could not extract userInfo from id_token:', idTokenError.message);
            }
          }
          
          // If id_token didn't have Office, try access_token
          if (!sessionUserInfo?.Office && tokenToUse) {
            try {
              const tokenParts = tokenToUse.split('.');
              if (tokenParts.length === 3) {
                const base64Payload = tokenParts[1];
                const paddedPayload = base64Payload + '='.repeat((4 - base64Payload.length % 4) % 4);
                const payloadJson = Buffer.from(paddedPayload, 'base64').toString('utf-8');
                const payload = JSON.parse(payloadJson);
                
                console.log('🔍 Extracted access_token payload:', {
                  hasSub: !!payload.sub,
                  hasEmail: !!payload.email,
                  hasOffice: !!payload.Office,
                  hasOrganization: !!payload.Organization,
                  allKeys: Object.keys(payload)
                });
                
                // Extract userInfo from access_token
                // Map Organization to Office/office_location if Office is not available
                const extractedInfo = {
                  sub: payload.sub,
                  email: payload.email,
                  name: payload.name || `${payload.firstName || ''} ${payload.lastName || ''}`.trim(),
                  firstName: payload.firstName || payload.firstname,
                  lastName: payload.lastName || payload.lastname,
                  Office: payload.Office || payload.Organization, // Map Organization to Office
                  office_location: payload.office_location || payload.OfficeLocation || payload.Office || payload.Organization, // Use Organization as fallback
                  OfficeLocation: payload.OfficeLocation || payload.office_location || payload.Office || payload.Organization,
                  Department: payload.Dept || payload.Department,
                  Title: payload.Title,
                  Organization: payload.Organization,
                  employeeNumber: payload.employeeNumber || payload.employeenumber,
                  login: payload.login || payload.preferred_username,
                  ...payload
                };
                
                // Merge with existing sessionUserInfo if we got some from id_token
                sessionUserInfo = sessionUserInfo ? { ...sessionUserInfo, ...extractedInfo } : extractedInfo;
                
                console.log('✅ UserInfo extracted from access_token:', {
                  hasUserInfo: !!sessionUserInfo,
                  userInfoKeys: Object.keys(sessionUserInfo).length,
                  hasOffice: !!sessionUserInfo.Office,
                  hasOfficeLocation: !!sessionUserInfo.office_location,
                  Office: sessionUserInfo.Office,
                  office_location: sessionUserInfo.office_location,
                  mappedFromOrganization: !payload.Office && !!payload.Organization
                });
              }
            } catch (jwtError) {
              console.warn('⚠️ Could not extract userInfo from access_token:', jwtError.message);
            }
          }
          
          // Update session with extracted userInfo if we got any
          if (sessionUserInfo) {
            const updatedSession = {
              ...existingSession,
              userInfo: sessionUserInfo,
              workdayUserInfo: sessionUserInfo
            };
            SessionStorage.setSession(workdaySessionId, updatedSession);
            console.log('✅ Session updated with JWT-extracted userInfo');
          }
        }
        
        // If still no userInfo, try fetching from Workday API
        if (!sessionUserInfo && tokenToUse && process.env.WORKDAY_USERINFO) {
          try {
            console.log('🔄 No userInfo in session, fetching from Workday API...', {
              hasSessionToken: !!workdayAccessToken,
              hasRequestToken: !!token,
              usingToken: workdayAccessToken ? 'session' : 'request',
              userInfoEndpoint: process.env.WORKDAY_USERINFO
            });
            
            const userResponse = await fetch(process.env.WORKDAY_USERINFO, {
              headers: {
                'Authorization': `Bearer ${tokenToUse}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json',
              },
            });

            console.log('🔍 Workday API response status:', userResponse.status);

            if (userResponse.ok) {
              sessionUserInfo = await userResponse.json();
              console.log('✅ User profile fetched from Workday API for SSO login:', {
                hasUserInfo: !!sessionUserInfo,
                userInfoKeys: sessionUserInfo ? Object.keys(sessionUserInfo).length : 0,
                hasOffice: !!(sessionUserInfo?.Office || sessionUserInfo?.office),
                hasOfficeLocation: !!(sessionUserInfo?.office_location || sessionUserInfo?.OfficeLocation)
              });
              
              // Update session with fetched userInfo
              const updatedSession = {
                ...existingSession,
                userInfo: sessionUserInfo,
                workdayUserInfo: sessionUserInfo
              };
              SessionStorage.setSession(workdaySessionId, updatedSession);
              console.log('✅ Session updated with fetched userInfo');
            } else {
              const errorText = await userResponse.text();
              console.warn('⚠️ Could not fetch user profile from Workday API:', {
                status: userResponse.status,
                statusText: userResponse.statusText,
                error: errorText.substring(0, 200)
              });
            }
          } catch (fetchError) {
            console.warn('⚠️ Error fetching user profile from Workday API:', {
              error: fetchError.message,
              stack: fetchError.stack
            });
            // Continue without userInfo - office_location will be null
          }
        } else if (!sessionUserInfo) {
          console.warn('⚠️ Cannot fetch userInfo - missing requirements:', {
            hasToken: !!tokenToUse,
            hasUserInfoEndpoint: !!process.env.WORKDAY_USERINFO,
            hasSessionToken: !!workdayAccessToken,
            hasRequestToken: !!token,
            reason: !tokenToUse ? 'No token available' : !process.env.WORKDAY_USERINFO ? 'No WORKDAY_USERINFO endpoint configured' : 'Unknown'
          });
          
          // Last resort: try using the request token directly if we haven't tried it yet
          if (!workdayAccessToken && token && process.env.WORKDAY_USERINFO) {
            try {
              console.log('🔄 Last resort: trying to fetch userInfo with request token...');
              const userResponse = await fetch(process.env.WORKDAY_USERINFO, {
                headers: {
                  'Authorization': `Bearer ${token}`,
                  'Content-Type': 'application/json',
                  'Accept': 'application/json',
                },
              });

              if (userResponse.ok) {
                sessionUserInfo = await userResponse.json();
                console.log('✅ User profile fetched using request token');
                
                // Update session with fetched userInfo
                const updatedSession = {
                  ...existingSession,
                  userInfo: sessionUserInfo,
                  workdayUserInfo: sessionUserInfo
                };
                SessionStorage.setSession(workdaySessionId, updatedSession);
                
                // Re-extract office_location
                userOffice = sessionUserInfo?.Office || sessionUserInfo?.office || sessionUserInfo?.office_location || sessionUserInfo?.OfficeLocation || null;
                userOfficeLocation = sessionUserInfo?.office_location || sessionUserInfo?.OfficeLocation || userOffice || null;
              }
            } catch (fallbackError) {
              console.warn('⚠️ Fallback fetch also failed:', fallbackError.message);
            }
          }
        }
        
        // Extract office - try multiple field name variations
        userOffice = sessionUserInfo?.Office || sessionUserInfo?.office || sessionUserInfo?.office_location || sessionUserInfo?.OfficeLocation || null;
        // Extract office_location - prefer specific field, fallback to Office if no separate field exists
        userOfficeLocation = sessionUserInfo?.office_location || sessionUserInfo?.OfficeLocation || userOffice || null;
        // Determine if userInfo was fetched from API (wasn't in session initially)
        const wasFetchedFromAPI = !existingSession.userInfo && !existingSession.workdayUserInfo && !!sessionUserInfo;
        
        console.log('🔍 Retrieved user info from session for SSO login:', {
          hasSession: true,
          hasUserInfo: !!sessionUserInfo,
          office: userOffice,
          office_location: userOfficeLocation,
          fetchedFromAPI: wasFetchedFromAPI,
          hadUserInfoInitially: !!(existingSession.userInfo || existingSession.workdayUserInfo),
          tokenSource: workdayAccessToken ? 'session' : (token ? 'request' : 'none')
        });
      } else {
        console.warn('⚠️ Workday session ID cookie found but session is missing/expired');
      }
    } else {
      console.warn('⚠️ No workday_session_id cookie present while initiating SSO login');
    }

    // Use LMS URL for SSO login endpoint
    // Check for explicit SSO_LOGIN_ENDPOINT first, then use LMS_URL, then fallback
    let endpoint;
    if (process.env.SSO_LOGIN_ENDPOINT) {
      endpoint = process.env.SSO_LOGIN_ENDPOINT;
    } else if (process.env.LMS_URL) {
      // Construct endpoint from LMS URL: https://lms.mediantlabs.com/api/sso
      endpoint = `${process.env.LMS_URL.replace(/\/$/, '')}/api/sso`;
    } else {
      // Fallback: use dev LMS URL for development
      endpoint = process.env.NODE_ENV === 'production' 
        ? 'https://lms.mediantlabs.com/api/sso'
        : 'https://lms.mediantlabs.com/api/sso';
    }
    
    console.log(`🔄 Calling SSO endpoint: ${endpoint}`);
    
    // Ensure office_location is always included in payload (use office value if no separate field exists)
    // Always include both keys even if values are null/undefined
    const finalOffice = userOffice || null;
    const finalOfficeLocation = userOfficeLocation || userOffice || null;
    
    // Log warning if office_location is still missing - external API may require it
    if (!finalOfficeLocation) {
      console.warn('⚠️ WARNING: office_location is missing - external SSO API may reject the request');
      console.warn('⚠️ This may cause validation errors. UserInfo was not available in session or from Workday API.');
    }
    
    const officePayload = {
      office: finalOffice,
      office_location: finalOfficeLocation
    };

    
    // Try different request formats that the external API might expect
    // IMPORTANT: The API requires both 'token' and 'office_location' fields
    // Only include office_location if it has a value (not null/empty)
    const basePayload = { token: token };
    
    // Only add office_location if it has a value
    if (finalOfficeLocation) {
      basePayload.office_location = finalOfficeLocation;
    }
    
    const requestFormats = [
      basePayload, // Primary format with token and office_location (if available)
      { token: token }, // Token only (if office_location is missing, API might still accept it)
      { 
        access_token: token,
        ...(finalOfficeLocation ? { office_location: finalOfficeLocation } : {})
      }, // Alternative format
      { 
        accessToken: token,
        ...(finalOfficeLocation ? { office_location: finalOfficeLocation } : {})
      }, // Camel case format
    ];

    let response = null;
    let successfulFormat = null;

    for (const format of requestFormats) {
      try {
        const formatKey = Object.keys(format).find(key => key.includes('token') || key.includes('Token'));
        const payloadString = JSON.stringify(format);
        
        // Log what we're sending (without full token for security)
        const logPayload = { ...format };
        if (logPayload.token) logPayload.token = logPayload.token.substring(0, 20) + '...';
        if (logPayload.access_token) logPayload.access_token = logPayload.access_token.substring(0, 20) + '...';
        if (logPayload.accessToken) logPayload.accessToken = logPayload.accessToken.substring(0, 20) + '...';
        if (logPayload.authToken) logPayload.authToken = logPayload.authToken.substring(0, 20) + '...';
        console.log(`🔄 Trying format with ${formatKey || 'unknown'} field:`, logPayload);
        
        response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: payloadString,
        });

        console.log(`🔍 Response status for ${formatKey || Object.keys(format)[0]}: ${response.status}`);

        if (response.ok) {
          successfulFormat = Object.keys(format)[0];
          console.log(`✅ Successful format: ${successfulFormat}`);
          break;
        }
      } catch (error) {
        console.log(`❌ Format ${Object.keys(format)[0]} failed:`, error.message);
      }
    }

    console.log(`🔍 SSO response status: ${response.status}`);
    console.log(`🔍 SSO response headers:`, Object.fromEntries(response.headers.entries()));

    if (response.ok) {
      // Check if response is JSON
      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        console.error(`SSO login failed: Non-JSON response (${response.status}):`, contentType);
        return NextResponse.json({
          success: false,
          error: 'Invalid response format',
          message: 'SSO service returned non-JSON response'
        }, { status: 500 });
      }

      let data;
      try {
        data = await response.json();
      } catch (jsonError) {
        console.error("SSO login failed: Invalid JSON response:", jsonError);
        return NextResponse.json({
          success: false,
          error: 'Invalid JSON response',
          message: 'SSO service returned invalid JSON'
        }, { status: 500 });
      }
      
      // CRITICAL: Check if the external API returned success: false even with HTTP 200 OK
      // Some APIs return 200 OK but indicate failure in the response body
      if (data.success === false || data.status === false) {
        const errorMessage = data.message || 
                            data.error || 
                            'SSO authentication failed. Please try again.';
        
        
        
        // Return error response with success: false so dashboard can handle it
        return NextResponse.json({
          success: false,
          error: errorMessage,
          message: errorMessage,
          details: data
        }, { status: 200 }); // Return 200 so client can read the error message
      }
      
      console.log('✅ External SSO login successful:', data);
      
      // Store SSO session with refresh token support
      if (data.access_token) {
        try {
          console.log('🔄 Setting up SSO session storage with refresh token support...');
          
          // Generate a unique session ID for SSO
          const sessionId = `sso_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          
          // Calculate expiration time
          const expiresIn = data.expires_in || 3600; // Default to 1 hour
          const expiresAt = Date.now() + (expiresIn * 1000);
          
          // Store SSO session data
          SessionStorage.setSession(sessionId, {
            userInfo: data.user || null,
            accessToken: data.access_token,
            refreshToken: data.refresh_token || null,
            expiresIn: expiresIn,
            expiresAt: expiresAt,
            tokenType: data.token_type || 'bearer',
            authMethod: 'sso',
            createdAt: Date.now(),
            lastRefreshed: Date.now(),
            refreshCount: 0
          });
        
          // CRITICAL: Also update Workday session with SSO token for API calls
          // This allows other API calls (like language API) to use the SSO token
          // NOTE: This only affects Workday sessions, not NextAuth
          // Get workdaySessionId from cookie if not already available
          if (!workdaySessionId) {
            const cookieStore = await cookies();
            workdaySessionId = cookieStore.get('workday_session_id')?.value;
            console.log('🔍 Retrieved workdaySessionId from cookie for SSO token update:', {
              hasSessionId: !!workdaySessionId,
              sessionId: workdaySessionId ? workdaySessionId.substring(0, 20) + '...' : null
            });
          }
          
          if (workdaySessionId) {
            const workdaySession = SessionStorage.getSession(workdaySessionId);
            if (workdaySession) {
              console.log('🔄 Updating Workday session with SSO token for API calls...', {
                sessionId: workdaySessionId,
                hasExistingSession: !!workdaySession,
                existingTokenType: workdaySession.tokenType,
                existingHasSsoToken: !!workdaySession.ssoToken
              });
              
              // Update Workday session with SSO token
              // Keep original workdayAccessToken for reference, but use SSO token for API calls
              const updatedWorkdaySession = {
                ...workdaySession,
                accessToken: data.access_token, // Use SSO token for API calls
                ssoToken: data.access_token, // Store as ssoToken for reference
                tokenType: 'sso', // Mark as SSO token type
                // Preserve original Workday token
                workdayAccessToken: workdaySession.workdayAccessToken || workdaySession.accessToken,
                // Merge SSO user data with existing userInfo
                userInfo: {
                  ...(workdaySession.userInfo || workdaySession.workdayUserInfo || {}),
                  ...(data.user || {}),
                  // Preserve Workday-specific fields
                  Office: workdaySession.userInfo?.Office || workdaySession.workdayUserInfo?.Office,
                  office_location: workdaySession.userInfo?.office_location || workdaySession.workdayUserInfo?.office_location,
                },
                // Update expiration to use SSO token expiration
                expiresAt: expiresAt,
                expiresIn: expiresIn,
                updatedAt: Date.now()
              };
              
              SessionStorage.setSession(workdaySessionId, updatedWorkdaySession);
              
              // Verify the session was actually updated
              const verifiedSession = SessionStorage.getSession(workdaySessionId);
              const verificationPassed = verifiedSession && 
                                        verifiedSession.tokenType === 'sso' && 
                                        verifiedSession.ssoToken === data.access_token &&
                                        verifiedSession.accessToken === data.access_token;
              
              console.log('✅ Workday session updated with SSO token:', {
                hasAccessToken: !!updatedWorkdaySession.accessToken,
                tokenType: updatedWorkdaySession.tokenType,
                hasSsoToken: !!updatedWorkdaySession.ssoToken,
                ssoTokenPrefix: updatedWorkdaySession.ssoToken ? updatedWorkdaySession.ssoToken.substring(0, 20) + '...' : null,
                accessTokenPrefix: updatedWorkdaySession.accessToken ? updatedWorkdaySession.accessToken.substring(0, 20) + '...' : null,
                hasUserInfo: !!updatedWorkdaySession.userInfo,
                expiresAt: new Date(updatedWorkdaySession.expiresAt).toISOString(),
                verificationPassed: verificationPassed,
                verifiedTokenType: verifiedSession?.tokenType,
                verifiedHasSsoToken: !!verifiedSession?.ssoToken
              });
              
              if (!verificationPassed) {
                console.error('❌ CRITICAL: Session update verification failed!', {
                  expectedTokenType: 'sso',
                  actualTokenType: verifiedSession?.tokenType,
                  expectedHasSsoToken: true,
                  actualHasSsoToken: !!verifiedSession?.ssoToken,
                  sessionId: workdaySessionId
                });
              }
            }
          }

          // Set SSO session ID cookie
          const response = NextResponse.json({
            ...data,
            session_id: sessionId,
            expires_at: expiresAt
          }, { status: 200 });

          const baseCookieOptions = {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: expiresIn,
          };

          response.cookies.set('sso_session_id', sessionId, baseCookieOptions);
          
          console.log('✅ SSO session ID cookie set:', {
            sessionId: sessionId,
            cookieName: 'sso_session_id',
            maxAge: expiresIn
          });

          return response;
          
        } catch (sessionError) {
          console.warn('⚠️ Error setting up SSO session storage:', sessionError);
          // Continue with normal response even if session storage fails
        }
      }
      
      return NextResponse.json(data, { status: 200 });
    } else {
      // Get error response body
      let errorData;
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        try {
          errorData = await response.json();
        } catch (e) {
          errorData = { error: 'Could not parse error response' };
        }
      } else {
        errorData = { error: 'Non-JSON error response', contentType };
      }
      
      console.error('❌ External SSO login failed:', {
        status: response.status,
        statusText: response.statusText,
        data: errorData
      });
      
      // Extract validation errors if present (422 status)
      let validationErrors = null;
      if (response.status === 422 && errorData?.errors) {
        validationErrors = errorData.errors;
        console.error('❌ Validation errors from external API:', {
          tokenErrors: validationErrors.token,
          officeLocationErrors: validationErrors.office_location,
          allErrors: validationErrors
        });
      }
      
      // CRITICAL: Extract the actual error message from the external API response
      // Check multiple possible locations for the error message
      let actualErrorMessage = errorData?.message || 
                                errorData?.error || 
                                errorData?.detail ||
                                errorData?.details?.message ||
                                errorData?.details?.error ||
                                (typeof errorData === 'string' ? errorData : null);
      
      // If we have validation errors, include them in the message
      if (validationErrors) {
        const errorMessages = [];
        if (validationErrors.token && Array.isArray(validationErrors.token)) {
          errorMessages.push(`Token: ${validationErrors.token.join(', ')}`);
        }
        if (validationErrors.office_location && Array.isArray(validationErrors.office_location)) {
          errorMessages.push(`Office Location: ${validationErrors.office_location.join(', ')}`);
        }
        if (errorMessages.length > 0) {
          actualErrorMessage = `${actualErrorMessage || 'Validation failed'}. ${errorMessages.join('. ')}`;
        }
      }
      
      // Fallback to status message if no specific error message found
      if (!actualErrorMessage) {
        actualErrorMessage = `External SSO service returned ${response.status}: ${response.statusText}`;
      }
      
      console.log('🔍 Extracted actual error message from API response:', actualErrorMessage);
      
      // Return proper error response when external API fails
      // Include the actual error message from the API response
      return NextResponse.json({
        success: false,
        error: actualErrorMessage,
        message: actualErrorMessage,
        details: errorData
      }, { status: response.status });
    }

  } catch (error) {
    console.error('❌ Error proxying SSO login:', error);
    return NextResponse.json({
      success: false,
      error: 'Internal server error',
      message: 'Failed to process SSO login request',
      details: error.message
    }, { status: 500 });
  }
}

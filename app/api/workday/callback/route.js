import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

// Helper function to get the correct base URL for redirects
function getBaseUrl(request) {
  console.log('🔄 getBaseUrl ---> ', process.env.NEXT_PUBLIC_BASE_URL, process.env.NODE_ENV, process.env.NEXTAUTH_URL);
  if (process.env.NODE_ENV === 'production') {
    // ✅ Force production domain for live site
    return process.env.NEXT_PUBLIC_BASE_URL; //|| 'https://assessmentengine.mediantlabs.com';
  }

  // For local dev, use environment variable or request headers
  if (process.env.NEXTAUTH_URL) {
    return process.env.NEXTAUTH_URL.replace(/\/$/, '');
  }

  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const protocol =
    request.headers.get('x-forwarded-proto') ||
    (request.headers.get('x-forwarded-ssl') === 'on' ? 'https' : 'http');

  if (host) {
    return `${protocol}://${host}`;
  }

  try {
    const url = new URL(request.url);
    return `${url.protocol}//${url.host}`;
  } catch {
    return process.env.NEXT_PUBLIC_BASE_URL; //|| 'https://assessmentengine.mediantlabs.com';
  }
}

export async function GET(request) {
  try {
    // Get base URL for all redirects to ensure production URL is used
    const baseUrl = getBaseUrl(request);
    
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code');
    const error = searchParams.get('error');
    const error_description = searchParams.get('error_description');
    const state = searchParams.get('state');

    console.log('🔄 OAuth callback received:', { 
      hasCode: !!code, 
      hasError: !!error, 
      error: error,
      errorDescription: error_description,
      hasState: !!state
    });

    // Handle OAuth errors
    if (error) {
      console.error('❌ OAuth error received:', { error, error_description });
      const errorUrl = new URL('/login', baseUrl);
      errorUrl.searchParams.set('error', 'oauth_error');
      errorUrl.searchParams.set('message', error_description || error);
      return NextResponse.redirect(errorUrl);
    }

    // Validate required parameters
    if (!code) {
      console.error('❌ No authorization code received');
      const errorUrl = new URL('/login', baseUrl);
      errorUrl.searchParams.set('error', 'missing_code');
      errorUrl.searchParams.set('message', 'No authorization code received from Okta');
      return NextResponse.redirect(errorUrl);
    }

    // Validate state parameter (if provided)
    const cookieStore = await cookies();
    const storedState = cookieStore.get('oauth_state')?.value;
    if (state && storedState && state !== storedState) {
      console.error('❌ State parameter mismatch');
      const errorUrl = new URL('/login', baseUrl);
      errorUrl.searchParams.set('error', 'state_mismatch');
      errorUrl.searchParams.set('message', 'Invalid state parameter');
      return NextResponse.redirect(errorUrl);
    }

    console.log('🔄 Exchanging authorization code for tokens...');

    // Exchange authorization code for tokens using environment variable
    const tokenEndpoint = process.env.WORKDAY_TOKEN_ENDPOINT ;
    const redirectUri = process.env.WORKDAY_REDIRECT_URI ;
    
    console.log('🔍 Token exchange details:', {
      tokenEndpoint,
      redirectUri,
      hasClientId: !!process.env.WORKDAY_CLIENT_ID,
      hasClientSecret: !!process.env.WORKDAY_CLIENT_SECRET,
      codeLength: code?.length || 0
    });
   
    const tokenResponse = await fetch(tokenEndpoint, {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + Buffer.from(`${process.env.WORKDAY_CLIENT_ID}:${process.env.WORKDAY_CLIENT_SECRET}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: redirectUri,
      }),
    });
    
    console.log('🔍 Token response status:', tokenResponse.status);
    const tokenData = await tokenResponse.json();
    console.log('🔑 Token response:', tokenData);

    if (!tokenResponse.ok) {
      console.error('❌ Token exchange failed:', {
        status: tokenResponse.status,
        statusText: tokenResponse.statusText,
        data: tokenData
      });
      const errorUrl = new URL('/login', baseUrl);
      errorUrl.searchParams.set('error', 'token_exchange_failed');
      errorUrl.searchParams.set('message', tokenData.error_description || `Token exchange failed with status ${tokenResponse.status}`);
      return NextResponse.redirect(errorUrl);
    }

    console.log('✅ Token exchange successful');
    
    // Validate token data
    if (!tokenData.access_token) {
      console.error('❌ No access token in response:', tokenData);
      const errorUrl = new URL('/login', baseUrl);
      errorUrl.searchParams.set('error', 'invalid_token_response');
      errorUrl.searchParams.set('message', 'No access token received from Okta');
      return NextResponse.redirect(errorUrl);
    }

    // SSO login API call will be made from dashboard after redirect
    console.log('🔄 Skipping SSO login API call in callback - will be called from dashboard');
    
    if (!tokenData.refresh_token) {
      console.warn('⚠️ No refresh token in response, continuing with access token only');
    }

    // Fetch user profile from Okta
    let userInfo = null;
    try {
      // Check if WORKDAY_USERINFO is configured
      if (!process.env.WORKDAY_USERINFO) {
        console.warn('⚠️ WORKDAY_USERINFO not configured, skipping user profile fetch');
      } else {
        console.log('🔄 Fetching user profile from Okta...', {
          endpoint: process.env.WORKDAY_USERINFO,
          hasToken: !!tokenData.access_token
        });
        
        // Use Okta's userinfo endpoint or make a call to your Workday API with the token
        const userResponse = await fetch(process.env.WORKDAY_USERINFO, {
          headers: {
            'Authorization': `Bearer ${tokenData.access_token}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
        });

        if (userResponse.ok) {
          userInfo = await userResponse.json();
          console.log('✅ User profile fetched successfully from Okta:', {
            hasUserInfo: !!userInfo,
            userInfoKeys: userInfo ? Object.keys(userInfo).length : 0,
            hasOffice: !!(userInfo?.Office || userInfo?.office),
            hasOfficeLocation: !!(userInfo?.office_location || userInfo?.OfficeLocation)
          });
          
          // If you need to fetch additional Workday data, make a separate call
          if (process.env.WORKDAY_REST_API_ENDPOINT) {
            try {
              console.log('🔄 Fetching additional Workday data...');
              const workdayResponse = await fetch(`${process.env.WORKDAY_REST_API_ENDPOINT}/workers/me`, {
                headers: {
                  'Authorization': `Bearer ${tokenData.access_token}`,
                  'Content-Type': 'application/json',
                  'Accept': 'application/json',
                },
              });

              if (workdayResponse.ok) {
                const workdayData = await workdayResponse.json();
                userInfo = { ...userInfo, workday: workdayData };
                console.log('✅ Workday data fetched successfully');
              } else {
                const errorText = await workdayResponse.text();
                console.warn('⚠️ Could not fetch Workday data:', {
                  status: workdayResponse.status,
                  error: errorText.substring(0, 200)
                });
              }
            } catch (workdayError) {
              console.warn('⚠️ Error fetching Workday data:', workdayError.message);
              // Continue with Okta data only
            }
          }
        } else {
          const errorText = await userResponse.text().catch(() => 'Could not read error response');
          console.warn('⚠️ Could not fetch user profile from Okta:', {
            status: userResponse.status,
            statusText: userResponse.statusText,
            error: errorText.substring(0, 200)
          });
          // Continue without user info - it will be fetched later in SSO login
        }
      }
    } catch (userError) {
      console.warn('⚠️ Error fetching user profile:', {
        error: userError.message,
        stack: userError.stack,
        name: userError.name
      });
      // Continue without user info
    }

    // SSO user data will be merged in dashboard after SSO API call
    console.log('🔄 SSO user data will be merged in dashboard after SSO API call', baseUrl);
console.log(process.env.NEXT_PUBLIC_BASE_URL, '🔄 baseUrl ---> ', baseUrl);
    // Store tokens in HTTP-only cookies
    // Add query parameter to help middleware detect callback flow
    // baseUrl already set at the beginning of the function
    const dashboardUrl = new URL('/dashboard', baseUrl);
    dashboardUrl.searchParams.set('from_callback', 'workday');
    console.log('🔍 Redirecting to dashboard:', dashboardUrl.toString());
    const response = NextResponse.redirect(dashboardUrl);

    const baseCookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      // Don't set domain unless absolutely necessary - it can prevent cookies from working
      // domain: process.env.NODE_ENV === 'production' ? '.mediantlabs.com' : undefined,
    };

    // Note: We're now using NextAuth session storage instead of individual Workday cookies
    // The tokens are stored in server-side session storage and accessed via NextAuth session

    // Clear the OAuth state cookie
    response.cookies.set('oauth_state', '', {
      ...baseCookieOptions,
      maxAge: 0,
    });

    // Store Workday tokens in server-side session storage and set session ID cookie
    try {
      console.log('🔄 Setting up Workday session storage...');
      
      // Generate a unique session ID
      const sessionId = `workday_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Store Workday tokens in server-side storage
      // Ensure session lasts at least 1 hour
      const expiresIn = tokenData.expires_in || 3600;
      const minExpiresIn = 3600; // Minimum 1 hour
      const finalExpiresIn = Math.max(expiresIn, minExpiresIn);
      const expiresAt = Date.now() + (finalExpiresIn * 1000);
      
      const { SessionStorage } = await import('../../../utils/sessionStorage.js');
      
      // Extract userInfo from id_token if available (it contains Office field)
      let idTokenUserInfo = null;
      if (tokenData.id_token) {
        try {
          const idTokenParts = tokenData.id_token.split('.');
          if (idTokenParts.length === 3) {
            const base64Payload = idTokenParts[1];
            const paddedPayload = base64Payload + '='.repeat((4 - base64Payload.length % 4) % 4);
            const payloadJson = Buffer.from(paddedPayload, 'base64').toString('utf-8');
            const idTokenPayload = JSON.parse(payloadJson);
            
            // Extract Office from id_token (it's in id_token but not access_token)
            idTokenUserInfo = {
              Office: idTokenPayload.Office,
              office_location: idTokenPayload.Office || idTokenPayload.OfficeLocation,
              OfficeLocation: idTokenPayload.OfficeLocation || idTokenPayload.Office,
              // Include other fields from id_token
              ...idTokenPayload
            };
            
            console.log('✅ Extracted Office from id_token:', {
              Office: idTokenUserInfo.Office,
              office_location: idTokenUserInfo.office_location
            });
          }
        } catch (idTokenError) {
          console.warn('⚠️ Could not extract Office from id_token:', idTokenError.message);
        }
      }
      
      // Merge userInfo with id_token data (id_token has Office, access_token might not)
      const mergedUserInfo = {
        ...userInfo,
        ...idTokenUserInfo,
        // Prefer id_token Office over userInfo Office
        Office: idTokenUserInfo?.Office || userInfo?.Office,
        office_location: idTokenUserInfo?.office_location || idTokenUserInfo?.Office || userInfo?.office_location || userInfo?.Office,
        OfficeLocation: idTokenUserInfo?.OfficeLocation || idTokenUserInfo?.Office || userInfo?.OfficeLocation || userInfo?.Office
      };
      
      SessionStorage.setSession(sessionId, {
        userInfo: mergedUserInfo,
        accessToken: tokenData.access_token, // Store as accessToken for consistency
        workdayAccessToken: tokenData.access_token, // Okta token for SSO login API
        idToken: tokenData.id_token || null, // Store id_token for Office extraction
        refreshToken: tokenData.refresh_token || null,
        expiresIn: finalExpiresIn,
        expiresAt: expiresAt,
        createdAt: Date.now()
      });
      
      console.log('🔍 Workday session stored:', {
        sessionId: sessionId,
        hasUserInfo: !!userInfo,
        hasAccessToken: !!tokenData.access_token,
        expiresIn: finalExpiresIn,
        expiresAt: new Date(expiresAt).toISOString(),
        hasRefreshToken: !!tokenData.refresh_token
      });

      // Set a simple session ID cookie (no large tokens)
      // Use maxAge in seconds, ensure it's at least 1 hour
      const cookieMaxAge = finalExpiresIn;
      response.cookies.set('workday_session_id', sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: cookieMaxAge,
        // Don't set domain unless absolutely necessary
        // domain: process.env.NODE_ENV === 'production' ? '.mediantlabs.com' : undefined,
      });

      console.log('✅ Workday session ID cookie set:', {
        sessionId: sessionId,
        cookieName: 'workday_session_id'
      });
    } catch (sessionError) {
      console.warn('⚠️ Error setting up Workday session storage:', sessionError);
    }

    // Clear old Workday cookies to avoid conflicts
    const clearCookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0, // Expire immediately
      // Don't set domain when clearing - must match original cookie settings
    };
    
    response.cookies.set('workday_auth', '', clearCookieOptions);
    response.cookies.set('workday_access_token', '', clearCookieOptions);
    response.cookies.set('workday_refresh_token', '', clearCookieOptions);
    response.cookies.set('workday_token_expiry', '', clearCookieOptions);
    
    console.log('✅ Authentication successful, redirecting to dashboard');
    console.log('🔍 NextAuth session cookie set, old Workday cookies cleared');
    
    // Add a small delay to ensure cookies are set before redirect
    response.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');
    
    return response;

  } catch (error) {
    console.error('❌ Callback error:', error);
    // Get base URL even in error case
    const baseUrl = getBaseUrl(request);
    const errorUrl = new URL('/login', baseUrl);
    errorUrl.searchParams.set('error', 'callback_error');
    errorUrl.searchParams.set('message', 'Error processing authentication callback');
    return NextResponse.redirect(errorUrl);
  }
}

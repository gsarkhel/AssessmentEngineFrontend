import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function POST(request) {
  try {
    console.log('🔄 SSO refresh token request received');

    // Get the current SSO session from cookies
    const cookieStore = await cookies();
    const ssoSessionId = cookieStore.get('sso_session_id')?.value;
    
    if (!ssoSessionId) {
      console.log('❌ No SSO session found for refresh');
      return NextResponse.json({
        success: false,
        error: 'No SSO session found',
        message: 'Cannot refresh token without active SSO session'
      }, { status: 401 });
    }

    // Get the current SSO session data
    const { SessionStorage } = await import('../../../utils/sessionStorage.js');
    const currentSession = SessionStorage.getSession(ssoSessionId);
    
    if (!currentSession) {
      console.log('❌ SSO session not found in storage');
      return NextResponse.json({
        success: false,
        error: 'Session not found',
        message: 'SSO session expired or not found'
      }, { status: 401 });
    }

    const { accessToken, refreshToken, userInfo } = currentSession;

    if (!accessToken) {
      console.log('❌ No access token found in session');
      return NextResponse.json({
        success: false,
        error: 'No access token',
        message: 'Cannot refresh without access token'
      }, { status: 401 });
    }

    console.log('🔄 Attempting to refresh SSO token...');
    console.log(`🔄 Current token expires at: ${new Date(currentSession.expiresAt || 0).toISOString()}`);

    // Call the external refresh API using LMS URL
    // Check for explicit SSO_REFRESH_ENDPOINT first, then use LMS_URL, then fallback
    let refreshEndpoint;
    if (process.env.SSO_REFRESH_ENDPOINT) {
      refreshEndpoint = process.env.SSO_REFRESH_ENDPOINT;
    } else if (process.env.LMS_URL) {
      // Construct endpoint from LMS URL: https://lms.mediantlabs.com/api/refresh
      refreshEndpoint = `${process.env.LMS_URL.replace(/\/$/, '')}/api/refresh`;
    } else {
      // Fallback: use dev LMS URL for development
      refreshEndpoint = process.env.NODE_ENV === 'production' 
        ? 'https://lms.mediantlabs.com/api/refresh'
        : 'https://lms.mediantlabs.com/api/refresh';
    }
    
    const refreshResponse = await fetch(refreshEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
      credentials: 'include',
    });

    console.log(`🔄 Refresh API response status: ${refreshResponse.status}`);

    // Check if response is JSON
    const contentType = refreshResponse.headers.get("content-type");
    if (!contentType || !contentType.includes("application/json")) {
      console.error(`SSO refresh failed: Non-JSON response (${refreshResponse.status}):`, contentType);
      return NextResponse.json({
        success: false,
        error: 'Invalid response format',
        message: 'SSO refresh service returned non-JSON response'
      }, { status: 500 });
    }

    let refreshData;
    try {
      refreshData = await refreshResponse.json();
    } catch (jsonError) {
      console.error("SSO refresh failed: Invalid JSON response:", jsonError);
      return NextResponse.json({
        success: false,
        error: 'Invalid JSON response',
        message: 'SSO refresh service returned invalid JSON'
      }, { status: 500 });
    }

    if (!refreshResponse.ok) {
      console.error('❌ SSO refresh failed:', {
        status: refreshResponse.status,
        statusText: refreshResponse.statusText,
        data: refreshData
      });
      
      // If refresh fails, clear the session
      SessionStorage.deleteSession(ssoSessionId);
      
      return NextResponse.json({
        success: false,
        error: 'SSO refresh failed',
        message: `SSO refresh service returned ${refreshResponse.status}: ${refreshResponse.statusText}`,
        details: refreshData
      }, { status: refreshResponse.status });
    }

    console.log('✅ SSO token refresh successful:', {
      hasAccessToken: !!refreshData.access_token,
      hasRefreshToken: !!refreshData.refresh_token,
      expiresIn: refreshData.expires_in
    });

    // Update the session with new tokens
    const newExpiresAt = Date.now() + (refreshData.expires_in || 3600) * 1000;
    const updatedSession = {
      ...currentSession,
      accessToken: refreshData.access_token || accessToken,
      refreshToken: refreshData.refresh_token || refreshToken,
      expiresIn: refreshData.expires_in || 3600,
      expiresAt: newExpiresAt,
      lastRefreshed: Date.now(),
      refreshCount: (currentSession.refreshCount || 0) + 1
    };

    // Store updated session
    SessionStorage.setSession(ssoSessionId, updatedSession);

    console.log('✅ SSO session updated with new tokens:', {
      sessionId: ssoSessionId,
      newExpiresAt: new Date(newExpiresAt).toISOString(),
      refreshCount: updatedSession.refreshCount
    });

    // Return success response with new token info
    return NextResponse.json({
      success: true,
      message: 'SSO token refreshed successfully',
      access_token: refreshData.access_token || accessToken,
      token_type: refreshData.token_type || 'bearer',
      expires_in: refreshData.expires_in || 3600,
      expires_at: newExpiresAt,
      refresh_count: updatedSession.refreshCount
    });

  } catch (error) {
    console.error('❌ Error refreshing SSO token:', error);
    return NextResponse.json({
      success: false,
      error: 'Internal server error',
      message: 'Failed to refresh SSO token',
      details: error.message
    }, { status: 500 });
  }
}


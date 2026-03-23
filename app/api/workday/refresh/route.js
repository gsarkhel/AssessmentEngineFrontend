import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SessionStorage } from '../../../utils/sessionStorage.js';

/**
 * POST /api/workday/refresh
 * Refreshes Workday session using refresh token
 * Ensures session lasts at least 1 hour
 */
export async function POST(request) {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('workday_session_id')?.value;
    
    if (!sessionId) {
      return NextResponse.json({
        success: false,
        error: 'No Workday session found',
        message: 'Cannot refresh without existing session'
      }, { status: 401 });
    }

    // Get existing session
    const existingSession = SessionStorage.getSession(sessionId);
    
    if (!existingSession) {
      return NextResponse.json({
        success: false,
        error: 'Session not found',
        message: 'Session expired or not found'
      }, { status: 401 });
    }

    // Check if we have a refresh token
    if (!existingSession.refreshToken) {
      return NextResponse.json({
        success: false,
        error: 'No refresh token available',
        message: 'Cannot refresh session without refresh token'
      }, { status: 400 });
    }

    // Check if session is already valid for at least 10 more minutes
    const now = Date.now();
    const timeUntilExpiry = existingSession.expiresAt - now;
    const minTimeRemaining = 10 * 60 * 1000; // 10 minutes
    
    if (timeUntilExpiry > minTimeRemaining) {
      console.log('✅ Session still valid, no refresh needed:', {
        timeUntilExpiry: Math.floor(timeUntilExpiry / 1000) + ' seconds',
        expiresAt: new Date(existingSession.expiresAt).toISOString()
      });
      
      return NextResponse.json({
        success: true,
        message: 'Session still valid, no refresh needed',
        expiresAt: existingSession.expiresAt,
        timeUntilExpiry: Math.floor(timeUntilExpiry / 1000)
      });
    }

    console.log('🔄 Refreshing Workday session using refresh token...');

    // Use Okta token endpoint to refresh the token
    const tokenEndpoint = process.env.WORKDAY_TOKEN_ENDPOINT ;
    
    const tokenResponse = await fetch(tokenEndpoint, {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + Buffer.from(`${process.env.WORKDAY_CLIENT_ID}:${process.env.WORKDAY_CLIENT_SECRET}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: existingSession.refreshToken,
      }),
    });
    
    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.json().catch(() => ({}));
      console.error('❌ Token refresh failed:', {
        status: tokenResponse.status,
        error: errorData
      });
      
      // If refresh fails, delete the session
      SessionStorage.deleteSession(sessionId);
      
      return NextResponse.json({
        success: false,
        error: 'Token refresh failed',
        message: errorData.error_description || `Token refresh failed with status ${tokenResponse.status}`
      }, { status: tokenResponse.status });
    }

    const tokenData = await tokenResponse.json();
    
    if (!tokenData.access_token) {
      console.error('❌ No access token in refresh response');
      return NextResponse.json({
        success: false,
        error: 'Invalid token response',
        message: 'No access token received from refresh'
      }, { status: 500 });
    }

    console.log('✅ Token refresh successful');

    // Calculate new expiration time - ensure at least 1 hour from now
    const minExpiration = Date.now() + (3600 * 1000); // 1 hour minimum
    const newExpiresIn = tokenData.expires_in || 3600;
    const calculatedExpiresAt = Date.now() + (newExpiresIn * 1000);
    const finalExpiresAt = Math.max(calculatedExpiresAt, minExpiration);
    
    // Update session with new tokens
    const updatedSession = {
      ...existingSession,
      accessToken: tokenData.access_token,
      workdayAccessToken: tokenData.access_token, // Update Workday token too
      refreshToken: tokenData.refresh_token || existingSession.refreshToken, // Keep old refresh token if new one not provided
      expiresIn: newExpiresIn,
      expiresAt: finalExpiresAt,
      lastRefreshed: Date.now(),
      refreshCount: (existingSession.refreshCount || 0) + 1
    };

    // Store updated session
    SessionStorage.setSession(sessionId, updatedSession);

    // Update cookie expiration to match new session expiration
    const cookieMaxAge = Math.floor((finalExpiresAt - now) / 1000);
    const response = NextResponse.json({
      success: true,
      message: 'Session refreshed successfully',
      expiresAt: finalExpiresAt,
      timeUntilExpiry: Math.floor((finalExpiresAt - now) / 1000),
      refreshCount: updatedSession.refreshCount
    });

    // Update session ID cookie expiration
    response.cookies.set('workday_session_id', sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: cookieMaxAge,
    });

    console.log('✅ Workday session refreshed:', {
      sessionId: sessionId,
      expiresAt: new Date(finalExpiresAt).toISOString(),
      timeUntilExpiry: Math.floor((finalExpiresAt - now) / 1000) + ' seconds',
      refreshCount: updatedSession.refreshCount
    });

    return response;

  } catch (error) {
    console.error('❌ Error refreshing Workday session:', error);
    return NextResponse.json({
      success: false,
      error: 'Server error',
      message: error.message
    }, { status: 500 });
  }
}


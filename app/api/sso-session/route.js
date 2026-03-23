import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function GET() {
  try {
    console.log('🔄 Getting SSO session...');

    const cookieStore = await cookies();
    const ssoSessionId = cookieStore.get('sso_session_id')?.value;
    
    if (!ssoSessionId) {
      console.log('❌ No SSO session ID found');
      return NextResponse.json({
        success: false,
        error: 'No SSO session found',
        message: 'No active SSO session'
      }, { status: 401 });
    }

    // Get session from storage
    const { SessionStorage } = await import('../../utils/sessionStorage.js');
    const session = SessionStorage.getSession(ssoSessionId);
    
    if (!session) {
      console.log('❌ SSO session not found in storage');
      return NextResponse.json({
        success: false,
        error: 'Session not found',
        message: 'SSO session expired or not found'
      }, { status: 401 });
    }

    // Check if session is expired
    const now = Date.now();
    if (session.expiresAt && now >= session.expiresAt) {
      console.log('❌ SSO session has expired');
      // Clean up expired session
      SessionStorage.deleteSession(ssoSessionId);
      return NextResponse.json({
        success: false,
        error: 'Session expired',
        message: 'SSO session has expired'
      }, { status: 401 });
    }

    console.log('✅ SSO session found:', {
      sessionId: ssoSessionId,
      hasUserInfo: !!session.userInfo,
      hasAccessToken: !!session.accessToken,
      expiresAt: session.expiresAt ? new Date(session.expiresAt).toISOString() : 'Never',
      refreshCount: session.refreshCount || 0
    });

    // Return session data (without sensitive tokens)
    return NextResponse.json({
      success: true,
      session: {
        sessionId: ssoSessionId,
        userInfo: session.userInfo,
        hasAccessToken: !!session.accessToken,
        hasRefreshToken: !!session.refreshToken,
        expiresAt: session.expiresAt,
        expiresIn: session.expiresIn,
        tokenType: session.tokenType,
        authMethod: session.authMethod,
        createdAt: session.createdAt,
        lastRefreshed: session.lastRefreshed,
        refreshCount: session.refreshCount || 0
      }
    });

  } catch (error) {
    console.error('❌ Error getting SSO session:', error);
    return NextResponse.json({
      success: false,
      error: 'Internal server error',
      message: 'Failed to get SSO session',
      details: error.message
    }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    console.log('🔄 Clearing SSO session...');

    const cookieStore = await cookies();
    const ssoSessionId = cookieStore.get('sso_session_id')?.value;
    
    if (ssoSessionId) {
      // Delete session from storage
      const { SessionStorage } = await import('../../utils/sessionStorage.js');
      SessionStorage.deleteSession(ssoSessionId);
      console.log('✅ SSO session deleted from storage:', ssoSessionId);
    }

    // Clear session cookie
    const response = NextResponse.json({
      success: true,
      message: 'SSO session cleared successfully'
    });

    response.cookies.set('sso_session_id', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });

    console.log('✅ SSO session cookie cleared');

    return response;

  } catch (error) {
    console.error('❌ Error clearing SSO session:', error);
    return NextResponse.json({
      success: false,
      error: 'Internal server error',
      message: 'Failed to clear SSO session',
      details: error.message
    }, { status: 500 });
  }
}


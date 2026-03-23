import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SessionStorage } from '../../../utils/sessionStorage.js';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('workday_session_id')?.value;
    
    // Get all cookies for debugging
    const allCookies = Object.fromEntries(
      cookieStore.getAll().map(c => [c.name, c.value ? '***' : null])
    );
    
    let sessionData = null;
    if (sessionId) {
      sessionData = SessionStorage.getSession(sessionId);
    }
    
    return NextResponse.json({
      success: true,
      debug: {
        hasSessionIdCookie: !!sessionId,
        sessionId: sessionId ? '***' : null,
        sessionData: sessionData ? {
          hasUserInfo: !!sessionData.userInfo,
          hasAccessToken: !!sessionData.accessToken,
          hasRefreshToken: !!sessionData.refreshToken,
          expiresAt: new Date(sessionData.expiresAt),
          isExpired: Date.now() > sessionData.expiresAt,
          createdAt: new Date(sessionData.createdAt)
        } : null,
        allCookies: allCookies,
        currentTime: new Date().toISOString(),
        sessionStorageSize: SessionStorage.getLogs ? SessionStorage.getLogs().length : 'N/A'
      }
    });
    
  } catch (error) {
    console.error('Error in debug flow:', error);
    return NextResponse.json({
      error: 'Server error',
      message: error.message
    }, { status: 500 });
  }
}
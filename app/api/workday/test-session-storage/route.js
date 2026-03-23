import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SessionStorage } from '../../../utils/sessionStorage.js';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('workday_session_id')?.value;
    
    // Get all sessions for debugging
    const allSessions = SessionStorage.getAllSessions ? SessionStorage.getAllSessions() : 'getAllSessions not available';
    
    return NextResponse.json({
      success: true,
      debug: {
        hasSessionIdCookie: !!sessionId,
        sessionId: sessionId ? sessionId.substring(0, 20) + '...' : null,
        sessionExists: sessionId ? !!SessionStorage.getSession(sessionId) : false,
        allSessions: allSessions,
        currentTime: new Date().toISOString(),
        sessionStorageMethods: {
          hasSetSession: typeof SessionStorage.setSession === 'function',
          hasGetSession: typeof SessionStorage.getSession === 'function',
          hasDeleteSession: typeof SessionStorage.deleteSession === 'function',
          hasGetAllSessions: typeof SessionStorage.getAllSessions === 'function'
        }
      }
    });
    
  } catch (error) {
    console.error('Error in test session storage:', error);
    return NextResponse.json({
      error: 'Server error',
      message: error.message
    }, { status: 500 });
  }
}

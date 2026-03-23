import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SessionStorage } from '../../../utils/sessionStorage.js';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('workday_session_id')?.value;
    
    return NextResponse.json({
      success: true,
      debug: {
        hasSessionIdCookie: !!sessionId,
        sessionId: sessionId ? sessionId.substring(0, 20) + '...' : null,
        sessionExists: sessionId ? !!SessionStorage.getSession(sessionId) : false,
        allSessions: SessionStorage.getAllSessions ? SessionStorage.getAllSessions() : 'N/A',
        currentTime: new Date().toISOString()
      }
    });
    
  } catch (error) {
    console.error('Error in test session:', error);
    return NextResponse.json({
      error: 'Server error',
      message: error.message
    }, { status: 500 });
  }
}

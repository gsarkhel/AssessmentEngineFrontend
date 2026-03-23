import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { decode } from 'next-auth/jwt';
import { SessionStorage } from '../../../utils/sessionStorage.js';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get('next-auth.session-token')?.value || 
                        cookieStore.get('__Secure-next-auth.session-token')?.value;
    
    if (!sessionToken) {
      return NextResponse.json({
        error: 'No session token found'
      });
    }

    const secret = process.env.NEXTAUTH_SECRET || "your-super-secret-nextauth-key-change-this-in-production";
    
    try {
      const decoded = await decode({
        token: sessionToken,
        secret: secret
      });
      
      let workdaySession = null;
      if (decoded?.sessionId) {
        workdaySession = SessionStorage.getSession(decoded.sessionId);
      }
      
      // Simulate what the session callback should do
      let simulatedSession = {
        user: decoded.user,
        authMethod: decoded.authMethod,
        accessToken: null,
        refreshToken: null,
        workdayUserInfo: null,
        error: null
      };
      
      if (decoded.authMethod === 'workday' && decoded.sessionId && workdaySession) {
        simulatedSession.authMethod = decoded.authMethod;
        simulatedSession.workdayUserInfo = workdaySession.userInfo;
        simulatedSession.accessToken = workdaySession.accessToken;
        simulatedSession.refreshToken = workdaySession.refreshToken;
        simulatedSession.accessTokenExpires = Date.now() + (workdaySession.expiresIn * 1000);
      }
      
      return NextResponse.json({
        success: true,
        decoded: {
          hasUser: !!decoded.user,
          authMethod: decoded.authMethod,
          sessionId: decoded.sessionId,
          hasAccessToken: !!decoded.accessToken
        },
        workdaySession: workdaySession ? {
          hasUserInfo: !!workdaySession.userInfo,
          hasAccessToken: !!workdaySession.accessToken,
          expiresAt: new Date(workdaySession.expiresAt)
        } : null,
        simulatedSession: {
          hasUser: !!simulatedSession.user,
          authMethod: simulatedSession.authMethod,
          hasAccessToken: !!simulatedSession.accessToken,
          hasWorkdayUserInfo: !!simulatedSession.workdayUserInfo,
          hasError: !!simulatedSession.error
        },
        tokenPreview: sessionToken.substring(0, 50) + '...'
      });
    } catch (decodeError) {
      return NextResponse.json({
        error: 'Failed to decode session token',
        decodeError: decodeError.message,
        tokenPreview: sessionToken.substring(0, 50) + '...'
      });
    }
    
  } catch (error) {
    return NextResponse.json({
      error: 'Server error',
      message: error.message
    }, { status: 500 });
  }
}

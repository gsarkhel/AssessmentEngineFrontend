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
      
      // Force call the NextAuth session endpoint to trigger the session callback
      const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
      const sessionResponse = await fetch(`${baseUrl}/api/auth/session`, {
        headers: {
          'Cookie': `next-auth.session-token=${sessionToken}`
        }
      });
      
      const sessionData = await sessionResponse.json();
      
      return NextResponse.json({
        success: true,
        decoded: {
          hasUser: !!decoded.user,
          authMethod: decoded.authMethod,
          sessionId: decoded.sessionId,
          hasAccessToken: !!decoded.accessToken
        },
        sessionData: {
          hasUser: !!sessionData.user,
          authMethod: sessionData.authMethod,
          hasAccessToken: !!sessionData.accessToken,
          hasWorkdayUserInfo: !!sessionData.workdayUserInfo,
          hasError: !!sessionData.error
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

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getToken } from 'next-auth/jwt';

export async function POST(request) {
  try {
    const body = await request.json();
    const { userInfo } = body;

    if (!userInfo) {
      return NextResponse.json(
        { error: 'User info is required' },
        { status: 400 }
      );
    }

    console.log('🔄 Updating session with Workday user info:', userInfo);

    // Get the current NextAuth token
    const token = await getToken({ 
      req: request, 
      secret: process.env.NEXTAUTH_SECRET || "your-super-secret-nextauth-key-change-this-in-production"
    });

    if (!token) {
      return NextResponse.json(
        { error: 'No valid session found' },
        { status: 401 }
      );
    }

    // Update the token with Workday user info
    const updatedToken = {
      ...token,
      user: {
        ...token.user,
        ...userInfo,
        authMethod: 'workday_sso'
      },
      workdayUserInfo: userInfo,
      workdayAuthenticated: true
    };

    console.log('✅ Session updated with Workday user info');

    // Return success response
    return NextResponse.json({
      success: true,
      message: 'Session updated successfully',
      user: updatedToken.user
    });

  } catch (error) {
    console.error('❌ Error updating session:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

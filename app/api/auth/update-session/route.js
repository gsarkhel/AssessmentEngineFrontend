import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { encode } from 'next-auth/jwt';

export async function POST(request) {
  try {
    const body = await request.json();
    const { userInfo, accessToken, refreshToken, expiresIn } = body;

    if (!userInfo || !accessToken) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Create a NextAuth-compatible session token with Workday data
    const sessionData = {
      user: {
        id: userInfo.sub || userInfo.id || 'workday_user',
        name: userInfo.name || userInfo.email || 'Workday User',
        email: userInfo.email || 'workday@user.com',
      },
      accessToken: accessToken,
      refreshToken: refreshToken || null,
      accessTokenExpires: Date.now() + (expiresIn * 1000) || Date.now() + (3600 * 1000),
      authMethod: 'workday',
      workdayUserInfo: userInfo,
      expires: new Date(Date.now() + (expiresIn * 1000) || Date.now() + (3600 * 1000)).toISOString(),
    };

    // Sign the session token using NextAuth's encode function
    const secret = process.env.NEXTAUTH_SECRET || "your-super-secret-nextauth-key-change-this-in-production";
    const sessionToken = await encode({
      token: sessionData,
      secret: secret,
      maxAge: expiresIn || 3600
    });

    // Set the NextAuth session cookie
    const cookieStore = await cookies();
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: expiresIn || 3600,
    };

    cookieStore.set('next-auth.session-token', sessionToken, cookieOptions);
    
    // Also set the secure version for production
    if (process.env.NODE_ENV === 'production') {
      cookieStore.set('__Secure-next-auth.session-token', sessionToken, cookieOptions);
    }

    console.log('✅ NextAuth session updated with Workday data:', {
      userId: sessionData.user.id,
      userName: sessionData.user.name,
      authMethod: 'workday'
    });

    return NextResponse.json({
      success: true,
      message: 'Session updated successfully',
      user: sessionData.user
    });

  } catch (error) {
    console.error('❌ Error updating NextAuth session:', error);
    return NextResponse.json(
      { error: 'Failed to update session' },
      { status: 500 }
    );
  }
}

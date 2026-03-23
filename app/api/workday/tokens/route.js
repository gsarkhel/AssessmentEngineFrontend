import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

// -------------------------
// GET - Retrieve stored tokens
// -------------------------
export async function GET() {
  console.log('GET /api/workday/tokens')
  try {
    const cookieStore = await cookies();
    
    const accessToken = cookieStore.get('workday_access_token')?.value;
    const refreshToken = cookieStore.get('workday_refresh_token')?.value;
    const expiry = cookieStore.get('workday_token_expiry')?.value;
    const userInfo = cookieStore.get('workday_user_info')?.value;
    
    console.log('Token cookies found:', {
      hasAccessToken: !!accessToken,
      hasRefreshToken: !!refreshToken,
      hasExpiry: !!expiry,
      hasUserInfo: !!userInfo,
      expiryValue: expiry,
      currentTime: Date.now()
    });
    
    if (!accessToken) {
      console.log('❌ Missing access token - accessToken:', !!accessToken, 'refreshToken:', !!refreshToken);
      return NextResponse.json(
        { authenticated: false, message: 'No access token found' },
        { status: 200 }  // ✅ success response, just unauthenticated
      );
    }
    
    // Check if token is expired
    if (expiry && Date.now() > parseInt(expiry)) {
      return NextResponse.json({ 
        authenticated: false,
        message: 'Token expired' 
      }, { status: 401 });
    }
    
    return NextResponse.json({
      authenticated: true,
      accessToken,
      refreshToken: refreshToken || null, // Handle missing refresh token
      expiry: expiry ? parseInt(expiry) : null,
      userInfo: userInfo ? JSON.parse(decodeURIComponent(userInfo)) : null,
      expiresIn: expiry ? Math.floor((parseInt(expiry) - Date.now()) / 1000) : null
    });
    
  } catch (error) {
    console.error('Error retrieving tokens:', error);
    return NextResponse.json({ 
      error: 'server_error',
      message: 'Error retrieving tokens' 
    }, { status: 500 });
  }
}

// -------------------------
// POST - Save tokens
// -------------------------
export async function POST(request) {
  try {
    const body = await request.json();
    const { accessToken, refreshToken, expiry, userInfo } = body;

    if (!accessToken || !refreshToken) {
      return NextResponse.json(
        { error: 'invalid_request', message: 'Tokens missing' },
        { status: 400 }
      );
    }

    const response = NextResponse.json({
      message: 'Tokens stored successfully',
    });

    // Save tokens in secure cookies
    response.cookies.set('workday_access_token', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });

    response.cookies.set('workday_refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });

    if (expiry) {
      response.cookies.set('workday_token_expiry', expiry.toString(), {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
      });
    }

    if (userInfo) {
      response.cookies.set('workday_user_info', encodeURIComponent(JSON.stringify(userInfo)), {
        httpOnly: false, // allow client to read
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
      });
    }

    return response;
  } catch (error) {
    console.error('Error saving tokens:', error);
    return NextResponse.json(
      { error: 'server_error', message: 'Error saving tokens' },
      { status: 500 }
    );
  }
}

// -------------------------
// DELETE - Clear tokens
// -------------------------
export async function DELETE() {
  try {
    const response = NextResponse.json({ 
      message: 'Tokens cleared successfully' 
    });
    
    const cookiesToClear = [
      'workday_access_token',
      'workday_refresh_token',
      'workday_auth',
      'workday_user_info',
      'workday_token_expiry',
      'workday_auth_method',
      'oauth_state'
    ];
    
    cookiesToClear.forEach(cookieName => {
      response.cookies.set(cookieName, '', {
        expires: new Date(0),
        path: '/',
      });
    });
    
    return response;
    
  } catch (error) {
    console.error('Error clearing tokens:', error);
    return NextResponse.json({ 
      error: 'server_error',
      message: 'Error clearing tokens' 
    }, { status: 500 });
  }
}

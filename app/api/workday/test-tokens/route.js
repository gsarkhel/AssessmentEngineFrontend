import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function GET() {
  try {
    console.log('🧪 Test tokens endpoint called');
    
    // First, try to get existing tokens
    const cookieStore = await cookies();
    const existingTokens = {
      workday_auth: cookieStore.get('workday_auth')?.value,
      workday_access_token: cookieStore.get('workday_access_token')?.value,
      workday_refresh_token: cookieStore.get('workday_refresh_token')?.value,
      workday_token_expiry: cookieStore.get('workday_token_expiry')?.value,
    };
    
    console.log('🧪 Existing tokens:', {
      hasAuth: !!existingTokens.workday_auth,
      hasAccessToken: !!existingTokens.workday_access_token,
      hasRefreshToken: !!existingTokens.workday_refresh_token,
      hasExpiry: !!existingTokens.workday_token_expiry,
    });
    
    // If no tokens exist, set test tokens
    if (!existingTokens.workday_access_token) {
      console.log('🧪 No existing tokens, setting test tokens...');
      
      const response = NextResponse.json({ 
        message: 'Test tokens set successfully',
        existingTokens: Object.fromEntries(
          Object.entries(existingTokens).map(([key, value]) => [key, value ? '***' : null])
        )
      });

      const cookieOptions = {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
      };

      // Set test tokens
      response.cookies.set('workday_access_token', 'test_access_token_12345', {
        ...cookieOptions,
        maxAge: 3600,
      });

      response.cookies.set('workday_refresh_token', 'test_refresh_token_67890', {
        ...cookieOptions,
        maxAge: 30 * 24 * 60 * 60, // 30 days
      });

      response.cookies.set('workday_token_expiry', (Date.now() + 3600000).toString(), {
        ...cookieOptions,
        maxAge: 3600,
      });

      response.cookies.set('workday_auth', 'true', {
        ...cookieOptions,
        maxAge: 3600,
      });

      console.log('🧪 Test tokens set successfully');
      return response;
    } else {
      // Return existing tokens
      return NextResponse.json({
        message: 'Existing tokens found',
        existingTokens: Object.fromEntries(
          Object.entries(existingTokens).map(([key, value]) => [key, value ? '***' : null])
        ),
        authenticated: true
      });
    }
    
  } catch (error) {
    console.error('🧪 Test tokens error:', error);
    return NextResponse.json({ 
      error: 'Test tokens error', 
      message: error.message 
    }, { status: 500 });
  }
}

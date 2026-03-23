import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function GET() {
  try {
    console.log('🧪 Test callback endpoint called');
    
    // Simulate successful token exchange
    const mockTokenData = {
      access_token: 'test_access_token_12345',
      refresh_token: 'test_refresh_token_67890',
      expires_in: 3600,
      token_type: 'Bearer'
    };
    
    console.log('🧪 Mock token data:', mockTokenData);
    
    // Store tokens in HTTP-only cookies (same logic as real callback)
    const response = NextResponse.json({ 
      message: 'Test tokens set successfully',
      tokens: {
        access_token: 'test_access_token_12345',
        refresh_token: 'test_refresh_token_67890',
        expires_in: 3600
      }
    });

    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    };

    // Access token cookie
    response.cookies.set('workday_access_token', mockTokenData.access_token, {
      ...cookieOptions,
      maxAge: mockTokenData.expires_in || 3600,
    });

    // Refresh token cookie
    response.cookies.set('workday_refresh_token', mockTokenData.refresh_token, {
      ...cookieOptions,
      maxAge: 30 * 24 * 60 * 60, // 30 days
    });

    // Token expiry timestamp
    response.cookies.set('workday_token_expiry', (Date.now() + (mockTokenData.expires_in * 1000)).toString(), {
      ...cookieOptions,
      maxAge: mockTokenData.expires_in || 3600,
    });

    // Authentication status
    response.cookies.set('workday_auth', 'true', {
      ...cookieOptions,
      maxAge: mockTokenData.expires_in || 3600,
    });

    console.log('🧪 Test cookies set successfully');
    
    return response;
    
  } catch (error) {
    console.error('🧪 Test callback error:', error);
    return NextResponse.json({ 
      error: 'Test callback error', 
      message: error.message 
    }, { status: 500 });
  }
}

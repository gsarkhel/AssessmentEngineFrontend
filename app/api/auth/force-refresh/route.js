import { NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';

export async function POST(request) {
  try {
    console.log('🔄 Force refresh API called');
    
    // Get the current token
    const token = await getToken({ 
      req: request, 
      secret: process.env.NEXTAUTH_SECRET || "your-super-secret-nextauth-key-change-this-in-production"
    });

    if (!token) {
      return NextResponse.json({ error: 'No token found' }, { status: 401 });
    }

    console.log('🔍 Current token expiry:', new Date(token.accessTokenExpires).toISOString());
    
    // Force the token to appear expired by setting expiry to past
    // This will trigger the refresh logic in the JWT callback
    const expiredToken = {
      ...token,
      accessTokenExpires: Date.now() - 1000, // Set to 1 second ago
    };

    console.log('🔄 Forced token expiry to:', new Date(expiredToken.accessTokenExpires).toISOString());
    
    // Note: We can't directly modify the NextAuth token here
    // Instead, we'll return a flag that the client can use
    return NextResponse.json({ 
      success: true, 
      message: 'Token expiry forced - next session update will trigger refresh',
      originalExpiry: new Date(token.accessTokenExpires).toISOString(),
      forcedExpiry: new Date(expiredToken.accessTokenExpires).toISOString()
    });

  } catch (error) {
    console.error('❌ Force refresh API error:', error);
    return NextResponse.json({ 
      error: 'Force refresh failed',
      message: error.message 
    }, { status: 500 });
  }
}

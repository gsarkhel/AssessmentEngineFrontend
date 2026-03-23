import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { decode } from 'next-auth/jwt';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get('next-auth.session-token')?.value || 
                        cookieStore.get('__Secure-next-auth.session-token')?.value;
    
    if (!sessionToken) {
      return NextResponse.json({
        error: 'No session token found',
        cookies: Object.fromEntries(cookieStore.getAll().map(c => [c.name, c.value ? '***' : null]))
      });
    }

    const secret = process.env.NEXTAUTH_SECRET || "your-super-secret-nextauth-key-change-this-in-production";
    
    try {
      const decoded = await decode({
        token: sessionToken,
        secret: secret
      });
      
      return NextResponse.json({
        success: true,
        decoded: decoded,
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

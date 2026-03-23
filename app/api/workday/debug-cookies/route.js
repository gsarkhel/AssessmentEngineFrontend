import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function GET() {
  try {
    const cookieStore = await cookies();
    
    // Get all cookies
    const allCookies = cookieStore.getAll();
    
    // Get specific Workday cookies
    const workdayCookies = {
      workday_auth: cookieStore.get('workday_auth')?.value,
      workday_access_token: cookieStore.get('workday_access_token')?.value,
      workday_refresh_token: cookieStore.get('workday_refresh_token')?.value,
      workday_token_expiry: cookieStore.get('workday_token_expiry')?.value,
      workday_user_info: cookieStore.get('workday_user_info')?.value,
    };
    
    return NextResponse.json({
      message: 'Debug cookies',
      timestamp: new Date().toISOString(),
      allCookies: allCookies.map(c => ({ 
        name: c.name, 
        value: c.value ? '***' : null, 
        hasValue: !!c.value,
        maxAge: c.maxAge,
        expires: c.expires,
        httpOnly: c.httpOnly,
        secure: c.secure,
        sameSite: c.sameSite
      })),
      workdayCookies: Object.fromEntries(
        Object.entries(workdayCookies).map(([key, value]) => [key, value ? '***' : null])
      ),
      hasWorkdayAuth: !!workdayCookies.workday_auth,
      hasAccessToken: !!workdayCookies.workday_access_token,
      hasRefreshToken: !!workdayCookies.workday_refresh_token,
      hasExpiry: !!workdayCookies.workday_token_expiry,
      hasUserInfo: !!workdayCookies.workday_user_info,
      workdayAuthValue: workdayCookies.workday_auth,
      expiryValue: workdayCookies.workday_token_expiry,
      currentTime: Date.now(),
      isExpired: workdayCookies.workday_token_expiry ? Date.now() > parseInt(workdayCookies.workday_token_expiry) : 'no expiry'
    });
    
  } catch (error) {
    console.error('Debug cookies error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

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
      oauth_state: cookieStore.get('oauth_state')?.value,
    };
    
    return NextResponse.json({
      timestamp: new Date().toISOString(),
      allCookies: allCookies.map(c => ({ name: c.name, value: c.value ? '***' : null })),
      workdayCookies: Object.fromEntries(
        Object.entries(workdayCookies).map(([key, value]) => [key, value ? '***' : null])
      ),
      hasWorkdayAuth: !!workdayCookies.workday_auth,
      hasAccessToken: !!workdayCookies.workday_access_token,
      hasRefreshToken: !!workdayCookies.workday_refresh_token,
      tokenExpiry: workdayCookies.workday_token_expiry,
      isExpired: workdayCookies.workday_token_expiry ? Date.now() > parseInt(workdayCookies.workday_token_expiry) : null,
      currentTime: Date.now(),
    });
    
  } catch (error) {
    return NextResponse.json({ 
      error: 'Debug error', 
      message: error.message 
    }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function GET(request) {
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
      message: 'Debug callback cookies',
      allCookies: allCookies.map(c => ({ name: c.name, value: c.value ? '***' : null, hasValue: !!c.value })),
      workdayCookies: Object.fromEntries(
        Object.entries(workdayCookies).map(([key, value]) => [key, value ? '***' : null])
      ),
      hasWorkdayAuth: !!workdayCookies.workday_auth,
      hasAccessToken: !!workdayCookies.workday_access_token,
      hasRefreshToken: !!workdayCookies.workday_refresh_token,
      hasExpiry: !!workdayCookies.workday_token_expiry,
      hasUserInfo: !!workdayCookies.workday_user_info,
    });
    
  } catch (error) {
    console.error('Debug callback error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function DELETE() {
  try {
    console.log('🧹 Clearing all Workday tokens...');
    
    const response = NextResponse.json({ 
      message: 'All tokens cleared successfully' 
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
    
    console.log('🧹 All tokens cleared successfully');
    return response;
    
  } catch (error) {
    console.error('🧹 Error clearing tokens:', error);
    return NextResponse.json({ 
      error: 'clear_tokens_error',
      message: 'Error clearing tokens' 
    }, { status: 500 });
  }
}

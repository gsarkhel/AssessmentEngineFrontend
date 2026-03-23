import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { decode } from 'next-auth/jwt';
import { SessionStorage } from '../../../utils/sessionStorage.js';

export async function POST() {
  try {
    const cookieStore = await cookies();
    
    // PRIORITY: Check for Workday session FIRST - if active, don't clear it
    const workdaySessionId = cookieStore.get('workday_session_id')?.value;
    if (workdaySessionId) {
      console.log('🛑 Workday session active - NextAuth clear-session STOPPED to prevent clearing Workday session');
      return NextResponse.json({ 
        success: true, 
        message: 'Workday session active - clear operation prevented',
        workdaySessionActive: true 
      });
    }
    
    const sessionToken = cookieStore.get('next-auth.session-token')?.value || 
                        cookieStore.get('__Secure-next-auth.session-token')?.value;
    
    if (sessionToken) {
      const secret = process.env.NEXTAUTH_SECRET || "your-super-secret-nextauth-key-change-this-in-production";
      
      try {
        const decoded = await decode({
          token: sessionToken,
          secret: secret
        });
        
        // Only clear Workday session if it's not currently active (double-check)
        // If authMethod is workday, this means NextAuth was used with Workday, but Workday cookie is gone
        // So it's safe to clear the storage session
        if (decoded?.sessionId && decoded?.authMethod !== 'workday') {
          // Only clear if it's not an active Workday session
          SessionStorage.deleteSession(decoded.sessionId);
          console.log('✅ Session cleared from storage:', decoded.sessionId);
        } else if (decoded?.authMethod === 'workday') {
          console.log('🛑 Prevented clearing active Workday session');
        }
      } catch (decodeError) {
        console.warn('⚠️ Could not decode session token for cleanup:', decodeError.message);
      }
    }
    
    return NextResponse.json({ success: true, message: 'Session cleared' });
  } catch (error) {
    console.error('❌ Error clearing session:', error);
    return NextResponse.json({ error: 'Failed to clear session' }, { status: 500 });
  }
}

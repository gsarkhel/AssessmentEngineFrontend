// middleware.ts (must be in root)
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

export async function middleware(request) {
  const { pathname } = request.nextUrl;
  
  // Skip middleware for login page, test pages, and API routes
  if (pathname === "/login" || pathname === "/test-login" || pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // Check for Workday session ID cookie FIRST - if Workday is active, skip NextAuth entirely
  const workdaySessionId = request.cookies.get('workday_session_id')?.value;
  
  // Check for SSO session ID cookie
  const ssoSessionId = request.cookies.get('sso_session_id')?.value;

  // Debug logging for middleware
  console.log('🔍 Middleware check for:', pathname);
  console.log('🔍 Workday session ID:', workdaySessionId ? 'Present' : 'Missing');
  console.log('🔍 SSO session ID:', ssoSessionId ? 'Present' : 'Missing');

  // PRIORITY 1: If Workday session exists, stop NextAuth flow completely and allow access
  // This prevents NextAuth from interfering with Workday sessions
  if (workdaySessionId) {
    console.log('✅ Workday session detected - NextAuth flow stopped, allowing access');
    return NextResponse.next();
  }

  // PRIORITY 2: If SSO session exists, allow access (no NextAuth needed)
  if (ssoSessionId) {
    console.log('✅ SSO session detected - allowing access');
    return NextResponse.next();
  }

  // PRIORITY 3: Only check NextAuth if no Workday/SSO session exists
  // This ensures NextAuth doesn't interfere when Workday is active
 const token = await getToken({ 
    req: request, 
    secret: process.env.NEXTAUTH_SECRET || "your-super-secret-nextauth-key-change-this-in-production",
    // Must match the cookie config in authOptions - secure only when NEXTAUTH_URL is https
    secureCookie: process.env.NEXTAUTH_URL?.startsWith('https://') ?? false,
  });


  console.log('🔍 NextAuth token:', token ? 'Present' : 'Missing');
  console.log('🔍 Token error:', token?.error);
  console.log('🔍 Token critical:', token?.critical);

  // If NextAuth token exists and is valid, allow access (only if Workday is not active)
  // Only block access for critical errors, not non-critical refresh errors
  if (token && (!token.error || (token.error === "RefreshAccessTokenError" && token.critical !== true))) {
    console.log('✅ NextAuth token valid, allowing access');
    return NextResponse.next();
  }

  // Special case: If we're coming from Workday callback, allow access even if cookies aren't set yet
  // Check both referer header and a query parameter that might be set during redirect
  const referer = request.headers.get('referer');
  const isFromCallback = referer?.includes('/api/workday/callback') || 
                         referer?.includes('/workday/callback') ||
                         request.nextUrl.searchParams.get('from_callback') === 'workday';
  
  if (pathname === "/dashboard" && isFromCallback) {
    console.log('✅ Allowing dashboard access from Workday callback (NextAuth flow stopped)');
    return NextResponse.next();
  }

  // Special case: If we're coming from SSO callback, allow access
  const isFromSsoCallback = referer?.includes('/api/sso-login') ||
                            request.nextUrl.searchParams.get('from_callback') === 'sso';
  
  if (pathname === "/dashboard" && isFromSsoCallback) {
    console.log('✅ Allowing dashboard access from SSO callback');
    return NextResponse.next();
  }

  // For dashboard routes, redirect to login if not authenticated
  if (pathname.startsWith("/dashboard")) {
    console.log('🔍 Dashboard route check:', pathname);
    console.log('🔍 Referer:', referer || 'Missing');
    
    // Already checked Workday/SSO above, so if we reach here and still have them, allow
    // (This is a safety check)
    if (workdaySessionId || ssoSessionId) {
      console.log('✅ Workday/SSO session found (safety check), allowing access');
      return NextResponse.next();
    }
    
    // Only redirect if we have no valid authentication
    // Don't redirect for non-critical refresh errors - let the client handle retries
    if (!token || (token.error && token.error !== "RefreshAccessTokenError") || (token.error === "RefreshAccessTokenError" && token.critical === true)) {
      console.log('❌ No valid authentication found, redirecting to login');
      console.log('❌ Token exists:', !!token);
      console.log('❌ Token error:', token?.error);
      console.log('❌ Token critical:', token?.critical);
      console.log('❌ Workday session ID:', workdaySessionId ? 'Present' : 'Missing');
      console.log('❌ SSO session ID:', ssoSessionId ? 'Present' : 'Missing');
      
      // Add cache-busting headers to prevent cached redirects
      const response = NextResponse.redirect(new URL("/login", request.url));
      response.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      response.headers.set('Pragma', 'no-cache');
      response.headers.set('Expires', '0');
      return response;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/assessment/:path*",
    "/questions/:path*",
    "/question-bank/:path*",
    "/OJTTask/:path*",
    "/OJTTask-List/:path*",
    "/OJT-Tracker/:path*",
    "/user-management/:path*",
    "/profile/:path*",
    "/settings/:path*",
  ],
};

// app/api/workday/login-test/route.js
import { cookies } from 'next/headers';
import crypto from 'crypto';

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const authMethod = searchParams.get('method') || 'sso'; // sso, mfa, external
  
  const state = crypto.randomBytes(32).toString('hex');
  const cookieStore = await cookies();
  cookieStore.set('oauth_state', state, { httpOnly: true, secure: true, sameSite: 'lax' });

  console.log(`Testing Workday login with auth_method: ${authMethod}`);

  // Check if required environment variables are set
  if (!process.env.WORKDAY_AUTHORIZATION_ENDPOINT) {
    return new Response(JSON.stringify({ 
      error: 'configuration_error',
      message: 'WORKDAY_AUTHORIZATION_ENDPOINT environment variable is not configured'
    }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const authorizeUrl = new URL(process.env.WORKDAY_AUTHORIZATION_ENDPOINT);
  authorizeUrl.searchParams.set('response_type', 'code');
  authorizeUrl.searchParams.set('client_id', process.env.WORKDAY_CLIENT_ID);
  authorizeUrl.searchParams.set('redirect_uri', process.env.WORKDAY_REDIRECT_URI);
  authorizeUrl.searchParams.set('scope', 'openid profile email');
  authorizeUrl.searchParams.set('state', state);
  authorizeUrl.searchParams.set('auth_method', authMethod);

  console.log(`Redirecting to Workday authorization with method ${authMethod}:`, authorizeUrl.toString());

  return Response.redirect(authorizeUrl.toString(), 302);
}

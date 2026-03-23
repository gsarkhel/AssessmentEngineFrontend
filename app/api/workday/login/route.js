import { cookies } from 'next/headers';
import crypto from 'crypto';

export async function GET() {
  const state = crypto.randomBytes(32).toString('hex');
  const cookieStore = await cookies();
  cookieStore.set('oauth_state', state, { httpOnly: true, secure: true, sameSite: 'lax' });

  // Debug logging
  console.log('Okta login route called');
  console.log('Environment variables:', {
    authorizationEndpoint: process.env.WORKDAY_AUTHORIZATION_ENDPOINT,
    clientId: process.env.WORKDAY_CLIENT_ID ? 'SET' : 'NOT SET',
    redirectUri: process.env.WORKDAY_REDIRECT_URI,
    environment: process.env.NODE_ENV
  });

  // Check if required environment variables are set
  if (!process.env.WORKDAY_CLIENT_ID) {
    console.error('WORKDAY_CLIENT_ID is not set');
    return new Response(JSON.stringify({ 
      error: 'configuration_error',
      message: 'WORKDAY_CLIENT_ID environment variable is not configured'
    }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  if (!process.env.WORKDAY_CLIENT_SECRET) {
    console.error('WORKDAY_CLIENT_SECRET is not set');
    return new Response(JSON.stringify({ 
      error: 'configuration_error',
      message: 'WORKDAY_CLIENT_SECRET environment variable is not configured'
    }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const redirectUri = process.env.WORKDAY_REDIRECT_URI ;

  // Build Okta authorization URL
  const authorizeUrl = new URL(process.env.WORKDAY_AUTHORIZATION_ENDPOINT);
  authorizeUrl.searchParams.set('response_type', 'code');
  authorizeUrl.searchParams.set('client_id', process.env.WORKDAY_CLIENT_ID);
  authorizeUrl.searchParams.set('redirect_uri', redirectUri);
  authorizeUrl.searchParams.set('scope', 'openid profile email');
  authorizeUrl.searchParams.set('state', state);
  authorizeUrl.searchParams.set('response_mode', 'query');

  console.log('Redirecting to Okta authorization:', authorizeUrl.toString());

  return Response.redirect(authorizeUrl.toString(), 302);
}

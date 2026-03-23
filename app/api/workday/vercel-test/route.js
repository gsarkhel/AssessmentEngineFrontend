// app/api/workday/vercel-test/route.js
export async function GET() {
  // Test if we can build the authorization URL
  const authEndpoint = process.env.WORKDAY_AUTHORIZATION_ENDPOINT;
  const clientId = process.env.WORKDAY_CLIENT_ID;
  const redirectUri = process.env.WORKDAY_REDIRECT_URI;

  const testUrl = new URL(authEndpoint );
  testUrl.searchParams.set('response_type', 'code');
  testUrl.searchParams.set('client_id', clientId || 'test');
  testUrl.searchParams.set('redirect_uri', redirectUri );
  testUrl.searchParams.set('scope', 'openid profile email');
  testUrl.searchParams.set('state', 'test-state');
  testUrl.searchParams.set('auth_method', 'sso');

  return new Response(JSON.stringify({
    success: true,
    testUrl: testUrl.toString(),
    environment: {
      authEndpoint: authEndpoint || 'NOT_SET',
      clientId: clientId ? 'SET' : 'NOT_SET',
      redirectUri: redirectUri || 'NOT_SET',
      nodeEnv: process.env.NODE_ENV,
      vercelUrl: process.env.VERCEL_URL
    },
    expectedWorkdayUrl: authEndpoint && clientId && redirectUri ? 
      `${authEndpoint}?auth_method=sso&scope=openid%20profile%20email&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}&client_id=${clientId}` : 
      'Cannot build - missing environment variables'
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}

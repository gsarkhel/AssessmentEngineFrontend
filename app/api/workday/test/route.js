// app/api/workday/test/route.js
export async function GET() {
  const config = {
    clientId: process.env.WORKDAY_CLIENT_ID,
    redirectUri: process.env.WORKDAY_REDIRECT_URI,
    authorizationEndpoint: process.env.WORKDAY_AUTHORIZATION_ENDPOINT,
    tokenUrl: process.env.WORKDAY_TOKEN_URL,
    restApiEndpoint: process.env.WORKDAY_REST_API_ENDPOINT,
    environment: process.env.NODE_ENV,
    nextAuthUrl: process.env.NEXTAUTH_URL
  };

  // Check if all required environment variables are set
  const missingVars = [];
  if (!config.clientId) missingVars.push('WORKDAY_CLIENT_ID');
  if (!config.redirectUri) missingVars.push('WORKDAY_REDIRECT_URI');
  if (!config.authorizationEndpoint) missingVars.push('WORKDAY_AUTHORIZATION_ENDPOINT');
  if (!config.tokenUrl) missingVars.push('WORKDAY_TOKEN_URL');

  const status = missingVars.length === 0 ? 'ready' : 'missing_config';
  
  return new Response(JSON.stringify({
    status,
    config: {
      ...config,
      clientId: config.clientId ? `${config.clientId.substring(0, 10)}...` : null,
      redirectUri: config.redirectUri,
      authorizationEndpoint: config.authorizationEndpoint,
      tokenUrl: config.tokenUrl,
      restApiEndpoint: config.restApiEndpoint,
      environment: config.environment,
      nextAuthUrl: config.nextAuthUrl
    },
    missingVars,
    checklist: {
      workdayRedirectUriMatches: config.redirectUri === process.env.WORKDAY_REDIRECT_URI,
      clientIdSet: !!config.clientId,
      clientSecretSet: !!process.env.WORKDAY_CLIENT_SECRET,
      authorizationEndpointSet: !!config.authorizationEndpoint,
      tokenUrlSet: !!config.tokenUrl,
      usingHttps: config.redirectUri?.startsWith('https://'),
      stagingEnvironment: config.environment === 'staging',
      nextAuthUrlConfigured: !!config.nextAuthUrl,
      redirectUriHttps: config.redirectUri?.startsWith('https://'),
      authorizationEndpointHttps: config.authorizationEndpoint?.startsWith('https://'),
      tokenUrlHttps: config.tokenUrl?.startsWith('https://')
    },
    warnings: {
      redirectUriMismatch: config.redirectUri !== process.env.WORKDAY_REDIRECT_URI,
      nextAuthUrlMismatch: config.nextAuthUrl !== config.redirectUri?.replace('/api/workday/callback', '')
    }
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const authMethod = searchParams.get('auth_method') || 'oauth'; // oauth, sso, mfa, external
  
  const clientId = process.env.WORKDAY_CLIENT_ID;
  const redirectUri = process.env.WORKDAY_REDIRECT_URI;
  const authorizationEndpoint = process.env.WORKDAY_AUTHORIZATION_ENDPOINT;
  
  // Generate a random state parameter for security
  const state = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  
  // Base authorization URL
  let authUrl = `${authorizationEndpoint}?response_type=code&client_id=${clientId}&redirect_uri=${redirectUri}&state=${state}`;
  
  // Add scopes based on authentication method
  let scopes = ['openid', 'profile', 'email'];
  
  switch (authMethod) {
    case 'sso':
      scopes.push('sso');
      break;
    case 'mfa':
      scopes.push('mfa');
      break;
    case 'external':
      scopes.push('external_directory');
      break;
    default:
      // Standard OAuth flow
      break;
  }
  
  // Add scopes to URL
  if (scopes.length > 0) {
    authUrl += `&scope=${encodeURIComponent(scopes.join(' '))}`;
  }
  
  // Add authentication method as a parameter for tracking
  authUrl += `&auth_method=${encodeURIComponent(authMethod)}`;
  
  // Add additional parameters for MFA users
  if (authMethod === 'mfa') {
    authUrl += '&acr_values=mfa';
  }
  
  console.log(`🔄 Generating authorization URL for ${authMethod} authentication`);
  
  return Response.json({ 
    authUrl, 
    state,
    authMethod,
    scopes: scopes.join(' ')
  });
}

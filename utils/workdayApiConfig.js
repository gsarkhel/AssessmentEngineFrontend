// Workday API Configuration - Separate from standard login API
export const getWorkdayApiConfig = () => {
  const env = process.env.NODE_ENV || 'development';
  
  // Use environment-specific Workday API URL if provided
  if (process.env.NEXT_PUBLIC_WORKDAY_API_BASE_URL) {
    return {
      baseUrl: process.env.NEXT_PUBLIC_WORKDAY_API_BASE_URL,
      authUrl: `${process.env.NEXT_PUBLIC_WORKDAY_API_BASE_URL}/auth`,
      tokenUrl: `${process.env.NEXT_PUBLIC_WORKDAY_API_BASE_URL}/token`,
      userUrl: `${process.env.NEXT_PUBLIC_WORKDAY_API_BASE_URL}/user`,
    };
  }
  
  // Fallback to environment-specific Workday defaults
  switch (env) {
    case 'production':
      return {
        baseUrl: 'https://workday-prod.mediantlabs.com/api',
        authUrl: 'https://workday-prod.mediantlabs.com/api/auth',
        tokenUrl: 'https://workday-prod.mediantlabs.com/api/token',
        userUrl: 'https://workday-prod.mediantlabs.com/api/user',
      };
    case 'staging':
      return {
        baseUrl: 'https://workday-staging.mediantlabs.com/api',
        authUrl: 'https://workday-staging.mediantlabs.com/api/auth',
        tokenUrl: 'https://workday-staging.mediantlabs.com/api/token',
        userUrl: 'https://workday-staging.mediantlabs.com/api/user',
      };
    default: // development
      return {
        baseUrl: 'https://workday-dev.mediantlabs.com/api',
        authUrl: 'https://workday-dev.mediantlabs.com/api/auth',
        tokenUrl: 'https://workday-dev.mediantlabs.com/api/token',
        userUrl: 'https://workday-dev.mediantlabs.com/api/user',
      };
  }
};

// Workday OAuth Configuration
export const getWorkdayOAuthConfig = () => {
  return {
    clientId: process.env.WORKDAY_CLIENT_ID,
    clientSecret: process.env.WORKDAY_CLIENT_SECRET,
    redirectUri: process.env.WORKDAY_REDIRECT_URI, //|| 'http://localhost:3000/api/workday/callback',
    authorizationEndpoint: process.env.WORKDAY_AUTHORIZATION_ENDPOINT ,//|| 'https://impl.workday.com/tenant/authorize',
    tokenEndpoint: process.env.WORKDAY_TOKEN_ENDPOINT, //|| 'https://wd2-impl-services1.workday.com/ccx/oauth2/tenant/token',
    apiBase: process.env.WORKDAY_API_BASE , //|| 'https://wd2-impl-services1.workday.com/ccx/api/v1/tenant',
  };
};

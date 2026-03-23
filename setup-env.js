const fs = require('fs');
const path = require('path');

// Generate a random secret for NextAuth
function generateSecret(length = 32) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

const envContent = `# NextAuth Configuration
NODE_ENV=production
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=${generateSecret()}

# Laravel API Configuration
NEXTAUTH_URL=https://wabtecassessmentengine.com
NEXT_PUBLIC_API_BASE_URL=https://wabtecassessmentengine.com
TOKEN_REFRESH_BUFFER_MINUTES=5
NEXT_PUBLIC_BASE_URL=https://wabtecassessmentengine.com

# Workday OAuth Configuration

WORKDAY_CLIENT_ID=0oa1rnkpqk9oiuhNQ358
WORKDAY_CLIENT_SECRET=vIumN-44Ez-6L_iULTP4EhuBxQV9oKcbM516_maf2nOKM7mVibLsh7dgA42t9Wyc
WORKDAY_AUTHORIZATION_ENDPOINT=https://wabtec.okta.com/oauth2/default/v1/authorize

WORKDAY_TOKEN_ENDPOINT=https://wabtec.okta.com/oauth2/default/v1/token
WORKDAY_LoginURL=https://wabtecassessmentengine.com/login
WORKDAY_REDIRECT_URI=https://wabtecassessmentengine.com/workday/callback
SSO_LOGIN_ENDPOINT=https://lms.wabtecassessmentengine.com/api/sso-login
`;

// NODE_ENV=production
// NEXT_PUBLIC_ENV=dev
// PORT=3000

// # NextAuth Configuration
// NEXTAUTH_URL=https://wabtecassessmentengine.com
// NEXTAUTH_SECRET=mnWtyJoiQmHbn35aqnC4eiSYqauN8Ehd
// TOKEN_REFRESH_BUFFER_MINUTES=5  # Refresh 5 minutes before expiry
// # Laravel API Configuration
// NEXT_PUBLIC_API_BASE_URL=https://lms.wabtecassessmentengine.com

// NEXT_PUBLIC_BASE_URL=https://wabtecassessmentengine.com

// WORKDAY_CLIENT_ID=0oa1rnkpqk9oiuhNQ358
// WORKDAY_CLIENT_SECRET=vIumN-44Ez-6L_iULTP4EhuBxQV9oKcbM516_maf2nOKM7mVibLsh7dgA42t9Wyc
// WORKDAY_AUTHORIZATION_ENDPOINT=https://wabtec.okta.com/oauth2/default/v1/authorize

// WORKDAY_TOKEN_ENDPOINT=https://wabtec.okta.com/oauth2/default/v1/token
// WORKDAY_LoginURL=https://wabtecassessmentengine.com/login
// WORKDAY_REDIRECT_URI=https://wabtecassessmentengine.com/workday/callback
// SSO_LOGIN_ENDPOINT=https://lms.wabtecassessmentengine.com/api/sso-login

const envPath = path.join(__dirname, '.env.local');

try {
  fs.writeFileSync(envPath, envContent);
  console.log('✅ .env.local file created successfully!');
  console.log('📝 Please restart your development server for the changes to take effect.');
  console.log('🔑 NextAuth secret has been generated and configured.');
} catch (error) {
  console.error('❌ Error creating .env.local file:', error.message);
  console.log('📝 Please create a .env.local file manually with the following content:');
  console.log('\n' + envContent);
}

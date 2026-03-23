import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

// Import API base URL from axios configuration
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "https://lms.mediantlabs.com";

// Use a proper secret - in production, this should be a strong random string
const secret = process.env.NEXTAUTH_SECRET || "your-super-secret-nextauth-key-change-this-in-production";

// Validate critical environment variables
if (!process.env.NEXTAUTH_SECRET && process.env.NODE_ENV === 'production') {
  console.error('❌ CRITICAL: NEXTAUTH_SECRET is not set in production!');
  console.error('❌ This will cause login to fail. Please set NEXTAUTH_SECRET in your environment variables.');
}

if (!process.env.NEXTAUTH_URL && process.env.NODE_ENV === 'production') {
  console.error('❌ WARNING: NEXTAUTH_URL is not set in production!');
  console.error('❌ This may cause callback URLs to be incorrect. Please set NEXTAUTH_URL to your production domain.');
}

// Log environment configuration (without sensitive data)
console.log('🔍 NextAuth Configuration:');
console.log('🔍 NEXTAUTH_URL:', process.env.NEXTAUTH_URL || 'NOT SET (will use default)');
console.log('🔍 NEXTAUTH_SECRET:', process.env.NEXTAUTH_SECRET ? 'SET' : 'NOT SET (using fallback)');
console.log('🔍 API_BASE_URL:', process.env.NEXT_PUBLIC_API_BASE_URL || 'NOT SET (using fallback)');
console.log('🔍 NODE_ENV:', process.env.NODE_ENV || 'NOT SET');

// Configuration for token refresh timing
const REFRESH_BUFFER_MINUTES = parseInt(process.env.TOKEN_REFRESH_BUFFER_MINUTES || "5"); // Refresh 5 minutes before expiry
const PERIODIC_REFRESH_MINUTES = parseInt(process.env.PERIODIC_REFRESH_MINUTES || "30"); // Refresh every 30 minutes

// Token refresh function
async function refreshAccessToken(token) {
  try {
    console.log(`🔄 Starting token refresh process...`);
    console.log(`🔄 Current token expiry: ${new Date(token.accessTokenExpires).toISOString()}`);
    console.log(`🔄 Current time: ${new Date().toISOString()}`);
    console.log(`🔄 Token expired: ${Date.now() >= token.accessTokenExpires ? 'YES' : 'NO'}`);
    
    // Use the current access token for authentication in the refresh call
    console.log(`🔄 Calling refresh API with current access token`);
    
    const response = await fetch(`${API_BASE_URL}/api/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "Authorization": `Bearer ${token.accessToken}`,
      },
      // Add credentials to ensure cookies are sent
      credentials: 'include',
    });

    console.log(`🔄 Refresh API response status: ${response.status}`);
    console.log(`🔄 Refresh API response headers:`, Object.fromEntries(response.headers.entries()));

    // Check if response is JSON
    const contentType = response.headers.get("content-type");
    if (!contentType || !contentType.includes("application/json")) {
      console.error(`Token refresh failed: Non-JSON response (${response.status}):`, contentType);
      return {
        ...token,
        error: "RefreshAccessTokenError",
        critical: true,
      };
    }

    let data;
    try {
      data = await response.json();
    } catch (jsonError) {
      console.error("Token refresh failed: Invalid JSON response:", jsonError);
      return {
        ...token,
        error: "RefreshAccessTokenError",
        critical: true,
      };
    }

    if (!response.ok) {
      console.error(`❌ Token refresh failed with status ${response.status}`);
      console.error(`❌ Response data:`, data);
      console.error(`❌ Response status text:`, response.statusText);
      console.error(`❌ Request headers sent:`, {
        "Content-Type": "application/json",
        Accept: "application/json",
        "Authorization": `Bearer ${token.accessToken ? 'Present' : 'Missing'}`,
      });
      
      // Check if it's a critical error that should kill the session
      if (response.status === 401 || response.status === 403) {
        console.error("❌ Unauthorized/Forbidden - access token is no longer valid for refresh");
        return {
          ...token,
          error: "RefreshAccessTokenError",
          critical: true, // Mark as critical error - user needs to re-login
        };
      }
      
      // For server errors (5xx) or other errors, return the old token so we can retry later
      console.warn(`⚠️ Token refresh failed with status ${response.status}, keeping old token for retry`);
      return {
        ...token,
        error: "RefreshAccessTokenError",
        critical: false, // Not critical, can retry
      };
    }

    console.log(`✅ Refresh API response successful!`);
    console.log(`✅ Response data:`, data);

    if (!(data.access_token || data.accessToken)) {
      console.warn("⚠️ No access token in refresh response, keeping old token for retry");
      console.warn("⚠️ Available fields in response:", Object.keys(data));
      return {
        ...token,
        error: "RefreshAccessTokenError",
        critical: false, // Not critical, can retry
      };
    }

    const newAccessToken = data.access_token || data.accessToken;
    const expiresInRaw = data.expires_in || data.expiresIn;
    const expiresIn = typeof expiresInRaw === "number" && !Number.isNaN(expiresInRaw)
      ? expiresInRaw
      : 3600;

    console.log("✅ Token refresh successful:", {
      hasNewAccessToken: !!newAccessToken,
      expiresIn: expiresIn,
      newExpiryTime: new Date(Date.now() + expiresIn * 1000),
      refreshedAt: new Date().toISOString(),
      responseFields: Object.keys(data)
    });
  
    // Return the complete updated token object
    return {
      ...token,
      accessToken: newAccessToken,
      accessTokenExpires: Date.now() + expiresIn * 1000,
      error: null, // Clear any previous errors
      critical: false, // Clear critical flag
      lastRefreshed: Date.now(), // Track when token was last refreshed
    };
  } catch (error) {
    console.error("Network error during token refresh:", error.message);
    // For network errors, return the old token so we can retry later
    return {
      ...token,
      error: "RefreshAccessTokenError",
      critical: false, // Not critical, can retry
    };
  }
}

export const authOptions = {
  providers: [
    CredentialsProvider({
      name: "Laravel Login",
      id: "login",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        console.log("authOptions nextauth login callback");
        console.log("🔍 API_BASE_URL:", API_BASE_URL);
        console.log("🔍 Environment check - NEXT_PUBLIC_API_BASE_URL:", process.env.NEXT_PUBLIC_API_BASE_URL);
        console.log("🔍 Login endpoint:", `${API_BASE_URL}/api/login`);
        console.log("🔍 NODE_ENV:", process.env.NODE_ENV);
        console.log("🔍 NEXTAUTH_URL:", process.env.NEXTAUTH_URL || 'NOT SET');

        try {
          // Add timeout for production to prevent hanging requests
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
          
          console.log("🔍 Attempting to fetch login API...");
          console.log("🔍 Fetch URL:", `${API_BASE_URL}/api/login`);
          console.log("🔍 Server environment:", {
            NODE_ENV: process.env.NODE_ENV,
            hasNEXTAUTH_URL: !!process.env.NEXTAUTH_URL,
          });
          
          let res;
          try {
            res = await fetch(`${API_BASE_URL}/api/login`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
              },
              body: JSON.stringify({
                email: credentials?.email,
                password: credentials?.password,
              }),
              signal: controller.signal,
            });
          } catch (fetchError) {
            clearTimeout(timeoutId);
            console.error("❌ Fetch error details:", {
              name: fetchError?.name,
              message: fetchError?.message,
              code: fetchError?.code,
              cause: fetchError?.cause,
              stack: fetchError?.stack,
            });
            
            // Check if it's a network/DNS error
            if (fetchError?.code === 'ENOTFOUND' || fetchError?.code === 'ECONNREFUSED' || fetchError?.message?.includes('getaddrinfo')) {
              console.error("❌ DNS/Network Error: Cannot resolve or connect to API server");
              console.error("❌ This usually means:");
              console.error("   1. The API server is down or unreachable");
              console.error("   2. DNS cannot resolve the domain name");
              console.error("   3. Firewall is blocking the connection");
              console.error("   4. SSL certificate issues");
              return null;
            }
            
            // Check if it's a timeout
            if (fetchError?.name === 'AbortError' || fetchError?.message?.includes('timeout')) {
              console.error("❌ Request timeout: API server did not respond within 30 seconds");
              return null;
            }
            
            // Generic fetch error
            console.error("❌ Fetch failed:", fetchError?.message || 'Unknown error');
            return null;
          }
          
          clearTimeout(timeoutId);

          console.log("🔍 Login API json string:", JSON.stringify({
            email: credentials?.email,
            password: credentials?.password ? '***' : '',
          }));
          console.log("🔍 Login API response status:", res.status);
          console.log("🔍 Login API response statusText:", res.statusText);
          console.log("🔍 Login API response headers:", Object.fromEntries(res.headers.entries()));
          
          // Log CORS headers if present (common production issue)
          if (res.headers.get('access-control-allow-origin')) {
            console.log("🔍 CORS header present:", res.headers.get('access-control-allow-origin'));
          }

          // Check for HTTP error status codes first
          if (!res.ok) {
            console.error(`❌ Login API failed with status ${res.status}:`, res.statusText);
            
            // Check if response is JSON for error details
            const contentType = res.headers.get("content-type");
            if (contentType && contentType.includes("application/json")) {
              try {
                const errorData = await res.json();
                console.error("❌ Login error details:", errorData);
                return null; // Return null to prevent login on any error
              } catch (jsonError) {
                console.error("❌ Failed to parse error response:", jsonError);
              }
            }
            return null; // Return null for any non-OK response
          }

          // Check if response is JSON
          const contentType = res.headers.get("content-type");
          if (!contentType || !contentType.includes("application/json")) {
            console.error(`Login API failed: Non-JSON response (${res.status}):`, contentType);
            return null;
          }

          let data;
          try {
            data = await res.json();
          } catch (jsonError) {
            console.error("Login API failed: Invalid JSON response:", jsonError);
            return null;
          }
          console.log("api resp--->", data);
          console.log("🔍 Login response analysis:");
          console.log("🔍 Has access_token:", !!data.access_token);
          console.log("🔍 Has refresh_token:", !!data.refresh_token);
          console.log("🔍 Response keys:", Object.keys(data));

          // Check for login errors first - if there's an error message, return null to prevent login
          if (data?.message && (data.message.includes("wrong credentials") || data.message.includes("Account is inactive") || data.message.includes("Login failed"))) {
            console.error("❌ Login failed:", data.message);
            return null;
          }

          // Check for errors array
          if (data?.errors) {
            console.error("❌ Login failed with errors:", data.errors);
            return null;
          }

          // Check if response is successful and has access token
          if (data?.access_token) {
            const expiresInRaw = data.expires_in || data.expiresIn;
            const expiresIn = typeof expiresInRaw === "number" && !Number.isNaN(expiresInRaw)
              ? expiresInRaw
              : 3600;

            // Try to get user data from the login response first
            let userData = {
              id: data.user?.id || data.id || "1",
              name: data.user?.name || data.name || credentials?.email?.split('@')[0] || "User",
              email: data.user?.email || data.email || credentials?.email,
            };

            // If we have an access token, try to fetch the user profile
            if (data.access_token) {
              try {
                const profileResponse = await fetch(`${API_BASE_URL}/api/me`, {
                  method: "GET",
                  headers: {
                    "Authorization": `Bearer ${data.access_token}`,
                    "Accept": "application/json",
                  },
                });

                if (profileResponse.ok) {
                  // Check if response is JSON
                  const profileContentType = profileResponse.headers.get("content-type");
                  if (profileContentType && profileContentType.includes("application/json")) {
                    try {
                      const profileData = await profileResponse.json();
                      if (profileData?.data) {
                        userData = {
                          id: profileData.data.id?.toString() || userData.id,
                          name: profileData.data.name || profileData.data.first_name || userData.name,
                          email: profileData.data.email || userData.email,
                        };
                      }
                    } catch (profileJsonError) {
                      console.warn("Profile API returned invalid JSON:", profileJsonError);
                      // Continue with the data we have from login response
                    }
                  } else {
                    console.warn("Profile API returned non-JSON response:", profileContentType);
                    // Continue with the data we have from login response
                  }
                }
              } catch (error) {
                console.warn("Error fetching user profile:", error);
                // Continue with the data we have from login response
              }
            }

            const userObject = {
              id: userData.id,
              name: userData.name,
              email: userData.email,
              accessToken: data.access_token,
              expiresIn,
            };
            
            console.log("🔍 User object created:");
            console.log("🔍 Has accessToken:", !!userObject.accessToken);
            console.log("🔍 ExpiresIn:", userObject.expiresIn);
            
            return userObject;
          }

          // If we reach here, login was not successful
          console.error("❌ Login failed: No access token received");
          return null;
        } catch (error) {
          console.error("❌ NextAuth authorize error:", error);
          console.error("❌ Error message:", error.message);
          console.error("❌ Error stack:", error.stack);
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, account, trigger }) {
      try {
        console.log(`🔍 JWT Callback triggered:`);
        console.log(`🔍 Has account:`, !!account);
        console.log(`🔍 Has user:`, !!user);
        console.log(`🔍 Has token:`, !!token);
        console.log(`🔍 Token authMethod:`, token?.authMethod);
        console.log(`🔍 Trigger:`, trigger);
        
        // PRIORITY: Check if Workday session is active - if so, STOP NextAuth processing immediately
        // This prevents NextAuth from updating/clearing Workday sessions
        if (token?.authMethod === 'workday' && token?.sessionId) {
          console.log(`🛑 Workday session active - STOPPING NextAuth flow completely`);
          // Return token as-is, don't process any NextAuth logic
          // NextAuth should not modify Workday sessions in any way
          return token;
        }
        
        // On first sign in
        if (account && user) {
          // If this is a Workday login, mark it and return early
          if (user.authMethod === 'workday' || account.provider === 'workday') {
            console.log(`🛑 Workday login detected - stopping NextAuth token creation`);
            return {
              ...token,
              authMethod: 'workday',
              sessionId: user.sessionId,
              error: null,
              critical: false,
            };
          }
          
          console.log(`🔍 First sign in - creating new token`);
          const newToken = {
            ...token,
            accessToken: user.accessToken,
            accessTokenExpires: Date.now() + user.expiresIn * 1000,
            user: {
              id: user.id,
              name: user.name,
              email: user.email,
            },
            // Handle Workday session ID if present
            sessionId: user.sessionId,
            authMethod: user.authMethod || account.provider,
            error: null,
            critical: false,
          };
          console.log(`🔍 New token created with expiry:`, new Date(newToken.accessTokenExpires).toISOString());
          return newToken;
        }

        // Handle Workday sessions differently - they don't need token refresh
        // This is a secondary check (already checked above, but keeping for safety)
        if (token.authMethod === 'workday' && token.sessionId) {
          console.log(`🛑 Workday session detected - skipping all NextAuth processing`);
          // For Workday sessions, we don't refresh tokens - they're managed by the session storage
          // Just return the token as-is, the session callback will load fresh data from storage
          // DO NOT process any NextAuth logic that might modify the session
          return token;
        }

        // Force refresh when triggered by client-side update
        // BUT: NEVER refresh Workday sessions - they're managed separately
        if (trigger === 'update') {
          // Double-check: if Workday, don't process
          if (token.authMethod === 'workday' && token.sessionId) {
            console.log(`🛑 Workday session - blocking client-side update trigger`);
            return token;
          }
          
          console.log(`🔄 Force refresh triggered by client-side update`);
          
          // Check if the token was recently refreshed (within last 30 seconds)
          // This prevents double refresh when auto-refresh just updated the token
          if (token.lastRefreshed) {
            const now = Date.now();
            const timeSinceRefresh = now - token.lastRefreshed;
            
            if (timeSinceRefresh < 30000) { // 30 seconds
              console.log(`🔍 Token was recently refreshed (${Math.round(timeSinceRefresh/1000)}s ago), skipping refresh to prevent double refresh`);
              return token;
            }
          }
          
          return await refreshAccessToken(token);
        }

        // Check if access token is expired or about to expire (configurable buffer)
        // BUT: NEVER refresh Workday sessions
        const now = Date.now();
        const bufferTime = now + (REFRESH_BUFFER_MINUTES * 60 * 1000); // Refresh 5 minutes before expiry
        
        console.log(`🔍 Token expiry check:`);
        console.log(`🔍 Current time:`, new Date(now).toISOString());
        console.log(`🔍 Token expires:`, new Date(token.accessTokenExpires).toISOString());
        console.log(`🔍 Buffer time:`, new Date(bufferTime).toISOString());
        console.log(`🔍 Token expires > bufferTime:`, token.accessTokenExpires > bufferTime);
        
        // Check for periodic refresh (every 30 minutes)
        const timeSinceLastRefresh = token.lastRefreshed ? now - token.lastRefreshed : 0;
        const periodicRefreshTime = PERIODIC_REFRESH_MINUTES * 60 * 1000; // 30 minutes
        
        console.log(`🔍 Periodic refresh check:`);
        console.log(`🔍 Time since last refresh:`, Math.floor(timeSinceLastRefresh / 1000), 'seconds');
        console.log(`🔍 Periodic refresh interval:`, PERIODIC_REFRESH_MINUTES, 'minutes');
        
        // Force refresh if 30 minutes have passed since last refresh
        // BUT: NEVER refresh Workday sessions
        if (timeSinceLastRefresh >= periodicRefreshTime) {
          if (token.authMethod === 'workday' && token.sessionId) {
            console.log(`🛑 Workday session - blocking periodic refresh`);
            return token;
          }
          console.log(`🔄 30-minute periodic refresh triggered`);
          return await refreshAccessToken(token);
        }
        
        if (token.accessTokenExpires > bufferTime) {
          // Token is still valid with buffer time remaining
          console.log(`🔍 Token still valid - no refresh needed`);
          return token;
        }

        // Token is expired or about to expire within buffer time
        // BUT: NEVER refresh Workday sessions
        if (token.authMethod === 'workday' && token.sessionId) {
          console.log(`🛑 Workday session - blocking expired token refresh`);
          return token;
        }
        
        const timeUntilExpiry = Math.floor((token.accessTokenExpires - now) / 1000);
        
        // If token is already expired, we can still try to refresh using the expired token
        // The refresh API might accept expired tokens for a short grace period
        if (now >= token.accessTokenExpires) {
          console.log(`❌ Access token has expired ${Math.abs(timeUntilExpiry)} seconds ago, attempting refresh...`);
        } else {
          console.log(`🔄 Token expires in ${timeUntilExpiry} seconds (buffer: ${REFRESH_BUFFER_MINUTES}min), attempting proactive refresh...`);
        }
        
        // Attempt to refresh using the current access token
        console.log(`🔄 Calling refreshAccessToken...`);
        return await refreshAccessToken(token);
      } catch (err) {
        console.error('NextAuth jwt callback error:', err, { token, user });
        return {
          ...token,
          error: "RefreshAccessTokenError",
          critical: false,
        };
      }
    },

    async session({ session, token }) {
      try {
        console.log(`🔍 Session Callback triggered:`);
        console.log(`🔍 Token error:`, token?.error);
        console.log(`🔍 Token critical:`, token?.critical);
        console.log(`🔍 Token authMethod:`, token?.authMethod);
        console.log(`🔍 Token accessToken:`, token?.accessToken ? 'Present' : 'Missing');
        console.log(`🔍 Token accessTokenExpires:`, token?.accessTokenExpires ? new Date(token.accessTokenExpires).toISOString() : 'Missing');
        
        // PRIORITY: If Workday session is active, STOP NextAuth session processing
        // NextAuth should only READ from Workday sessions, never update them
        if (token?.authMethod === 'workday' && token?.sessionId) {
          console.log(`🛑 Workday session active in session callback - READ ONLY mode`);
          // Only read from Workday session storage, don't modify anything
          // The session callback below will handle reading Workday data
        }
        
        // If there's a refresh error, handle it appropriately
        if (token.error === "RefreshAccessTokenError") {
          // For Workday sessions, we don't need to refresh tokens - they're managed separately
          if (token.authMethod === 'workday' && token.sessionId) {
            // Continue processing Workday session data from storage
          } else {
            // For regular NextAuth sessions, only pass critical errors to the client
            // Non-critical errors should be handled silently with retry logic
            if (token.critical === true) {
              session.error = token.error;
              session.critical = token.critical;
              console.log("Critical refresh error passed to client:", token.error);
              return session;
            } else {
              // For non-critical errors, don't pass the error to the client
              // The client-side refresh logic will handle retries
              console.log("Non-critical refresh error, not passing to client - will retry");
            }
          }
        }

        // Set basic session data
        session.user = token.user;
        session.accessToken = token.accessToken;
        session.accessTokenExpires = token.accessTokenExpires;
        session.error = token.error;
        session.critical = token.critical;
        session.authMethod = token.authMethod;
        
        // Handle Workday session data
        // NOTE: NextAuth only READS from Workday sessions, never updates them
        // This ensures Workday session updates don't interfere with NextAuth flow
        if (token.authMethod === 'workday' && token.sessionId) {
          try {
            // Fetch Workday tokens from server-side storage (READ ONLY - no modifications)
            const { SessionStorage } = await import('../../../utils/sessionStorage.js');
            const workdaySession = SessionStorage.getSession(token.sessionId);

            if (workdaySession && workdaySession.userInfo && Object.keys(workdaySession.userInfo).length > 0) {
              // Only set if session has valid userInfo (not empty)
              session.workdayUserInfo = workdaySession.userInfo;
              session.accessToken = workdaySession.accessToken;
              session.accessTokenExpires = Date.now() + (workdaySession.expiresIn * 1000);
              session.error = null; // Clear any errors for valid Workday sessions
            } else {
              console.warn('⚠️ Workday session exists but has no valid userInfo');
              session.error = workdaySession ? "Workday session has no user data" : "Workday session expired";
            }
          } catch (storageError) {
            console.error("Failed to load Workday session:", storageError);
            session.error = "Failed to load Workday session";
          }
        }

        console.log(`🔍 Session updated successfully:`);
        console.log(`🔍 Session accessToken:`, session?.accessToken ? 'Present' : 'Missing');
        console.log(`🔍 Session accessTokenExpires:`, session?.accessTokenExpires ? new Date(session.accessTokenExpires).toISOString() : 'Missing');
        console.log(`🔍 Session error:`, session?.error);

        return session;
      } catch (err) {
        console.error("Session callback error:", err);
        // Return a session with error instead of throwing
        session.error = "SessionError";
        return session;
      }
    },
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: "/login",
    signOut: "/login",
    error: "/login",
  },
  secret,
  // Explicitly set the base URL - critical for server deployment
  // NextAuth uses this for generating callback URLs
  url: process.env.NEXTAUTH_URL || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'),
  // CRITICAL for production: trustHost allows NextAuth to work behind proxies/load balancers
  trustHost: true,
  // Cookie configuration - secure only when using HTTPS
  useSecureCookies: process.env.NEXTAUTH_URL?.startsWith('https://') ?? false,
  cookies: {
    sessionToken: {
      name: process.env.NEXTAUTH_URL?.startsWith('https://') 
        ? '__Secure-next-auth.session-token' 
        : 'next-auth.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NEXTAUTH_URL?.startsWith('https://') ?? false,
      },
    },
    callbackUrl: {
      name: process.env.NEXTAUTH_URL?.startsWith('https://')
        ? '__Secure-next-auth.callback-url'
        : 'next-auth.callback-url',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NEXTAUTH_URL?.startsWith('https://') ?? false,
      },
    },
    csrfToken: {
      name: process.env.NEXTAUTH_URL?.startsWith('https://')
        ? '__Host-next-auth.csrf-token'
        : 'next-auth.csrf-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NEXTAUTH_URL?.startsWith('https://') ?? false,
      },
    },
  },
  debug: process.env.NODE_ENV === "development", // optional: remove in production
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };

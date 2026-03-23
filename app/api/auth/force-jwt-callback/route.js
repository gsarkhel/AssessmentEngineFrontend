import { NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';

export async function POST(request) {
  try {
    console.log('🔄 Force JWT callback API called');
    
    // Get the current token
    const token = await getToken({ 
      req: request, 
      secret: process.env.NEXTAUTH_SECRET || "your-super-secret-nextauth-key-change-this-in-production"
    });

    if (!token) {
      return NextResponse.json({ error: 'No token found' }, { status: 401 });
    }

    console.log('🔍 Current token:', {
      hasAccessToken: !!token.accessToken,
      accessTokenExpires: new Date(token.accessTokenExpires).toISOString(),
      authMethod: token.authMethod
    });

    // Simulate the JWT callback logic
    const now = Date.now();
    const TEST_BUFFER_MINUTES = 525600; // 1 year in minutes - forces refresh for testing
    const bufferTime = now + (TEST_BUFFER_MINUTES * 60 * 1000);
    
    console.log(`🔍 Token expiry check:`);
    console.log(`🔍 Current time:`, new Date(now).toISOString());
    console.log(`🔍 Token expires:`, new Date(token.accessTokenExpires).toISOString());
    console.log(`🔍 Buffer time:`, new Date(bufferTime).toISOString());
    console.log(`🔍 Token expires > bufferTime:`, token.accessTokenExpires > bufferTime);
    
    if (token.accessTokenExpires > bufferTime) {
      console.log(`🔍 Token still valid - no refresh needed`);
      return NextResponse.json({ 
        message: 'Token still valid - no refresh needed',
        tokenExpires: new Date(token.accessTokenExpires).toISOString(),
        bufferTime: new Date(bufferTime).toISOString()
      });
    }

    // Token appears expired - call refresh API
    console.log(`🔄 TESTING MODE: Using large buffer to force refresh API call`);
    
    try {
      console.log(`🔄 Starting token refresh process...`);
      console.log(`🔄 Current token expiry: ${new Date(token.accessTokenExpires).toISOString()}`);
      console.log(`🔄 Current time: ${new Date().toISOString()}`);
      console.log(`🔄 Token expired: ${Date.now() >= token.accessTokenExpires ? 'YES' : 'NO'}`);
      
      // Call the refresh API
      const response = await fetch("https://assessmentenginedev.mediantlabs.com/api/refresh", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "Authorization": `Bearer ${token.accessToken}`,
        },
      });

      console.log(`🔄 Refresh API response status: ${response.status}`);
      console.log(`🔄 Refresh API response headers:`, Object.fromEntries(response.headers.entries()));

      if (!response.ok) {
        console.error(`❌ Token refresh failed with status ${response.status}`);
        const errorData = await response.text();
        console.error(`❌ Response data:`, errorData);
        
        return NextResponse.json({
          success: false,
          error: 'Refresh API failed',
          status: response.status,
          message: errorData
        }, { status: response.status });
      }

      const data = await response.json();
      console.log(`✅ Refresh API response successful!`);
      console.log(`✅ Response data:`, data);

      if (!(data.access_token || data.accessToken)) {
        console.warn("⚠️ No access token in refresh response");
        return NextResponse.json({
          success: false,
          error: 'No access token in response',
          data: data
        });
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

      return NextResponse.json({
        success: true,
        message: 'Refresh API called successfully',
        newToken: {
          accessToken: newAccessToken,
          expiresIn: expiresIn,
          newExpiryTime: new Date(Date.now() + expiresIn * 1000).toISOString()
        },
        originalToken: {
          accessToken: token.accessToken.substring(0, 20) + '...',
          expiresAt: new Date(token.accessTokenExpires).toISOString()
        }
      });

    } catch (refreshError) {
      console.error("Network error during token refresh:", refreshError.message);
      return NextResponse.json({
        success: false,
        error: 'Network error during refresh',
        message: refreshError.message
      }, { status: 500 });
    }

  } catch (error) {
    console.error('❌ Force JWT callback error:', error);
    return NextResponse.json({ 
      error: 'Force JWT callback failed',
      message: error.message 
    }, { status: 500 });
  }
}

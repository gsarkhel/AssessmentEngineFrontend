import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SessionStorage } from '../../../utils/sessionStorage.js';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('workday_session_id')?.value;
    
    console.log('🔍 GET /api/workday/session:', {
      hasSessionIdCookie: !!sessionId,
      sessionId: sessionId ? `${sessionId.substring(0, 20)}...` : 'Missing',
      allCookies: Array.from(cookieStore.getAll()).map(c => c.name)
    });
    
    if (!sessionId) {
      return NextResponse.json({
        error: 'No Workday session found',
        message: 'User is not authenticated with Workday',
        hasSessionIdCookie: false
      });
    }

    const session = SessionStorage.getSession(sessionId);
    
    if (!session) {
      return NextResponse.json({
        error: 'Workday session expired',
        message: 'Session not found or expired',
        hasSessionIdCookie: true,
        sessionId: sessionId
      });
    }

    // Calculate token expiration details
    const accessTokenExpires = session.expiresAt;
    const expires = new Date(session.expiresAt).toISOString();
    
    // Get the best userInfo - prefer merged userInfo, fallback to workdayUserInfo
    // Only declare once to avoid duplicate declaration errors
    const bestUserInfo = session.userInfo || session.workdayUserInfo;
    const hasValidUserInfo = bestUserInfo && Object.keys(bestUserInfo).length > 0;
    
    // Log session details for debugging with extensive validation
    console.log('🔍 Session details (GET /api/workday/session):', {
      hasUserInfo: !!session.userInfo,
      userInfoKeys: session.userInfo ? Object.keys(session.userInfo).length : 0,
      hasWorkdayUserInfo: !!session.workdayUserInfo,
      workdayUserInfoKeys: session.workdayUserInfo ? Object.keys(session.workdayUserInfo).length : 0,
      bestUserInfoKeys: bestUserInfo ? Object.keys(bestUserInfo).length : 0,
      hasAccessToken: !!session.accessToken,
      hasSsoToken: !!session.ssoToken,
      tokenType: session.tokenType,
      ssoToken: session.ssoToken ? (typeof session.ssoToken === 'string' ? session.ssoToken.substring(0, 20) + '...' : session.ssoToken) : null,
      accessTokenPrefix: session.accessToken ? session.accessToken.substring(0, 20) + '...' : null,
      workdayAccessTokenPrefix: session.workdayAccessToken ? session.workdayAccessToken.substring(0, 20) + '...' : null,
      expiresAt: new Date(session.expiresAt).toISOString(),
      isExpired: Date.now() > session.expiresAt,
      timeUntilExpiry: Math.floor((session.expiresAt - Date.now()) / 1000) + ' seconds',
      isValid: hasValidUserInfo && !!session.accessToken && Date.now() <= session.expiresAt,
      // Warning if session appears empty
      isEmpty: !hasValidUserInfo || !session.accessToken,
      updatedAt: session.updatedAt ? new Date(session.updatedAt).toISOString() : null
    });
    
    // CRITICAL: Warn if session is empty but not expired
    if (!hasValidUserInfo && Date.now() <= session.expiresAt) {
      console.error('❌ CRITICAL: Session exists but has no userInfo!', {
        sessionId,
        hasUserInfo: !!session.userInfo,
        hasWorkdayUserInfo: !!session.workdayUserInfo,
        hasAccessToken: !!session.accessToken,
        tokenType: session.tokenType,
        updatedAt: session.updatedAt ? new Date(session.updatedAt).toISOString() : null
      });
    }
    
    // Return complete session data
    // CRITICAL: If SSO token is available, use it as accessToken for API calls
    // This allows other API calls to use the SSO token for authentication
    // NOTE: This only affects Workday sessions, not NextAuth
    // Priority: 1) ssoToken field (string), 2) accessToken if tokenType is 'sso', 3) Detect SSO token by format (JWT issuer), 4) accessToken (Workday token)
    const hasSsoTokenField = !!session.ssoToken && typeof session.ssoToken === 'string';
    const hasSsoTokenType = session.tokenType === 'sso';
    
    // Additional check: Detect SSO token by JWT format (SSO tokens start with different payload)
    // SSO tokens from LMS have issuer "https://lms.mediantlabs.com/api/sso-login"
    // Workday tokens from Okta have issuer "https://wabtec.oktapreview.com/oauth2/default"
    let isSsoTokenByFormat = false;
    if (session.accessToken && typeof session.accessToken === 'string' && session.accessToken.includes('.')) {
      try {
        const tokenParts = session.accessToken.split('.');
        if (tokenParts.length === 3) {
          const base64Payload = tokenParts[1];
          const paddedPayload = base64Payload + '='.repeat((4 - base64Payload.length % 4) % 4);
          const payloadJson = Buffer.from(paddedPayload, 'base64').toString('utf-8');
          const payload = JSON.parse(payloadJson);
          // SSO tokens have issuer containing "lms.mediantlabs.com" or "sso-login"
          isSsoTokenByFormat = payload.iss && (
            payload.iss.includes('lms.mediantlabs.com') || 
            payload.iss.includes('sso-login')
          );
        }
      } catch (e) {
        // Ignore JWT parsing errors
      }
    }
    
    const apiAccessToken = hasSsoTokenField 
      ? session.ssoToken  // Use ssoToken field if it exists (most reliable)
      : (hasSsoTokenType && session.accessToken 
          ? session.accessToken  // Use accessToken if tokenType is 'sso'
          : (isSsoTokenByFormat && session.accessToken
              ? session.accessToken  // Use accessToken if detected as SSO token by format
              : session.accessToken)); // Fallback to accessToken (Workday token)
    
    const isUsingSsoToken = hasSsoTokenField || hasSsoTokenType || isSsoTokenByFormat;
    
    console.log('🔍 Token selection for API calls:', {
      hasSsoTokenField,
      hasSsoTokenType,
      isUsingSsoToken,
      tokenType: session.tokenType,
      apiAccessTokenPrefix: apiAccessToken ? apiAccessToken.substring(0, 20) + '...' : null,
      ssoTokenPrefix: session.ssoToken ? (typeof session.ssoToken === 'string' ? session.ssoToken.substring(0, 20) + '...' : 'not a string') : null,
      accessTokenPrefix: session.accessToken ? session.accessToken.substring(0, 20) + '...' : null
    });
    
    return NextResponse.json({
      success: true,
      session: {
        hasUserInfo: !!bestUserInfo && Object.keys(bestUserInfo).length > 0,
        hasAccessToken: !!apiAccessToken,
        hasRefreshToken: !!session.refreshToken,
        expiresAt: new Date(session.expiresAt),
        isExpired: Date.now() > session.expiresAt,
        tokenType: session.tokenType || (isUsingSsoToken ? 'sso' : 'workday'),
        ssoToken: isUsingSsoToken
      },
      userInfo: bestUserInfo, // Always return the best available userInfo
      sessionId: sessionId,
      // Add NextAuth-compatible fields
      // Use SSO token if available, otherwise use Workday token
      accessToken: apiAccessToken, // This will be SSO token if available, otherwise Workday token
      accessTokenExpires: accessTokenExpires,
      expires: expires,
      refreshToken: session.refreshToken,
      // Preserve Workday token if available (for fallback)
      id_token: session.idToken || session.id_token || null,
      workdayAccessToken: session.workdayAccessToken || (session.ssoToken ? null : session.accessToken),
      workdayUserInfo: session.workdayUserInfo
    });
    
  } catch (error) {
    return NextResponse.json({
      error: 'Server error',
      message: error.message
    }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('workday_session_id')?.value;
    
    if (!sessionId) {
      return NextResponse.json({
        error: 'No Workday session found',
        message: 'Cannot update session without existing session'
      }, { status: 400 });
    }

    const body = await request.json();
    const { accessToken, userInfo, ssoToken, tokenType, expiresIn, expiresAt: newExpiresAt } = body;
    
    // CRITICAL: If tokenType is 'sso' or ssoToken is true, store the actual token string in ssoToken field
    // This allows the GET handler to use it for API calls
    const isSsoToken = tokenType === 'sso' || ssoToken === true;
    // Store the actual SSO token string (not just a boolean) so GET handler can use it
    const ssoTokenString = isSsoToken ? accessToken : (typeof ssoToken === 'string' ? ssoToken : null);
    
    console.log('🔍 SSO token detection for session update:', {
      tokenType,
      ssoTokenType: typeof ssoToken,
      ssoTokenValue: typeof ssoToken === 'string' ? ssoToken.substring(0, 20) + '...' : ssoToken,
      isSsoToken,
      ssoTokenStringPrefix: ssoTokenString ? ssoTokenString.substring(0, 20) + '...' : null,
      accessTokenPrefix: accessToken ? accessToken.substring(0, 20) + '...' : null
    });

    if (!accessToken) {
      return NextResponse.json({
        error: 'Missing access token',
        message: 'Access token is required to update session'
      }, { status: 400 });
    }

    // Get existing session
    const existingSession = SessionStorage.getSession(sessionId);
    
    if (!existingSession) {
      return NextResponse.json({
        error: 'Session not found',
        message: 'Cannot update non-existent session'
      }, { status: 404 });
    }

    // Update session with new token and user info
    // Preserve existing session data (expiration, refresh token, etc.)
    // Merge userInfo intelligently - preserve Workday fields, add SSO fields
    // NOTE: This is Workday-only - NextAuth sessions are not affected
    const existingUserInfo = existingSession.userInfo || existingSession.workdayUserInfo || {};
    
    // Validate userInfo - must be an object with at least one key (not empty object)
    const isValidUserInfo = userInfo && 
                            typeof userInfo === 'object' && 
                            !Array.isArray(userInfo) &&
                            Object.keys(userInfo).length > 0;
    
    console.log('🔍 Session update validation:', {
      hasUserInfoParam: !!userInfo,
      isValidUserInfo: isValidUserInfo,
      userInfoType: typeof userInfo,
      userInfoKeys: userInfo ? Object.keys(userInfo).length : 0,
      existingUserInfoKeys: Object.keys(existingUserInfo).length,
      hasExistingUserInfo: Object.keys(existingUserInfo).length > 0
    });
    
    const mergedUserInfo = isValidUserInfo
      ? { 
          ...existingUserInfo,  // Start with existing (Workday) userInfo
          ...userInfo,          // Overlay with SSO userInfo (SSO fields take precedence)
          // Preserve critical Workday fields that might be missing from SSO
          sub: existingUserInfo.sub || userInfo.id || userInfo.sub,
          email: existingUserInfo.email || userInfo.email,
          name: existingUserInfo.name || userInfo.name,
          // Preserve Workday-specific fields
          SM_USER: existingUserInfo.SM_USER,
          memberOf: existingUserInfo.memberOf,
          Office: existingUserInfo.Office,
          ssoidORusername: existingUserInfo.ssoidORusername,
          firstname: existingUserInfo.firstname,
          lastname: existingUserInfo.lastname
        }
      : existingUserInfo; // Use existing if userInfo is invalid/empty
    
    // Ensure mergedUserInfo is not empty - if it is, preserve existing
    const finalUserInfo = (Object.keys(mergedUserInfo).length > 0) 
      ? mergedUserInfo 
      : existingUserInfo;
    
    // Calculate new expiration time based on SSO token if provided
    // Otherwise, extend the existing expiration or use SSO token expiration
    let finalExpiresAt = existingSession.expiresAt;
    let finalExpiresIn = existingSession.expiresIn;
    
    // Minimum session lifetime: ensure session doesn't expire within next hour
    const minExpiration = Date.now() + (3600 * 1000); // 1 hour from now
    
    if (newExpiresAt) {
      // Use provided expiresAt (from SSO token)
      const parsedExpiresAt = typeof newExpiresAt === 'string' ? new Date(newExpiresAt).getTime() : newExpiresAt;
      // Ensure it's not in the past and is at least 1 hour from now
      finalExpiresAt = Math.max(parsedExpiresAt, minExpiration);
      console.log('✅ Using SSO token expiration:', { 
        expiresAt: new Date(finalExpiresAt).toISOString(),
        original: new Date(parsedExpiresAt).toISOString(),
        adjusted: finalExpiresAt > parsedExpiresAt ? 'Extended to minimum 1 hour' : 'No adjustment needed'
      });
    } else if (expiresIn && expiresIn > 0) {
      // Calculate from expiresIn (SSO token lifetime in seconds)
      const calculatedExpiresAt = Date.now() + (expiresIn * 1000);
      // Ensure it's at least 1 hour from now
      finalExpiresAt = Math.max(calculatedExpiresAt, minExpiration);
      finalExpiresIn = expiresIn;
      console.log('✅ Calculated expiration from SSO expiresIn:', { 
        expiresIn, 
        expiresAt: new Date(finalExpiresAt).toISOString(),
        calculated: new Date(calculatedExpiresAt).toISOString()
      });
    } else if (ssoToken) {
      // If SSO token but no expiration provided, extend session by at least 1 hour from now
      // Or if existing expiration is too soon, extend it
      finalExpiresAt = Math.max(existingSession.expiresAt, minExpiration);
      console.log('✅ Extended session expiration for SSO token:', { 
        expiresAt: new Date(finalExpiresAt).toISOString(),
        previousExpiresAt: new Date(existingSession.expiresAt).toISOString(),
        extended: finalExpiresAt > existingSession.expiresAt ? 'Yes' : 'No'
      });
    } else if (existingSession.expiresAt < minExpiration) {
      // Even if not SSO token, ensure session doesn't expire too soon
      finalExpiresAt = minExpiration;
      console.log('⚠️ Session expiration was too soon, extended to minimum:', { 
        expiresAt: new Date(finalExpiresAt).toISOString() 
      });
    }
    
    // Ensure we never store empty userInfo - always preserve existing data
    if (Object.keys(finalUserInfo).length === 0 && Object.keys(existingUserInfo).length > 0) {
      console.warn('⚠️ Final userInfo is empty, preserving existing userInfo');
    }
    
    const updatedSession = {
      ...existingSession,
      accessToken: accessToken, // Use SSO token for API calls
      userInfo: finalUserInfo,  // Merged userInfo with all fields preserved (never empty if existing had data)
      // CRITICAL: Store actual SSO token string if this is an SSO token, not just a boolean
      // This allows GET handler to use it for API calls
      ssoToken: ssoTokenString || false,
      tokenType: tokenType || (isSsoToken ? 'sso' : 'workday'),
      updatedAt: Date.now(),
      // Use calculated expiration (SSO token expiration if available, otherwise preserve original)
      expiresAt: finalExpiresAt,
      expiresIn: finalExpiresIn,
      // Preserve refresh token if exists
      refreshToken: existingSession.refreshToken || null,
      // Store original Workday token for reference (in case SSO token expires)
      workdayAccessToken: existingSession.workdayAccessToken || (isSsoToken ? existingSession.accessToken : existingSession.accessToken),
      // Preserve workdayUserInfo - never overwrite with empty
      workdayUserInfo: existingSession.workdayUserInfo || (Object.keys(existingUserInfo).length > 0 ? existingUserInfo : null) || finalUserInfo
    };

    // CRITICAL VALIDATION: Ensure updatedSession has all required data before storing
    if (!updatedSession.accessToken) {
      console.error('❌ CRITICAL: Attempted to store session without accessToken!');
      return NextResponse.json({
        error: 'Invalid session data',
        message: 'Cannot store session without access token'
      }, { status: 400 });
    }
    
    if (!updatedSession.userInfo || Object.keys(updatedSession.userInfo).length === 0) {
      console.error('❌ CRITICAL: Attempted to store session with empty userInfo!', {
        hasUserInfo: !!updatedSession.userInfo,
        userInfoKeys: updatedSession.userInfo ? Object.keys(updatedSession.userInfo).length : 0,
        hasWorkdayUserInfo: !!updatedSession.workdayUserInfo,
        workdayUserInfoKeys: updatedSession.workdayUserInfo ? Object.keys(updatedSession.workdayUserInfo).length : 0,
        existingUserInfoKeys: Object.keys(existingUserInfo).length
      });
      
      // Last resort: restore from existing if we have it
      if (existingSession.userInfo && Object.keys(existingSession.userInfo).length > 0) {
        console.warn('🔄 RESTORING userInfo from existing session as fallback');
        updatedSession.userInfo = existingSession.userInfo;
        updatedSession.workdayUserInfo = existingSession.workdayUserInfo || existingSession.userInfo;
      } else if (existingSession.workdayUserInfo && Object.keys(existingSession.workdayUserInfo).length > 0) {
        console.warn('🔄 RESTORING workdayUserInfo from existing session as fallback');
        updatedSession.userInfo = existingSession.workdayUserInfo;
        updatedSession.workdayUserInfo = existingSession.workdayUserInfo;
      } else {
        return NextResponse.json({
          error: 'Invalid session data',
          message: 'Cannot store session with empty userInfo'
        }, { status: 400 });
      }
    }
    
    // Store updated session - expiresAt is already preserved in updatedSession
    // The setSession method will now preserve expiresAt if provided and protect userInfo
    SessionStorage.setSession(sessionId, updatedSession);
    
    console.log('✅ Session updated successfully with SSO token:', {
      tokenType: updatedSession.tokenType,
      ssoTokenType: typeof updatedSession.ssoToken,
      ssoTokenPrefix: typeof updatedSession.ssoToken === 'string' ? updatedSession.ssoToken.substring(0, 20) + '...' : updatedSession.ssoToken,
      accessTokenPrefix: updatedSession.accessToken ? updatedSession.accessToken.substring(0, 20) + '...' : null,
      hasWorkdayAccessToken: !!updatedSession.workdayAccessToken,
      workdayAccessTokenPrefix: updatedSession.workdayAccessToken ? updatedSession.workdayAccessToken.substring(0, 20) + '...' : null
    });
    
    // Immediately verify the stored session to ensure it wasn't corrupted
    const verificationSession = SessionStorage.getSession(sessionId);
    if (!verificationSession || !verificationSession.userInfo || Object.keys(verificationSession.userInfo).length === 0) {
      console.error('❌ CRITICAL: Session became empty after storage! Attempting recovery...');
      // Recovery: restore from existing session if possible
      if (existingSession.userInfo || existingSession.workdayUserInfo) {
        const recoverySession = {
          ...existingSession,
          accessToken: updatedSession.accessToken, // Keep the new token
          userInfo: existingSession.userInfo || existingSession.workdayUserInfo,
          workdayUserInfo: existingSession.workdayUserInfo || existingSession.userInfo,
          ssoToken: ssoTokenString || false, // Use the actual SSO token string, not boolean
          tokenType: tokenType || (isSsoToken ? 'sso' : 'workday'),
          updatedAt: Date.now(),
          expiresAt: finalExpiresAt,
          expiresIn: finalExpiresIn
        };
        SessionStorage.setSession(sessionId, recoverySession);
        console.log('✅ Session recovered from existing data');
      }
    }

    console.log('✅ Session updated with new token:', {
      sessionId: sessionId,
      tokenType: tokenType,
      hasUserInfo: !!updatedSession.userInfo && Object.keys(updatedSession.userInfo).length > 0,
      userInfoKeys: updatedSession.userInfo ? Object.keys(updatedSession.userInfo).length : 0,
      hasWorkdayUserInfo: !!updatedSession.workdayUserInfo && Object.keys(updatedSession.workdayUserInfo).length > 0,
      workdayUserInfoKeys: updatedSession.workdayUserInfo ? Object.keys(updatedSession.workdayUserInfo).length : 0,
      ssoToken: ssoToken,
      expiresAt: new Date(updatedSession.expiresAt).toISOString(),
      timeUntilExpiry: Math.floor((updatedSession.expiresAt - Date.now()) / 1000) + ' seconds',
      preservedFields: {
        SM_USER: !!updatedSession.userInfo?.SM_USER,
        memberOf: !!updatedSession.userInfo?.memberOf,
        Office: !!updatedSession.userInfo?.Office
      },
      userInfoWasEmpty: !isValidUserInfo && userInfo !== undefined,
      preservedExistingData: !isValidUserInfo && Object.keys(existingUserInfo).length > 0,
      verificationPassed: verificationSession && verificationSession.userInfo && Object.keys(verificationSession.userInfo).length > 0
    });

    return NextResponse.json({
      success: true,
      message: 'Session updated successfully',
      session: {
        hasUserInfo: !!updatedSession.userInfo,
        hasAccessToken: !!updatedSession.accessToken,
        tokenType: updatedSession.tokenType,
        ssoToken: updatedSession.ssoToken,
        updatedAt: updatedSession.updatedAt
      }
    });
    
  } catch (error) {
    console.error('❌ Error updating session:', error);
    return NextResponse.json({
      error: 'Server error',
      message: error.message
    }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get('workday_session_id')?.value;
    
    if (sessionId) {
      SessionStorage.deleteSession(sessionId);
    }
    
    // Clear the session ID cookie
    const response = NextResponse.json({ success: true, message: 'Session cleared' });
    response.cookies.set('workday_session_id', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
    
    return response;
    
  } catch (error) {
    return NextResponse.json({
      error: 'Server error',
      message: error.message
    }, { status: 500 });
  }
}

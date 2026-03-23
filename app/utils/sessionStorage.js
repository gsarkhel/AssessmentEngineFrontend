// Simple in-memory session storage for Workday tokens
// In production, this should be replaced with Redis or a database

const sessionStore = new Map();

export class SessionStorage {
  static setSession(sessionId, data) {
    // Get existing session to preserve expiration if updating
    const existingSession = sessionStore.get(sessionId);
    
    // Calculate expiration time
    let expiresAt;
    if (data.expiresAt) {
      // Use provided expiresAt (preserved from existing session)
      expiresAt = data.expiresAt;
    } else if (data.expiresIn) {
      // Calculate from expiresIn
      expiresAt = Date.now() + (data.expiresIn * 1000);
    } else if (existingSession?.expiresAt) {
      // Preserve existing expiration when updating
      expiresAt = existingSession.expiresAt;
    } else {
      // Default to 1 hour
      expiresAt = Date.now() + (3600 * 1000);
    }
    
    // PROTECT: Ensure userInfo is never empty when updating
    // If updating and data.userInfo is empty/missing, preserve existing userInfo
    let finalUserInfo = data.userInfo;
    if (existingSession) {
      // We're updating an existing session
      const existingUserInfo = existingSession.userInfo || existingSession.workdayUserInfo;
      const hasExistingUserInfo = existingUserInfo && Object.keys(existingUserInfo).length > 0;
      const hasDataUserInfo = data.userInfo && Object.keys(data.userInfo).length > 0;
      
      if (!hasDataUserInfo && hasExistingUserInfo) {
        console.warn('⚠️ setSession: data.userInfo is empty during update, preserving existing userInfo');
        finalUserInfo = existingUserInfo;
      } else if (hasDataUserInfo) {
        finalUserInfo = data.userInfo;
      } else {
        // No userInfo at all - this should not happen but preserve what we can
        finalUserInfo = existingUserInfo || data.userInfo;
      }
    }
    
    // Build the session object carefully - don't let undefined or empty values overwrite existing data
    // Filter out empty objects and undefined values
    const filteredData = Object.fromEntries(
      Object.entries(data).filter(([key, value]) => {
        // Skip undefined values
        if (value === undefined) return false;
        
        // Skip empty objects (but allow other falsy values like null, false, 0)
        if (value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) {
          // If it's userInfo or workdayUserInfo and we have existing data, skip it
          if ((key === 'userInfo' || key === 'workdayUserInfo') && existingSession) {
            const existingValue = existingSession[key];
            if (existingValue && Object.keys(existingValue).length > 0) {
              console.warn(`⚠️ Filtering out empty ${key}, preserving existing data`);
              return false;
            }
          }
        }
        
        return true;
      })
    );
    
    // CRITICAL: Preserve SSO token fields if they exist in existing session
    // Don't overwrite SSO token with Workday token unless explicitly provided (tokenType === 'sso')
    const hasExistingSsoToken = existingSession && (
      existingSession.tokenType === 'sso' || 
      (existingSession.ssoToken && typeof existingSession.ssoToken === 'string')
    );
    const hasNewSsoToken = filteredData.tokenType === 'sso' || 
                           (filteredData.ssoToken && typeof filteredData.ssoToken === 'string' && filteredData.tokenType !== 'workday');
    
    // Preserve SSO token fields if existing session has SSO token and new data doesn't explicitly set SSO
    // Only overwrite if new data explicitly sets tokenType to 'sso' or provides ssoToken string
    const preserveSsoToken = hasExistingSsoToken && !hasNewSsoToken;
    
    // Extract accessToken from filteredData before building session
    // If we need to preserve SSO token, use existing session's accessToken
    const finalAccessToken = preserveSsoToken && existingSession.tokenType === 'sso'
      ? existingSession.accessToken  // Preserve existing SSO token
      : (filteredData.accessToken || existingSession?.accessToken); // Use new token or existing
    
    // Build the session object carefully
    const sessionToStore = {
      // Start with existing session to preserve all fields
      ...(existingSession || {}),
      // Overlay with filtered new data (no undefined, no empty objects that would overwrite existing)
      ...filteredData,
      // CRITICAL: Preserve SSO token fields if existing session has SSO token
      // This prevents SSO token from being overwritten by Workday token during updates
      ...(preserveSsoToken ? {
        ssoToken: existingSession.ssoToken,
        tokenType: existingSession.tokenType,
        accessToken: finalAccessToken  // Use preserved SSO token
      } : {
        // If not preserving, use the token from filteredData (could be SSO or Workday)
        accessToken: finalAccessToken
      }),
      // CRITICAL: Always set userInfo to finalUserInfo (which has been validated)
      userInfo: finalUserInfo || existingSession?.userInfo || existingSession?.workdayUserInfo,
      createdAt: existingSession?.createdAt || Date.now(),
      expiresAt: expiresAt,
      // Preserve workdayUserInfo - never overwrite with empty
      workdayUserInfo: data.workdayUserInfo !== undefined && data.workdayUserInfo && Object.keys(data.workdayUserInfo).length > 0
        ? data.workdayUserInfo 
        : (existingSession?.workdayUserInfo || finalUserInfo || null),
      // Preserve workdayAccessToken if SSO token exists (for reference/fallback)
      workdayAccessToken: preserveSsoToken && existingSession.workdayAccessToken
        ? existingSession.workdayAccessToken
        : (filteredData.workdayAccessToken || existingSession?.workdayAccessToken)
    };
    
    // Final validation: ensure we never store a session with empty userInfo if we had it before
    if (existingSession) {
      const hadUserInfo = (existingSession.userInfo && Object.keys(existingSession.userInfo).length > 0) ||
                         (existingSession.workdayUserInfo && Object.keys(existingSession.workdayUserInfo).length > 0);
      const hasUserInfo = (sessionToStore.userInfo && Object.keys(sessionToStore.userInfo).length > 0) ||
                         (sessionToStore.workdayUserInfo && Object.keys(sessionToStore.workdayUserInfo).length > 0);
      
      if (hadUserInfo && !hasUserInfo) {
        console.error('❌ CRITICAL: Attempted to store session with empty userInfo! Preserving existing data.');
        // Restore from existing session
        sessionToStore.userInfo = existingSession.userInfo || existingSession.workdayUserInfo;
        sessionToStore.workdayUserInfo = existingSession.workdayUserInfo || existingSession.userInfo;
      }
    }
    
    // Final check before storing - log if anything looks wrong
    if (existingSession) {
      const beforeKeys = existingSession.userInfo ? Object.keys(existingSession.userInfo).length : 0;
      const afterKeys = sessionToStore.userInfo ? Object.keys(sessionToStore.userInfo).length : 0;
      if (beforeKeys > 0 && afterKeys === 0) {
        console.error('❌ CRITICAL: About to store session with empty userInfo when it had data before!', {
          beforeKeys,
          afterKeys,
          sessionId,
          filteredDataKeys: Object.keys(filteredData),
          finalUserInfoKeys: finalUserInfo ? Object.keys(finalUserInfo).length : 0
        });
        // Last chance recovery - use existing data
        sessionToStore.userInfo = existingSession.userInfo || existingSession.workdayUserInfo;
        sessionToStore.workdayUserInfo = existingSession.workdayUserInfo || existingSession.userInfo;
      }
    }
    
    sessionStore.set(sessionId, sessionToStore);
    
    // Immediate verification after storage
    const verifyStored = sessionStore.get(sessionId);
    if (!verifyStored || !verifyStored.userInfo || Object.keys(verifyStored.userInfo).length === 0) {
      console.error('❌ CRITICAL: Session became empty immediately after storage!', {
        sessionId,
        hasSession: !!verifyStored,
        hasUserInfo: !!verifyStored?.userInfo,
        userInfoKeys: verifyStored?.userInfo ? Object.keys(verifyStored.userInfo).length : 0
      });
    }
    
    console.log('✅ Session stored:', { 
      sessionId, 
      expiresAt: new Date(expiresAt),
      hasUserInfo: !!sessionToStore.userInfo && Object.keys(sessionToStore.userInfo).length > 0,
      userInfoKeys: sessionToStore.userInfo ? Object.keys(sessionToStore.userInfo).length : 0,
      hasWorkdayUserInfo: !!sessionToStore.workdayUserInfo && Object.keys(sessionToStore.workdayUserInfo).length > 0,
      workdayUserInfoKeys: sessionToStore.workdayUserInfo ? Object.keys(sessionToStore.workdayUserInfo).length : 0,
      hasAccessToken: !!sessionToStore.accessToken,
      tokenType: sessionToStore.tokenType,
      hasSsoToken: !!sessionToStore.ssoToken && typeof sessionToStore.ssoToken === 'string',
      ssoTokenPrefix: sessionToStore.ssoToken && typeof sessionToStore.ssoToken === 'string' ? sessionToStore.ssoToken.substring(0, 20) + '...' : null,
      accessTokenPrefix: sessionToStore.accessToken ? sessionToStore.accessToken.substring(0, 20) + '...' : null,
      preservedSsoToken: preserveSsoToken,
      verificationPassed: verifyStored && verifyStored.userInfo && Object.keys(verifyStored.userInfo).length > 0
    });
    
    // Warn if SSO token was overwritten
    if (existingSession && hasExistingSsoToken && !hasNewSsoToken && sessionToStore.tokenType !== 'sso') {
      console.warn('⚠️ SSO token may have been overwritten!', {
        sessionId,
        existingTokenType: existingSession.tokenType,
        newTokenType: sessionToStore.tokenType,
        existingHasSsoToken: !!existingSession.ssoToken && typeof existingSession.ssoToken === 'string',
        newHasSsoToken: !!sessionToStore.ssoToken && typeof sessionToStore.ssoToken === 'string',
        preserved: preserveSsoToken
      });
    }
  }

  static getSession(sessionId) {
    const session = sessionStore.get(sessionId);
    if (!session) {
      console.log('❌ Session not found:', sessionId);
      return null;
    }

    // Check if session is expired
    if (Date.now() > session.expiresAt) {
      console.log('❌ Session expired:', sessionId);
      sessionStore.delete(sessionId);
      return null;
    }

    console.log('✅ Session retrieved:', { sessionId, expiresAt: new Date(session.expiresAt) });
    return session;
  }

  static deleteSession(sessionId) {
    const deleted = sessionStore.delete(sessionId);
    console.log(deleted ? '✅ Session deleted:' : '❌ Session not found for deletion:', sessionId);
    return deleted;
  }

  static cleanupExpiredSessions() {
    const now = Date.now();
    let cleaned = 0;
    
    for (const [sessionId, session] of sessionStore.entries()) {
      if (now > session.expiresAt) {
        sessionStore.delete(sessionId);
        cleaned++;
      }
    }
    
    if (cleaned > 0) {
      console.log(`🧹 Cleaned up ${cleaned} expired sessions`);
    }
  }
}

// Clean up expired sessions every 15 minutes
setInterval(() => {
  SessionStorage.cleanupExpiredSessions();
}, 15 * 60 * 1000);

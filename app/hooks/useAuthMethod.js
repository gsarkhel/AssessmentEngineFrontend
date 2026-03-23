"use client";

import { useMemo, useCallback } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useWorkdayAuthSession } from './useWorkdayAuthSession';

/**
 * Unified authentication method detection hook
 * Determines which authentication method is currently active and provides
 * a single interface for components to use
 */
export const useAuthMethod = () => {
  const { data: session, status: nextAuthStatus } = useSession();
  const {
    isAuthenticated: workdayAuth,
    isLoading: workdayLoading, 
    userInfo: workdayUserInfo,
    error: workdayError,
    accessToken: workdayAuthAccessToken,
    workdayAccessToken,
    accessTokenExpires: workdayAccessTokenExpires,
    expires: workdayExpires,
    refreshToken: workdayRefreshToken,
    refreshSession: workdayRefreshSession
  } = useWorkdayAuthSession();
  
  // Debug logging to track what's happening
  // No debug logging
  
  const clearOtherAuthMethods = useCallback(async (activeMethod) => {
    if (activeMethod === 'workday') {
      if (session && !session.error) {
        try {
          await signOut({ redirect: false });
        } catch (err) {
          // Silent error handling
        }
      }
    } else if (activeMethod === 'nextauth') {
      if (workdayAuth) {
        try {
          await fetch('/api/workday/session', { method: 'DELETE' });
        } catch (err) {
          // Silent error handling
        }
      }
    }
  }, [session, workdayAuth]);

  // Determine the active authentication method
  const authMethod = useMemo(() => {
    // Check if still loading
    if (nextAuthStatus === 'loading' || workdayLoading) {
      return 'loading';
    }
    
    if (workdayAuth && !workdayLoading) {
      return 'workday';
    }
    
    if (session && !session.error && nextAuthStatus === 'authenticated' && session.user) {
      if (session.authMethod === 'workday') {
        return 'workday';
      }
      
      
      return 'nextauth';
    }
    
    return 'none';
  }, [session, nextAuthStatus, workdayAuth, workdayLoading, workdayError]);
  
  // Get user information from the active authentication method
  const userInfo = useMemo(() => {
    if (authMethod === 'workday') {
      // Check if Workday data is in NextAuth session or Workday hook
      if (session?.authMethod === 'workday' && session?.workdayUserInfo) {
        return {
          ...session.workdayUserInfo,
          authMethod: 'workday',
          accessToken: session.accessToken,
          refreshToken: session.refreshToken
        };
      }
      
      if (workdayUserInfo) {
        return {
          ...workdayUserInfo,
          authMethod: 'workday',
          accessToken: workdayAuthAccessToken,
          workdayAccessToken: workdayAccessToken,
          accessTokenExpires: workdayAccessTokenExpires,
          expires: workdayExpires,
          refreshToken: workdayRefreshToken
        };
      }
    }
    
    if (authMethod === 'nextauth' && session?.user) {
      return {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        authMethod: 'nextauth',
        accessToken: session.accessToken,
        refreshToken: session.refreshToken
      };
    }
    
    return null;
  }, [authMethod, session, workdayUserInfo, workdayAuthAccessToken, workdayAccessTokenExpires, workdayExpires, workdayRefreshToken]);
  
  // Determine if user is authenticated
  const isAuthenticated = authMethod === 'nextauth' || authMethod === 'workday';
  
  // Determine if still loading
  const isLoading = authMethod === 'loading' || nextAuthStatus === 'loading' || workdayLoading;
  
  // Get error from the active method
  const error = useMemo(() => {
    if (authMethod === 'nextauth' && session?.error) {
      return session.error;
    }
    // For Workday, only show error if authentication itself failed, not API call failures
    if (authMethod === 'workday' && workdayError && !workdayAuth) {
      return workdayError;
    }
    return null;
  }, [authMethod, session?.error, workdayError, workdayAuth]);
  
  return {
    // Authentication state
    authMethod,
    isAuthenticated,
    isLoading,
    error,
    userInfo,
    
    // Convenience flags
    isNextAuth: authMethod === 'nextauth',
    isWorkday: authMethod === 'workday',
    isNone: authMethod === 'none',
    
    // Raw data for advanced usage
    nextAuthSession: session,
    workdayAuth: workdayAuth,
    workdayUserInfo: workdayUserInfo,
    workdayError: workdayError,
    workdayAccessToken: workdayAccessToken,
    workdayRefreshSession: workdayRefreshSession
  };
};

"use client";

import { useEffect, useState, useCallback, useRef } from 'react';
import { useSession } from 'next-auth/react';
import resilientSessionManager from '@/utils/resilientSessionManager';

/**
 * Resilient Session Hook
 * 
 * This hook provides resilient session management with:
 * - Automatic session restoration from storage
 * - Network-aware token refresh
 * - Session expiry warnings
 * - Cross-tab synchronization
 * - Offline/online handling
 * 
 * @param {Object} options - Configuration options
 * @returns {Object} Session state and utilities
 */
export const useResilientSession = (options = {}) => {
  const {
    enableAutoRefresh = true,
    enableWarnings = true,
    refreshThreshold = 5 * 60 * 1000, // 5 minutes
    warningThreshold = 30 * 60 * 1000, // 30 minutes
    maxRetries = 3,
    enableCrossTabSync = true
  } = options;

  const { data: nextAuthSession, status: nextAuthStatus, update } = useSession();
  
  // Local state
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isOnline, setIsOnline] = useState(true);
  const [sessionWarning, setSessionWarning] = useState(null);
  const [lastRefresh, setLastRefresh] = useState(null);
  
  // Refs for cleanup
  const mountedRef = useRef(true);
  const eventListenersRef = useRef(new Map());

  /**
   * Handle session updates
   */
  const handleSessionUpdate = useCallback((sessionData) => {
    if (!mountedRef.current) return;
    
    console.log('🔄 Session updated via hook');
    setSession(sessionData);
    setError(null);
    setLastRefresh(Date.now());
  }, []);

  /**
   * Handle session restoration
   */
  const handleSessionRestored = useCallback((sessionData) => {
    if (!mountedRef.current) return;
    
    console.log('🔄 Session restored via hook');
    setSession(sessionData);
    setError(null);
  }, []);

  /**
   * Handle session warnings
   */
  const handleSessionWarning = useCallback((warningData) => {
    if (!mountedRef.current || !enableWarnings) return;
    
    console.log('⚠️ Session warning:', warningData);
    setSessionWarning(warningData);
  }, [enableWarnings]);

  /**
   * Handle session expiry
   */
  const handleSessionExpired = useCallback(() => {
    if (!mountedRef.current) return;
    
    console.log('⏰ Session expired via hook');
    setSession(null);
    setSessionWarning(null);
    setError('Session has expired');
  }, []);

  /**
   * Handle network status changes
   */
  const handleNetworkOnline = useCallback(() => {
    if (!mountedRef.current) return;
    
    console.log('🌐 Network online via hook');
    setIsOnline(true);
    setError(null);
  }, []);

  const handleNetworkOffline = useCallback(() => {
    if (!mountedRef.current) return;
    
    console.log('📡 Network offline via hook');
    setIsOnline(false);
  }, []);

  /**
   * Handle refresh events
   */
  const handleRefreshRetry = useCallback((retryData) => {
    if (!mountedRef.current) return;
    
    console.log('🔄 Session refresh retry:', retryData);
    // You can show a toast or notification here
  }, []);

  const handleRefreshFailed = useCallback((failureData) => {
    if (!mountedRef.current) return;
    
    console.log('❌ Session refresh failed:', failureData);
    setError(failureData.error);
  }, []);

  /**
   * Manual session refresh
   */
  const refreshSession = useCallback(async (force = false) => {
    try {
      setError(null);
      const success = await resilientSessionManager.refreshSession(force);
      return success;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }, []);

  /**
   * Get current session with fallback
   */
  const getCurrentSession = useCallback(async (forceRefresh = false) => {
    try {
      setError(null);
      const currentSession = await resilientSessionManager.getCurrentSession(forceRefresh);
      setSession(currentSession);
      return currentSession;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, []);

  /**
   * Clear session warning
   */
  const clearWarning = useCallback(() => {
    setSessionWarning(null);
  }, []);

  /**
   * Check if session is valid
   */
  const isSessionValid = useCallback(() => {
    if (!session) return false;
    
    // Check if session has expired
    if (session.accessTokenExpires) {
      return Date.now() < session.accessTokenExpires;
    }
    
    return true;
  }, [session]);

  /**
   * Check if session is expiring soon
   */
  const isSessionExpiring = useCallback(() => {
    if (!session?.accessTokenExpires) return false;
    
    const timeUntilExpiry = session.accessTokenExpires - Date.now();
    return timeUntilExpiry <= warningThreshold;
  }, [session, warningThreshold]);

  /**
   * Setup event listeners
   */
  const setupEventListeners = useCallback(() => {
    const listeners = [
      ['sessionUpdated', handleSessionUpdate],
      ['sessionRestored', handleSessionRestored],
      ['sessionWarning', handleSessionWarning],
      ['sessionExpired', handleSessionExpired],
      ['networkOnline', handleNetworkOnline],
      ['networkOffline', handleNetworkOffline],
      ['refreshRetry', handleRefreshRetry],
      ['refreshFailed', handleRefreshFailed]
    ];

    listeners.forEach(([event, handler]) => {
      resilientSessionManager.on(event, handler);
      eventListenersRef.current.set(event, handler);
    });
  }, [
    handleSessionUpdate,
    handleSessionRestored,
    handleSessionWarning,
    handleSessionExpired,
    handleNetworkOnline,
    handleNetworkOffline,
    handleRefreshRetry,
    handleRefreshFailed
  ]);

  /**
   * Cleanup event listeners
   */
  const cleanupEventListeners = useCallback(() => {
    eventListenersRef.current.forEach((handler, event) => {
      resilientSessionManager.off(event, handler);
    });
    eventListenersRef.current.clear();
  }, []);

  /**
   * Initialize session
   */
  const initializeSession = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // First try to get the NextAuth session
      if (nextAuthSession && !nextAuthSession.error) {
        setSession(nextAuthSession);
        resilientSessionManager.saveSessionToStorage(nextAuthSession);
      } else {
        // Try to restore from storage
        const restoredSession = await resilientSessionManager.getCurrentSession();
        if (restoredSession) {
          setSession(restoredSession);
        }
      }

      // Check session status
      await resilientSessionManager.checkSessionStatus();
      
    } catch (err) {
      console.error('Session initialization failed:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [nextAuthSession]);

  // Initialize session manager configuration
  useEffect(() => {
    resilientSessionManager.refreshThreshold = refreshThreshold;
    resilientSessionManager.warningThreshold = warningThreshold;
    resilientSessionManager.maxRetries = maxRetries;
  }, [refreshThreshold, warningThreshold, maxRetries]);

  // Setup event listeners
  useEffect(() => {
    setupEventListeners();
    return cleanupEventListeners;
  }, [setupEventListeners, cleanupEventListeners]);

  // Initialize session when NextAuth session changes
  useEffect(() => {
    if (nextAuthStatus !== 'loading') {
      initializeSession();
    }
  }, [nextAuthStatus, nextAuthSession, initializeSession]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      mountedRef.current = false;
      cleanupEventListeners();
    };
  }, [cleanupEventListeners]);

  // Auto-refresh session when it's about to expire
  useEffect(() => {
    if (!enableAutoRefresh || !session?.accessTokenExpires) return;

    const timeUntilExpiry = session.accessTokenExpires - Date.now();
    const timeUntilRefresh = Math.max(timeUntilExpiry - refreshThreshold, 0);

    if (timeUntilRefresh > 0) {
      const timeoutId = setTimeout(() => {
        refreshSession();
      }, timeUntilRefresh);

      return () => clearTimeout(timeoutId);
    } else {
      // Session needs immediate refresh
      refreshSession();
    }
  }, [session, enableAutoRefresh, refreshThreshold, refreshSession]);

  // Return session state and utilities
  return {
    // Session data
    session,
    nextAuthSession,
    
    // Status
    isLoading: isLoading || nextAuthStatus === 'loading',
    error,
    isOnline,
    sessionWarning,
    lastRefresh,
    
    // Session state checks
    isAuthenticated: !!session && !session.error,
    isSessionValid: isSessionValid(),
    isSessionExpiring: isSessionExpiring(),
    isSessionExpired: session && session.accessTokenExpires && Date.now() >= session.accessTokenExpires,
    
    // Utilities
    refreshSession,
    getCurrentSession,
    clearWarning,
    
    // Manager status
    managerStatus: resilientSessionManager.getStatus()
  };
};

export default useResilientSession;

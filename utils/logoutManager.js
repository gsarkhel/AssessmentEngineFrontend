/**
 * Comprehensive Logout Management Utility
 * Handles proper logout and cache clearing for both authentication systems
 */

import { signOut } from "next-auth/react";
import { clearAllAuthCache, clearServerAuthCache } from "./cacheManager";

/**
 * Perform complete logout for NextAuth sessions
 */
export const performNextAuthLogout = async () => {
  try {
    console.log('🚪 Performing NextAuth logout...');
    
    // Clear all client-side caches first
    await clearAllAuthCache();
    
    // Sign out from NextAuth
    await signOut({ 
      redirect: false,
      callbackUrl: '/login'
    });
    
    // Clear server-side caches
    await clearServerAuthCache();
    
    console.log('✅ NextAuth logout completed');
    
    // Redirect to login page
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    
  } catch (error) {
    console.error('❌ Error during NextAuth logout:', error);
    // Still redirect to login even if there was an error
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }
};

/**
 * Perform complete logout for Workday sessions
 */
export const performWorkdayLogout = async () => {
  try {
    console.log('🚪 Performing Workday logout...');
    
    // Clear all client-side caches first
    await clearAllAuthCache();
    
    // Clear Workday session via API
    try {
      await fetch('/api/workday/session', {
        method: 'DELETE',
        credentials: 'include'
      });
    } catch (error) {
      console.warn('⚠️ Failed to clear Workday session via API:', error);
    }
    
    // Clear Workday tokens via API
    try {
      await fetch('/api/workday/tokens', {
        method: 'DELETE',
        credentials: 'include'
      });
    } catch (error) {
      console.warn('⚠️ Failed to clear Workday tokens via API:', error);
    }
    
    // Clear server-side caches
    await clearServerAuthCache();
    
    console.log('✅ Workday logout completed');
    
    // Redirect to login page
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    
  } catch (error) {
    console.error('❌ Error during Workday logout:', error);
    // Still redirect to login even if there was an error
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }
};

/**
 * Perform universal logout - clears all authentication systems
 */
export const performUniversalLogout = async () => {
  try {
    console.log('🚪 Performing universal logout...');
    
    // Clear all client-side caches first
    await clearAllAuthCache();
    
    // Try to sign out from NextAuth (if session exists)
    try {
      await signOut({ 
        redirect: false,
        callbackUrl: '/login'
      });
    } catch (error) {
      console.warn('⚠️ NextAuth signOut failed (may not be signed in):', error);
    }
    
    // Clear Workday session via API
    try {
      await fetch('/api/workday/session', {
        method: 'DELETE',
        credentials: 'include'
      });
    } catch (error) {
      console.warn('⚠️ Failed to clear Workday session via API:', error);
    }
    
    // Clear Workday tokens via API
    try {
      await fetch('/api/workday/tokens', {
        method: 'DELETE',
        credentials: 'include'
      });
    } catch (error) {
      console.warn('⚠️ Failed to clear Workday tokens via API:', error);
    }
    
    // Clear server-side caches
    await clearServerAuthCache();
    
    console.log('✅ Universal logout completed');
    
    // Wait a moment for all operations to complete
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Redirect to login page
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    
  } catch (error) {
    console.error('❌ Error during universal logout:', error);
    // Still redirect to login even if there was an error
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }
};

/**
 * Smart logout - detects which authentication system is active and logs out appropriately
 */
export const performSmartLogout = async () => {
  try {
    console.log('🚪 Performing smart logout...');
    
    // Check for NextAuth session
    let hasNextAuthSession = false;
    try {
      const response = await fetch('/api/auth/session');
      const session = await response.json();
      hasNextAuthSession = !!(session && !session.error && session.user);
    } catch (error) {
      console.warn('⚠️ Could not check NextAuth session:', error);
    }
    
    // Check for Workday session
    let hasWorkdaySession = false;
    try {
      const response = await fetch('/api/workday/session');
      const session = await response.json();
      hasWorkdaySession = !!(session && session.authenticated);
    } catch (error) {
      console.warn('⚠️ Could not check Workday session:', error);
    }
    
    console.log('🔍 Session detection:', { hasNextAuthSession, hasWorkdaySession });
    
    if (hasNextAuthSession && hasWorkdaySession) {
      console.log('🔍 Both sessions detected, performing universal logout');
      await performUniversalLogout();
    } else if (hasNextAuthSession) {
      console.log('🔍 NextAuth session detected, performing NextAuth logout');
      await performNextAuthLogout();
    } else if (hasWorkdaySession) {
      console.log('🔍 Workday session detected, performing Workday logout');
      await performWorkdayLogout();
    } else {
      console.log('🔍 No active sessions detected, clearing caches and redirecting');
      await clearAllAuthCache();
      await clearServerAuthCache();
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    }
    
  } catch (error) {
    console.error('❌ Error during smart logout:', error);
    // Fallback to universal logout
    await performUniversalLogout();
  }
};

export default {
  performNextAuthLogout,
  performWorkdayLogout,
  performUniversalLogout,
  performSmartLogout
};

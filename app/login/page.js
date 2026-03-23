"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { signIn, signOut } from "next-auth/react";
import { useWorkdayAuthSession } from "@/app/hooks/useWorkdayAuthSession";
import { clearStaleTokens as clearStaleTokensUtil, clearWorkdayCaches, clearNextAuthCaches, clearSessionStorage } from "@/utils/selectiveCacheManager";
import { performCompleteAuthReset, detectAndClearStaleTokens, fixLoginButton } from "@/utils/loginCacheFix";
import { autoFixCacheIssues, validateAuthCache, fixCacheInconsistencies } from "@/utils/cacheValidation";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();
  
  // Workday authentication hook - using session storage approach
  const { 
    login: workdayLogin, 
    isLoading: workdayLoading
  } = useWorkdayAuthSession();
  
  // Debug logging for button state (after hook declaration)
  const isButtonDisabled = isSubmitting || isLoading || (workdayLoading ?? false) || !email?.trim() || !password?.trim();
  console.log('🔍 Button state debug:', {
    isSubmitting,
    isLoading,
    workdayLoading,
    email: email?.trim(),
    password: password?.trim() ? '***' : '',
    isButtonDisabled
  });
  
  // Monitor state changes for debugging
  useEffect(() => {
    console.log('🔍 State changed:', {
      email: email?.trim(),
      password: password?.trim() ? '***' : '',
      isSubmitting,
      isLoading,
      workdayLoading,
      isButtonDisabled,
      hasError: !!error
    });
  }, [email, password, isSubmitting, isLoading, workdayLoading, isButtonDisabled, error]);
  
  // Debug button visibility
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const button = document.querySelector('button[type="submit"]');
    if (button) {
      console.log('🔍 Button visibility check:', {
        display: window.getComputedStyle(button).display,
        visibility: window.getComputedStyle(button).visibility,
        opacity: window.getComputedStyle(button).opacity,
        height: window.getComputedStyle(button).height,
        isVisible: button.offsetParent !== null
      });
    }
  }, [error, isButtonDisabled]);
  
  useEffect(() => {
    // Auto-clear stale authentication tokens on login page load
    const clearStaleTokens = async () => {
      try {
        // Clear stale tokens using the comprehensive cache manager
        detectAndClearStaleTokens();
        await clearStaleTokensUtil();
        
        // Fix cache inconsistencies
        await fixCacheInconsistencies();
      } catch (error) {
        console.warn('⚠️ Error clearing stale tokens:', error);
      }
    };

    clearStaleTokens();
    
    // Fix login button event listeners
    fixLoginButton();
    
    // Start auto-fix for cache issues
    autoFixCacheIssues();

    // Handle OAuth errors from URL parameters
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const oauthError = urlParams.get('error');
      const oauthMessage = urlParams.get('message');
      
      if (oauthError) {
        let errorMessage = 'Authentication failed';
        
        switch (oauthError) {
          case 'oauth_error':
            errorMessage = oauthMessage || 'OAuth authentication error';
            break;
          case 'missing_code':
            errorMessage = 'No authorization code received from Workday';
            break;
          case 'state_mismatch':
            errorMessage = 'Invalid state parameter - possible security issue';
            break;
          case 'token_exchange_failed':
            errorMessage = oauthMessage || 'Failed to exchange authorization code for token';
            break;
          case 'callback_error':
            errorMessage = 'Error processing authentication callback';
            break;
          case 'sso_validation_failed':
            errorMessage = oauthMessage || 'SSO validation failed: Error fetching user profile from Workday';
            break;
          case 'sso_session_expired':
            errorMessage = oauthMessage || 'Your SSO session has expired. Please log in again.';
            break;
          default:
            errorMessage = oauthMessage || 'Authentication error occurred';
        }
        
        setError(errorMessage);
        
        // Clear the error from URL
        const newUrl = new URL(window.location);
        newUrl.searchParams.delete('error');
        newUrl.searchParams.delete('message');
        window.history.replaceState({}, '', newUrl);
      }
    }
  }, []);

  // Don't display Workday session errors on login page - it's expected to not have a session
  // Users will see relevant errors only when they actually try to login

  // No automatic redirect on login page - user must click login button

  // Remove automatic session check - only check when user actually tries to log in

  const handleStandardSignIn = async (e) => {
    e.preventDefault();
    
    if (isSubmitting) {
      console.log('🚫 Login attempt blocked - already submitting');
      return;
    }
    
    setError(null);
    setIsLoading(true);
    setIsSubmitting(true);
    
    // Set a flag to prevent window event handlers from interfering
    if (typeof window !== 'undefined') {
      window.__LOGIN_IN_PROGRESS__ = true;
    }
    
    try {
      // Perform comprehensive cache clearing before login
      // Skip signout to prevent interference with login flow
      console.log('🧹 Performing comprehensive cache clearing before NextAuth login...');
      await performCompleteAuthReset(true); // Pass true to skip signout
      
      console.log('🚀 Starting NextAuth login...');
      const result = await signIn("login", {
        email,
        password,
        redirect: false,
      });
      
      console.log('🔍 Login result:', { ok: result?.ok, error: result?.error });
      
      if (result?.ok) {
        console.log('✅ Login successful, redirecting to dashboard...');
        
        // Force session update after successful login
        console.log('🔄 Forcing session update...');
        const { getSession } = await import('next-auth/react');
        const updatedSession = await getSession();
        console.log('🔍 Updated session:', updatedSession);
        
        // Add a small delay to ensure session is properly set
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Clear login flag before redirect
        if (typeof window !== 'undefined') {
          window.__LOGIN_IN_PROGRESS__ = false;
        }
        
        // Use window.location.replace for a hard redirect that clears history
        console.log('🔄 Performing hard redirect to dashboard...');
        if (typeof window !== 'undefined') {
          window.location.replace("/dashboard");
        }
      } else if (result?.error) {
        console.error('❌ Login failed with error:', result.error);
        
        // Clear login flag on error
        if (typeof window !== 'undefined') {
          window.__LOGIN_IN_PROGRESS__ = false;
        }
        
        // Handle specific error messages
        let errorMessage = result.error;
        if (result.error === "CredentialsSignin") {
          errorMessage = "Invalid credentials or account is inactive. Please check your username and password.";
        } else if (result.error === "CallbackRouteError") {
          errorMessage = "Authentication failed. Please try again.";
        }
        
        setError(errorMessage);
      } else {
        console.error('❌ Login failed with unknown error');
        setError("Login failed. Please try again.");
      }
    } catch (err) {
      console.error('❌ Login error:', err);
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
      setIsSubmitting(false);
      
      // Clear login flag in finally to ensure it's always cleared
      if (typeof window !== 'undefined') {
        // Small delay to ensure redirect happens before clearing
        setTimeout(() => {
          window.__LOGIN_IN_PROGRESS__ = false;
        }, 100);
      }
    }
  };

  const handleWorkdaySignIn = async () => {
    if (isSubmitting || workdayLoading) {
      console.log('🚫 Workday login attempt blocked - already submitting or loading');
      return;
    }
    
    setError(null);
    setIsSubmitting(true);
    
    try {
      // Perform comprehensive cache clearing before Workday login
      console.log('🧹 Performing comprehensive cache clearing before Workday login...');
      await performCompleteAuthReset();
      
      console.log('🚀 Starting Workday login...');
      await workdayLogin('sso');
    } catch (err) {
      console.error('❌ Workday login error:', err);
      setError("Failed to initiate Workday login. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-gray-100 flex items-center justify-center min-h-screen px-4 py-8">
      <div className="flex flex-col-reverse md:flex-row w-full max-w-4xl bg-white rounded-lg shadow-lg overflow-visible">
        <div className="w-full md:w-1/2 p-8 min-h-[600px]">
          <div className="login_logo_ar mb-6">
            <img
              src="./assets/img/logo.png"
              alt="LOGO"
              style={{ maxWidth: "180px", height: "auto" }}
              />
          </div>
          <h2 className="text-2xl font-semibold text-gray-700 mb-8">Sign In</h2>
          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 mb-4 rounded relative" role="alert">
              <strong className="font-bold mr-1">Error!</strong>
              <span className="block sm:inline">{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                className="absolute top-2 right-2 text-red-500 hover:text-red-700"
                aria-label="Close error"
              >
                ×
              </button>
            </div>
          )}
          
          {/* Standard Sign-In Form */}
          <form className="space-y-4 mb-6" onSubmit={handleStandardSignIn}>
            <div>
              <label className="block text-sm font-semibold text-gray-600">
                Username
              </label>
              <input 
                type="text" 
                placeholder="Username" 
                value={email || ""}
                onChange={(e) => {
                  console.log('🔍 Email input changed:', e.target.value);
                  setEmail(e.target.value);
                  // Clear error when user starts typing
                  if (error) {
                    setError(null);
                  }
                }} 
                className="w-full px-4 py-2 mt-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400" 
                disabled={isSubmitting || workdayLoading}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-600">Password</label>
              <div className="relative">
                <input 
                  type={showPassword ? "text" : "password"} 
                  placeholder="Password" 
                  value={password || ""} 
                  onChange={(e) => {
                    console.log('🔍 Password input changed:', e.target.value ? '***' : '');
                    setPassword(e.target.value);
                    // Clear error when user starts typing
                    if (error) {
                      setError(null);
                    }
                  }} 
                  className="w-full px-4 py-2 mt-2 pr-10 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400" 
                  disabled={isSubmitting || workdayLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center mt-2"
                  disabled={isSubmitting || workdayLoading}
                >
                  {showPassword ? (
                    <i className="fas fa-eye-slash text-gray-400 hover:text-gray-600"></i>
                  ) : (
                    <i className="fas fa-eye text-gray-400 hover:text-gray-600"></i>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input type="checkbox" className="text-pink-500" disabled={isSubmitting || workdayLoading} />
                <span className="ml-2 text-sm text-gray-600">Remember Me</span>
              </div>
              <a href="#" className="text-sm text-gray-600 hover:underline">
                Forgot Password
              </a>
            </div>

            <button 
              type="submit" 
              disabled={isButtonDisabled}
              className={`w-full bg-gradient-to-r from-blue-400 to-blue-500 text-white py-2 rounded-lg mt-4 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed`}
              style={{ 
                minHeight: '40px',
                display: 'block',
                visibility: 'visible'
              }}
            >
              {isSubmitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          {/* Workday Sign-In */}
          <div className="flex items-center mb-6">
            <div className="flex-1 border-t border-gray-300"></div>
            <span className="px-4 text-sm text-gray-500">OR</span>
            <div className="flex-1 border-t border-gray-300"></div>
          </div>

          <button
            type="button"
            onClick={handleWorkdaySignIn}
            disabled={isSubmitting || isLoading || workdayLoading}
            className="w-full bg-gradient-to-r from-purple-500 to-pink-500 text-white py-2 rounded-lg hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {workdayLoading ? (
              <>
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Connecting to Workday...
              </>
            ) : (
              'Login with SSO'
            )}
          </button>

        </div>
        
        {/* Welcome Section */}
        <div className="relative bg-[url('/assets/img/login_bg.jpg')] bg-cover bg-center w-full md:w-1/2 h-[500px] flex items-center justify-center text-white rounded-lg overflow-hidden">
          {/* Red Overlay */}
          <div className="absolute inset-0 bg-gradient-to-br from-blue-500 via-purple-500 to-red-500 opacity-30 z-0"></div>

          {/* Content on top */}
          <div className="relative z-10 text-center px-4">
            <h2 className="text-3xl font-bold mb-2">Welcome to login</h2>
            <p className="text-lg opacity-90">Choose your preferred sign-in method</p>
          </div>
        </div>
      </div>
    </div>
  );
}

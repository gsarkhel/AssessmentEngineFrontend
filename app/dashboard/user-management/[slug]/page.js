"use client";
import React, { useEffect, useState, useCallback } from "react";
import Input from "@/components/InputBox";
import Button from "@/components/Button";
import CustomSelectDropdown from "@/components/CustomSelectDropdown";
import { createUserApi, getUserApi, updateUserApi, checkAndRestoreUserApi } from "@/modules/user/api";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession, getAccessToken } from "@/app/utils/sessionHelper";

import { useRouter, useSearchParams } from "next/navigation";
import { useDispatch } from "react-redux";
import { hideLoader, setBackNavigation, showLoader } from "@/store/slices/global";
import { useModal } from "@/lib/ModalProvider";
import { get } from "lodash";

export default function page({ params }) {
  // Use unified authentication method to support both NextAuth and Workday SSO
  const {
    authMethod,
    isAuthenticated,
    isLoading: authLoading,
    error: authError,
    userInfo,
    isNextAuth,
    isWorkday,
    nextAuthSession
  } = useAuthMethod();
  
  // API Session state
  const [apiSession, setApiSession] = useState(null);
  const [sessionRetryCount, setSessionRetryCount] = useState(0);
  const [sessionRetryTimeout, setSessionRetryTimeout] = useState(null);
  
  // Update apiSession whenever authentication data changes
  useEffect(() => {
    const session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    console.log("🔄 Session update attempt:", {
      session: !!session,
      isNextAuth,
      isWorkday,
      hasNextAuthSession: !!nextAuthSession,
      hasUserInfo: !!userInfo,
      retryCount: sessionRetryCount
    });
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo, sessionRetryCount]);

  // Session fallback mechanism
  const getFallbackSession = useCallback(async () => {
    console.log("🔄 Attempting session fallback...");
    
    try {
      // Try to get session from API directly
      const response = await fetch('/api/auth/session');
      if (response.ok) {
        const sessionData = await response.json();
        console.log("🔍 Fallback session data:", sessionData);
        
        if (sessionData && !sessionData.error && sessionData.accessToken) {
          console.log("✅ Fallback session found with access token");
          return sessionData;
        }
      }
    } catch (error) {
      console.error("❌ Fallback session fetch failed:", error);
    }
    
    // Try to get Workday session
    try {
      const workdayResponse = await fetch('/api/workday/session');
      if (workdayResponse.ok) {
        const workdayData = await workdayResponse.json();
        console.log("🔍 Fallback Workday session data:", workdayData);
        
        if (workdayData.success && workdayData.userInfo && workdayData.accessToken) {
          console.log("✅ Fallback Workday session found");
          return {
            accessToken: workdayData.accessToken,
            user: workdayData.userInfo,
            authMethod: 'workday'
          };
        }
      }
    } catch (error) {
      console.error("❌ Fallback Workday session fetch failed:", error);
    }
    
    return null;
  }, []);
  
  const { slug } = React.use(params);
  const searchParams = useSearchParams();
  const id = searchParams.get('id'); 
  const [isEdit, setIsEdit] = useState(false);
  const [adminUser, setAdminUser] = useState({
    name: "",
    email: "",
    password: "",
    role: "super_admin"
  });
  
  // Debug: Log when user state changes
  useEffect(() => {
    console.log("🔄 User state updated:", adminUser);
  }, [adminUser]);

  // Debug: Log userInfo and session data
  useEffect(() => {
    console.log("🔍 UserInfo available:", userInfo);
    console.log("🔍 NextAuth session:", nextAuthSession);
    console.log("🔍 API session:", apiSession);
    console.log("🔍 Auth method:", authMethod);
    console.log("🔍 Is authenticated:", isAuthenticated);
    console.log("🔍 Is NextAuth:", isNextAuth);
    console.log("🔍 Is Workday:", isWorkday);
    console.log("🔍 Auth loading:", authLoading);
    console.log("🔍 Auth error:", authError);
  }, [userInfo, nextAuthSession, apiSession, authMethod, isAuthenticated, isNextAuth, isWorkday, authLoading, authError]);

  // Clear any potential stored data on component mount
  useEffect(() => {
    console.log("🧹 Component mounted - clearing any stored form data");
    try {
      // Clear all form data backup
      localStorage.removeItem('form_data_backup');
      // Clear any session storage
      sessionStorage.removeItem('questionFormState');
      sessionStorage.removeItem('userFormState');
      console.log("✅ Cleared all potential stored form data");
    } catch (error) {
      console.warn("Failed to clear stored data on mount:", error);
    }
  }, []);
  const [status, setStatus] = useState("active");
  const [validationErrors, setValidationErrors] = useState({});
  const [apiErrors, setApiErrors] = useState({});
  const [isFormValid, setIsFormValid] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [formResetKey, setFormResetKey] = useState(0);
  const [emailToRestore, setEmailToRestore] = useState("");
  // console.log(slug);
  const router = useRouter();
  const dispatch = useDispatch();
  const { openModal, closeModal } = useModal();
  useEffect(() => {
    dispatch(setBackNavigation({ isBackEnable: true, label: "User Management" }));
   
    // Always reset form state first, regardless of slug
    console.log("🔄 Resetting form state for slug:", slug, "ID from query param:", id);
    setValidationErrors({});
    setApiErrors({});
    setIsFormValid(false);
    setHasSubmitted(false);
    setFormResetKey(prev => prev + 1); // Force form re-render
    
    // Clear any potential localStorage data for this form
    try {
      const formId = `user_form_${slug}`;
      localStorage.removeItem(`form_data_backup`);
      // Also clear any specific form data
      const allFormData = JSON.parse(localStorage.getItem('form_data_backup') || '{}');
      if (allFormData[formId]) {
        delete allFormData[formId];
        localStorage.setItem('form_data_backup', JSON.stringify(allFormData));
      }
      console.log("🧹 Cleared any stored form data");
    } catch (error) {
      console.warn("Failed to clear stored form data:", error);
    }
    
    if (slug === "create") {
      console.log("📝 Creating new user - resetting form");
      setIsEdit(false);
      // Force reset user state and validation errors for new user creation
      setAdminUser({
        name: "",
        email: "",
        password: "",
        role: "super_admin"
      });
      setStatus("active");
      console.log("✅ Form reset to empty state");
    } else if (slug === "change-password") {
      console.log("🔑 Change password mode");
      setIsEdit(false);
      // Initialize password change form with proper structure
      setAdminUser({
        name: "",
        email: "",
        newPassword: "",
        confirmPassword: ""
      });
      console.log("🔄 ID from query param:", id);
      getUser();
    } else {
      if (!isNaN(slug) && apiSession) {
        console.log("✅ API session available, calling getUser()");
        if (adminUser == null) getUser();
      } else {
        console.log("❌ No API session available, skipping getUser()");
      }
    }
    dispatch(hideLoader());
  }, [apiSession, isAuthenticated, slug]);

  // Handle slug change to reset form for new user creation
  useEffect(() => {
    console.log("🔄 Slug changed to:", slug);
    
    // Always reset form state first
    setValidationErrors({});
    setApiErrors({});
    setIsFormValid(false);
    setIsEdit(false);
    setHasSubmitted(false);
    setFormResetKey(prev => prev + 1); // Force form re-render
    
    if (slug === "create") {
      console.log("🔄 Resetting form for new user creation");
      // Reset form state when creating new user
      setAdminUser({
        name: "",
        email: "",
        password: "",
        role: "super_admin"
      });
      setStatus("active");
      console.log("✅ Form reset complete");
    } else if (slug === "change-password") {
      console.log("🔄 Setting up form for password change");
      console.log("🔄 ID from query param:", id);
      // For change password, we need to get current user data first
      if (apiSession) {
        if (id && !isNaN(id)) {
          // If we have a user ID, get the user data
          console.log("🔄 Getting user data for change password with ID:", id);
          getUser();
        } else {
          // If no user ID, use current user's session data
          console.log("🔄 Using current user session data for change password");
          if (userInfo) {
            setAdminUser({
              name: userInfo.name || userInfo.displayName || "",
              email: userInfo.email || "",
              newPassword: "",
              confirmPassword: ""
            });
            setIsEdit(false);
          } else {
            // Fallback to empty form
            setAdminUser({
              name: "",
              email: "",
              newPassword: "",
              confirmPassword: ""
            });
          }
        }
      } else {
        // If no API session, set empty form
        setAdminUser({
          name: "",
          email: "",
          newPassword: "",
          confirmPassword: ""
        });
      }
    } else {
      // For edit mode, reset to empty first, then let getUser() populate
      setAdminUser({
        name: "",
        email: "",
        password: "",
        role: "super_admin"
      });
    }
  }, [slug]);

  // Validate form whenever user data changes
  useEffect(() => {
    console.log("🔄 User state changed:", adminUser);
    if (adminUser) {
      validateForm(adminUser, isEdit);
    }
  }, [adminUser, isEdit]);

  // Session retry mechanism
  const retrySession = useCallback(async () => {
    if (sessionRetryCount >= 3) {
      console.error('❌ Max session retry attempts reached');
      return;
    }
    
    console.log(`🔄 Retrying session initialization (attempt ${sessionRetryCount + 1}/3)`);
    setSessionRetryCount(prev => prev + 1);
    
    // Clear any existing timeout
    if (sessionRetryTimeout) {
      clearTimeout(sessionRetryTimeout);
    }
    
    // Set a timeout to retry after a delay
    const timeout = setTimeout(() => {
      console.log('🔄 Session retry timeout triggered');
      // Force re-evaluation of session
      setSessionRetryCount(prev => prev + 1);
    }, 2000 * (sessionRetryCount + 1)); // Exponential backoff
    
    setSessionRetryTimeout(timeout);
  }, [sessionRetryCount, sessionRetryTimeout]);

  const getUser = async () => {
    let currentSession = apiSession;
    
    if (!currentSession) {
      console.error('❌ No valid session available for API calls');
      console.log('🔍 Session retry count:', sessionRetryCount);
      
      // Try to retry session if we haven't exceeded max attempts
      if (sessionRetryCount < 3) {
        console.log('🔄 Attempting session retry...');
        await retrySession();
        return;
      }
      
      // Try fallback session
      console.log('🔄 Attempting fallback session...');
      currentSession = await getFallbackSession();
      
      if (!currentSession) {
        console.error('❌ No fallback session available');
        dispatch(hideLoader());
        return;
      }
      
      console.log('✅ Using fallback session');
    }
    console.log("🔍 Getting user data with ID from query param:", id, "for slug:", slug);
    dispatch(showLoader());
    try {
      const res = await getUserApi(currentSession, id);
      console.log("✅ User data received from API:", res.user);
      
        if (slug === "change-password") {
        // For change password, only populate name and email, keep password fields empty
        const changePasswordData = {
          name: res.user.name,
          email: res.user.email,
          newPassword: "",
          confirmPassword: ""
        };
        console.log("🔄 Updating form for change password with data:", changePasswordData);
        console.log("🔄 Current adminUser before update:", adminUser);
        setAdminUser(changePasswordData);
        setIsEdit(false); // Not editing, just changing password
        console.log("🔄 Form updated for change password");
      } else {
        // For regular edit, populate all fields
        setAdminUser(res.user);
        setStatus(res.user.is_active === 1 ? "active" : "inactive");
        setIsEdit(true);
      }
    } catch (error) {
      console.error("❌ Failed to fetch user:", error);
    } finally {
      dispatch(hideLoader());
    }
  };

  const checks = {
    length: /(?=.{8,})/,
    uppercase: /(?=.*[A-Z])/,
    lowercase: /(?=.*[a-z])/,
    number: /(?=.*\d)/,
    special: /(?=.*[!@#$%^&*])/,
  };

  const validate = (password) => {
    return Object.entries(checks).map(([key, regex]) => ({
      key,
      valid: regex.test(password),
    }));
  };

  // Use appropriate password field based on form type
  const passwordToValidate = slug === "change-password" ? (adminUser?.newPassword || "") : (adminUser?.password || "");
  const validated = validate(passwordToValidate);
  const passed = validated.filter((item) => item.valid).length;
  const strengthPercent = (passed / Object.keys(checks).length) * 100;

  const getBarColor = () => {
    if (strengthPercent < 40) return "bg-red-500";
    if (strengthPercent < 80) return "bg-yellow-500";
    return "bg-green-500";
  };

  // Validation functions
  const validateField = (fieldName, value, isEditMode = false) => {
    const errors = { ...validationErrors };
    
    switch (fieldName) {
      case 'name':
        if (value && value.trim().length > 0 && value.trim().length < 2) {
          errors.name = 'Name must be at least 2 characters long';
        } else if (value && value.trim().length > 0) {
          delete errors.name;
        } else {
          // Only show required error if user has interacted with the form
          if (adminUser?.name || adminUser?.email || adminUser?.password) {
            errors.name = 'Name is required';
          } else {
            delete errors.name;
          }
        }
        break;
        
      case 'email':
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (value && value.trim().length > 0 && !emailRegex.test(value.trim())) {
          errors.email = 'Please enter a valid email address';
        } else if (value && value.trim().length > 0) {
          delete errors.email;
        } else {
          // Only show required error if user has interacted with the form
          if (adminUser?.name || adminUser?.email || adminUser?.password) {
            errors.email = 'Email is required';
          } else {
            delete errors.email;
          }
        }
        break;
        
      case 'password':
        if (value && value.trim().length > 0) {
          const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
          if (!passwordRegex.test(value)) {
            errors.password = 'Password must meet all requirements';
          } else {
            delete errors.password;
          }
        } else if (!isEditMode) {
          // Only show required error if user has interacted with the form
          if (adminUser?.name || adminUser?.email || adminUser?.password) {
            errors.password = 'Password is required for new users';
          } else {
            delete errors.password;
          }
        } else if (isEditMode) {
          // For edit mode, password is optional, so clear any existing errors
          delete errors.password;
        }
        break;
        
      case 'currentPassword':
        // Current password validation removed since field is not visible
        break;
        
      case 'newPassword':
        if (!value || value.trim().length === 0) {
          errors.newPassword = 'New password is required';
        } else if (value.trim().length < 8) {
          errors.newPassword = 'Password must be at least 8 characters long';
        } else {
          const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
          if (!passwordRegex.test(value)) {
            errors.newPassword = 'Password must meet all requirements';
          } else {
            delete errors.newPassword;
          }
        }
        break;
        
      case 'confirmPassword':
        if (!value || value.trim().length === 0) {
          errors.confirmPassword = 'Please confirm your new password';
        } else if (value !== adminUser?.newPassword) {
          errors.confirmPassword = 'Passwords do not match';
        } else {
          delete errors.confirmPassword;
        }
        break;
        
      default:
        break;
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Validate entire form
  const validateForm = (userData, isEditMode = false) => {
    const errors = {};
    
    if (slug === "change-password") {
      // Password change validation - only validate new password and confirmation
      if (!userData?.newPassword || userData.newPassword.trim().length === 0) {
        errors.newPassword = 'New password is required';
      } else if (userData.newPassword.trim().length < 8) {
        errors.newPassword = 'Password must be at least 8 characters long';
      } else {
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
        if (!passwordRegex.test(userData.newPassword)) {
          errors.newPassword = 'Password must meet all requirements';
        }
      }
      
      if (!userData?.confirmPassword || userData.confirmPassword.trim().length === 0) {
        errors.confirmPassword = 'Please confirm your new password';
      } else if (userData.confirmPassword !== userData.newPassword) {
        errors.confirmPassword = 'Passwords do not match';
      }
    } else {
      // Regular user form validation
      // Only validate if user has started interacting with the form or we're in edit mode
      const hasUserInteracted = userData?.name || userData?.email || userData?.password;
      
      // Validate name
      if (userData?.name && userData.name.trim().length > 0 && userData.name.trim().length < 2) {
        errors.name = 'Name must be at least 2 characters long';
      } else if (hasUserInteracted && (!userData?.name || userData.name.trim().length === 0)) {
        errors.name = 'Name is required';
      }
      
      // Validate email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (userData?.email && userData.email.trim().length > 0 && !emailRegex.test(userData.email.trim())) {
        errors.email = 'Please enter a valid email address';
      } else if (hasUserInteracted && (!userData?.email || userData.email.trim().length === 0)) {
        errors.email = 'Email is required';
      }
      
      // Validate password
      if (userData?.password && userData.password.trim().length > 0) {
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
        if (!passwordRegex.test(userData.password)) {
          errors.password = 'Password must meet all requirements';
        }
      } else if (!isEditMode && hasUserInteracted && (!userData?.password || userData.password.trim().length === 0)) {
        errors.password = 'Password is required for new users';
      }
    }
    
    setValidationErrors(errors);
    const isValid = Object.keys(errors).length === 0;
    setIsFormValid(isValid);
    return isValid;
  };

  // Function to show submit confirmation modal
  const showSubmitConfirmation = () => {
    // Set hasSubmitted to true to show errors
    setHasSubmitted(true);
    
    // Force validation of all fields on submit
    const errors = {};
    
    if (slug === "change-password") {
      // Password change validation - only validate new password and confirmation
      if (!adminUser?.newPassword || adminUser.newPassword.trim().length === 0) {
        errors.newPassword = 'New password is required';
      } else if (adminUser.newPassword.trim().length < 8) {
        errors.newPassword = 'Password must be at least 8 characters long';
      } else {
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
        if (!passwordRegex.test(adminUser.newPassword)) {
          errors.newPassword = 'Password must meet all requirements';
        }
      }
      
      if (!adminUser?.confirmPassword || adminUser.confirmPassword.trim().length === 0) {
        errors.confirmPassword = 'Please confirm your new password';
      } else if (adminUser.confirmPassword !== adminUser.newPassword) {
        errors.confirmPassword = 'Passwords do not match';
      }
    } else {
      // Regular user form validation
      // Validate name
      if (!adminUser?.name || adminUser.name.trim().length === 0) {
        errors.name = 'Name is required';
      } else if (adminUser.name.trim().length < 2) {
        errors.name = 'Name must be at least 2 characters long';
      }
      
      // Validate email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!adminUser?.email || adminUser.email.trim().length === 0) {
        errors.email = 'Email is required';
      } else if (!emailRegex.test(adminUser.email.trim())) {
        errors.email = 'Please enter a valid email address';
      }
      
      // Validate password
      if (!isEdit && (!adminUser?.password || adminUser.password.trim().length === 0)) {
        errors.password = 'Password is required for new users';
      } else if (adminUser?.password && adminUser.password.trim().length > 0) {
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
        if (!passwordRegex.test(adminUser.password)) {
          errors.password = 'Password must meet all requirements';
        }
      }
    }
    
    setValidationErrors(errors);
    const isValid = Object.keys(errors).length === 0;
    setIsFormValid(isValid);
    
    // Always show validation errors, don't return early
    if (!isValid) {
      console.error('Please fix all validation errors before submitting');
      // Don't return here - let the validation errors show
    } else {
      // Only show confirmation modal if form is valid
      openModal(
      <div className="p-6 max-w-md mx-auto">
        {/* Icon */}
        <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-green-100">
          <i className={`fas ${slug === "change-password" ? "fa-key" : "fa-check-circle"} text-2xl text-green-600`}></i>
        </div>

        {/* Title */}
        <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
          {slug === "change-password" ? "Change Password" : (isEdit ? "Update User" : "Create User")}
        </h3>

        {/* Message */}
        <p className="text-sm text-gray-600 text-center mb-4">
          {slug === "change-password" 
            ? "Are you sure you want to change the password for this user?"
            : `Are you sure you want to ${isEdit ? "update" : "create"} this super admin user?`
          }
        </p>

        {/* User Details */}
        {/* {slug !== "change-password" && (
          <div className="bg-gray-50 p-3 rounded-md mb-4">
            <p className="text-sm font-medium text-gray-700 mb-2">User Details:</p>
            <div className="text-xs text-gray-600 space-y-1">
              <p><strong>Name:</strong> {adminUser?.name}</p>
              <p><strong>Email:</strong> {adminUser?.email}</p>
              <p><strong>Status:</strong> {status}</p>
              {!isEdit && adminUser?.password && (
                <p><strong>Password:</strong> ••••••••</p>
              )}
            </div>
          </div>
        )} */}

        {/* Buttons */}
        <div className="flex space-x-3">
          <button
            onClick={closeModal}
            className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={async () => {
              closeModal();
              await performUserSubmit();
            }}
            className="flex-1 px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors"
          >
            {slug === "change-password" ? "Change Password" : (isEdit ? "Update" : "Create")}
          </button>
        </div>
      </div>
    );
    }
  };
  useEffect(() => {
    console.log("adminUser", adminUser);
    if (hasSubmitted) {
      validateForm(adminUser);
    } 
  }, [hasSubmitted, adminUser]);

  // Function to handle email restore
  const handleEmailRestore = async () => {
    dispatch(showLoader());
    setApiErrors({});
    
    try {
      console.log("🔄 Admin user email:", adminUser.email);
      const payload = {
        email: adminUser.email,
        restore: true
      };
      
      console.log("🔄 Attempting to restore user with email:", emailToRestore);
      const result = await checkAndRestoreUserApi(apiSession, payload);
      
      console.log("🔍 API Response:", result);
      
      // Check for successful restoration - API returns restored: true and message indicates success
      if (result.restored === true || result.message?.toLowerCase().includes('successfully')) {
        console.log("✅ User restored successfully:", result);
        setEmailToRestore("");
        console.log("🔄 User restored successfully, redirecting to user management page");
        // Show success message and redirect
        router.push(`/dashboard/user-management?msg=User restored successfully`);
        closeModal();
      } else {
        throw new Error(result.message || "Failed to restore user");
      }
    } catch (error) {
      console.error("❌ Failed to restore user:", error);
      setApiErrors({ 
        general: [error.response?.data?.message || error.message || "Failed to restore user. Please try again."] 
      });
      setHasSubmitted(true);
    } finally {
      dispatch(hideLoader());
    }
  };

  // Function to perform the actual user submit after confirmation
  const performUserSubmit = async () => {
    dispatch(showLoader());
    // Clear any previous API errors
    setApiErrors({});
    
    // Get current session with fallback
    let currentSession = apiSession;
    if (!currentSession) {
      console.log('🔄 No session available, trying fallback...');
      currentSession = await getFallbackSession();
      if (!currentSession) {
        console.error('❌ No valid session available for API calls');
        dispatch(hideLoader());
        return;
      }
    }
    
    try {
      if (slug === "change-password") {
        // Handle password change
        
        const payload = {
          name: adminUser?.name,
          email: adminUser?.email,
          role:  "super_admin",
          password: adminUser.newPassword,
          is_active: adminUser?.is_active || 1,
        };
        console.log(adminUser, 'adminUser password change');
        try {
          await updateUserApi(currentSession, payload, adminUser?.id || id);
          console.log("✅ Password changed successfully");
        router.push(`/dashboard/profile/${adminUser?.id||id}?msg=Password changed successfully`);

          // router.back();
        } catch (error) {
          console.error("❌ Failed to change password:", error);
          
          // Handle API validation errors
          if (error.response?.data?.errors) {
            // Check if there's a password error (e.g., password already used)
            if (error.response.data.errors.password && Array.isArray(error.response.data.errors.password)) {
              // Show password error specifically
              setApiErrors({ password: error.response.data.errors.password });
            } else {
              // For other errors, set them all
              setApiErrors(error.response.data.errors);
            }
            setHasSubmitted(true); // Show errors after API failure
            console.error("❌ API validation errors:", error.response.data.errors);
          } else if (error.response?.data?.message) {
            // Check if it's an email already taken error
            if (error.response.data.message.toLowerCase().includes('email') && 
                (error.response.data.message.toLowerCase().includes('already') || 
                 error.response.data.message.toLowerCase().includes('taken') ||
                 error.response.data.message.toLowerCase().includes('exists'))) {
              setApiErrors({ email: ["This email address is already registered. Please use a different email."] });
            } else {
              setApiErrors({ general: [error.response.data.message] });
            }
            setHasSubmitted(true); // Show errors after API failure
            console.error("❌ API error message:", error.response.data.message);
          } else if (error.message) {
            setApiErrors({ general: [error.message] });
            setHasSubmitted(true); // Show errors after API failure
            console.error("❌ Network/Other error:", error.message);
          } else {
            setApiErrors({ general: ["An unexpected error occurred. Please try again."] });
            setHasSubmitted(true); // Show errors after API failure
            console.error("❌ Unknown error occurred");
          }
          dispatch(hideLoader());
          return;
        }
      } else if (isEdit) {  
        const payload = {
          name: adminUser?.name,
          email: adminUser?.email,
          role: "super_admin",
          status: status === "active" ? true : false,
          ...(adminUser?.password ? { password: adminUser?.password } : {}),
        };
        try {
          await updateUserApi(currentSession, payload, adminUser?.id);
          console.log("✅ User updated successfully");
        } catch (error) {
          console.error("❌ Failed to update user:", error);
          console.error("❌ Error response:", error.response?.data);
          console.error("❌ Payload sent:", payload);
          
          // Handle API validation errors
          if (error.response?.data?.errors) {
            setApiErrors(error.response.data.errors);
            setHasSubmitted(true); // Show errors after API failure
            console.error("❌ API validation errors:", error.response.data.errors);
          } else if (error.response?.data?.message) {
            // Check if it's an email already taken error
            if (error.response.data.message.toLowerCase().includes('email') && 
                (error.response.data.message.toLowerCase().includes('already') || 
                 error.response.data.message.toLowerCase().includes('taken') ||
                 error.response.data.message.toLowerCase().includes('exists'))) {
              setApiErrors({ email: ["This email address is already registered. Please use a different email."] });
            } else {
              setApiErrors({ general: [error.response.data.message] });
            }
            setHasSubmitted(true); // Show errors after API failure
            console.error("❌ API error message:", error.response.data.message);
          } else if (error.message) {
            setApiErrors({ general: [error.message] });
            setHasSubmitted(true); // Show errors after API failure
            console.error("❌ Network/Other error:", error.message);
          } else {
            setApiErrors({ general: ["An unexpected error occurred. Please try again."] });
            setHasSubmitted(true); // Show errors after API failure
            console.error("❌ Unknown error occurred");
          }
          return; // Don't navigate back on error
        }
        router.push(`/dashboard/user-management?msg=Super Admin updated successfully`);
        // router.back();
      } else {
        // Validate required fields for creation
        if (!adminUser.password || adminUser.password.trim().length === 0) {
          console.error('Password is required for new users');
          return;
        }
        
        // Basic email validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(adminUser.email)) {
          console.error('Please enter a valid email address');
          return;
        }
        
        const payload = {
          name: adminUser.name?.trim(),
          email: adminUser.email?.trim(),
          password: adminUser.password,
          role: "super_admin",
          status: status === "active" ? true : false,
        };
        
          console.log("🔍 User object:", adminUser);
        console.log("🔍 Status:", status);
        console.log("🔍 Payload being sent:", payload);
        
        // Validate payload before sending
        if (!payload.name || !payload.email || !payload.password) {
          console.error("❌ Invalid payload - missing required fields:", {
            hasName: !!payload.name,
            hasEmail: !!payload.email,
            hasPassword: !!payload.password
          });
          setApiErrors({ general: ["Missing required fields. Please check your input."] });
          setHasSubmitted(true);
          return;
        }
        
        if (!currentSession?.accessToken) {
          console.error('❌ No access token available in session');
          return;
        }
        
        // Test API connection first
        try {
          console.log("🔍 Testing API connection...");
          // Try a simple GET request to verify connection
          const testResponse = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL || "https://assessmentenginedev.mediantlabs.com"}/api/me`, {
            headers: {
              'Authorization': `Bearer ${currentSession.accessToken}`,
              'Content-Type': 'application/json'
            }
          });
          console.log("🔍 Test API response status:", testResponse.status);
          console.log("🔍 Test API response ok:", testResponse.ok);
        } catch (testError) {
          console.error("❌ API connection test failed:", testError);
        }
        
        try {
          await createUserApi(currentSession, payload);
          console.log("✅ User created successfully");
        } catch (error) {
          console.error("❌ Failed to create user:", error);
          console.error("❌ Error response:", error.response?.data);
          console.error("❌ Payload sent:", payload);
          console.error("❌ Error structure:", {
            hasResponse: !!error.response,
            hasData: !!error.response?.data,
            status: error.response?.status,
            message: error.message,
            name: error.name
          });
          
          // Handle API validation errors
          if (error.response?.data?.errors) {
            console.log("🔍 Checking errors object:", error.response.data.errors);
            console.log("🔍 Email errors:", error.response.data.errors.email);
            
            // Check if there's an email validation error that might indicate email already taken
            if (error.response.data.errors.email && 
                Array.isArray(error.response.data.errors.email) &&
                error.response.data.errors.email.some(err => 
                  err.toLowerCase().includes('already') || 
                  err.toLowerCase().includes('taken') ||
                  err.toLowerCase().includes('exists') ||
                  err.toLowerCase().includes('duplicate') ||
                  err.toLowerCase().includes('unique')
                )) {
            // Show email restore modal instead of error
            const currentEmail = adminUser.email || '';
            setEmailToRestore(currentEmail);
            console.log("🔍 Opening email restore modal for:", currentEmail);
            openModal(
              <div className="max-w-md mx-auto">
                {/* Icon */}
                <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-yellow-100">
                  <i className="fas fa-exclamation-triangle text-2xl text-yellow-600"></i>
                </div>

                {/* Title */}
                <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
                  Email Already Exists
                </h3>

                {/* Message */}
                <p className="text-sm text-gray-600 text-center mb-4">
                  The email address <strong>{currentEmail}</strong> is already registered. 
                  Do you want to restore this user account?
                </p>

                {/* Buttons */}
                <div className="flex space-x-3">
                  <button
                    onClick={() => {
                      closeModal();
                      setEmailToRestore("");
                    }}
                    className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
                  >
                    No, Cancel
                  </button>
                  <button
                    onClick={handleEmailRestore}
                    className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
                  >
                    Yes, Restore
                  </button>
                </div>
              </div>
            );
            console.log("📧 Email already taken (from errors), showing restore modal for:", currentEmail);
            } else if (error.response.data.errors.email && 
                       Array.isArray(error.response.data.errors.email)) {
              // For any other email validation errors, also show the restore modal as a fallback
              console.log("📧 Email validation error detected, showing restore modal as fallback");
              const currentEmail = adminUser.email || '';
              setEmailToRestore(currentEmail);
              openModal(
                <div className="max-w-md mx-auto">
                  {/* Icon */}
                  <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-yellow-100">
                    <i className="fas fa-exclamation-triangle text-2xl text-yellow-600"></i>
                  </div>

                  {/* Title */}
                  <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
                    Email Already Exists
                  </h3>

                  {/* Message */}
                  <p className="text-sm text-gray-600 text-center mb-4">
                    The email address <strong>{currentEmail}</strong> is already registered. 
                    Do you want to restore this user account?
                  </p>

                  {/* Buttons */}
                  <div className="flex space-x-3">
                    <button
                      onClick={() => {
                        closeModal();
                        setEmailToRestore("");
                      }}
                      className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
                    >
                      No, Cancel
                    </button>
                    <button
                      onClick={handleEmailRestore}
                      className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
                    >
                      Yes, Restore
                    </button>
                  </div>
                </div>
              );
            } else {
              setApiErrors(error.response.data.errors);
              setHasSubmitted(true); // Show errors after API failure
            }
            console.error("❌ API validation errors:", error.response.data.errors);
          } else if (error.response?.data?.message) {
            // Check if it's an email already taken error
            if (error.response.data.message.toLowerCase().includes('email') && 
                (error.response.data.message.toLowerCase().includes('already') || 
                 error.response.data.message.toLowerCase().includes('taken') ||
                 error.response.data.message.toLowerCase().includes('exists'))) {
              // Show email restore modal instead of error
              const currentEmail = adminUser.email || '';
              setEmailToRestore(currentEmail);
              openModal(
                <div className="max-w-md mx-auto">
                  {/* Icon */}
                  <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-yellow-100">
                    <i className="fas fa-exclamation-triangle text-2xl text-yellow-600"></i>
                  </div>

                  {/* Title */}
                  <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
                    Email Already Exists
                  </h3>

                  {/* Message */}
                  <p className="text-sm text-gray-600 text-center mb-4">
                    The email address <strong>{currentEmail}</strong> is already registered. 
                    Do you want to restore this user account?
                  </p>

                  {/* Buttons */}
                  <div className="flex space-x-3">
                    <button
                      onClick={() => {
                        closeModal();
                        setEmailToRestore("");
                      }}
                      className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
                    >
                      No, Cancel
                    </button>
                    <button
                      onClick={handleEmailRestore}
                      className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
                    >
                      Yes, Restore
                    </button>
                  </div>
                </div>
              );
              console.log("📧 Email already taken, showing restore modal for:", currentEmail);
            } else {
              setApiErrors({ general: [error.response.data.message] });
              setHasSubmitted(true); // Show errors after API failure
            }
            console.error("❌ API error message:", error.response.data.message);
          } else if (error.message) {
            setApiErrors({ general: [error.message] });
            setHasSubmitted(true); // Show errors after API failure
            console.error("❌ Network/Other error:", error.message);
          } else {
            setApiErrors({ general: ["An unexpected error occurred. Please try again."] });
            setHasSubmitted(true); // Show errors after API failure
            console.error("❌ Unknown error occurred");
          }
          return; // Don't navigate back on error
        }
        // router.back();
        router.push(`/dashboard/user-management?msg=Super Admin created successfully`);
      }
    } finally {
      dispatch(hideLoader());
    }
  };

  
  // Show loading while checking authentication
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading user management...</p>
        </div>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated || (!apiSession && !userInfo)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Authentication Required</h1>
          <p className="text-gray-600 mb-4">Please log in to access the user management page.</p>
          <button 
            onClick={() => router.push('/login')}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            title="Navigate to login page"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* <div className="bg-white rounded-lg p-6 min-h-screen"> */}
      <div className="w-full p-6 space-y-4  " style={{ overflowY: "auto" , height: "calc(100vh - 80px)"}}>

        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-medium">
            {slug === "change-password" ? "Change Password" : 
             isEdit ? `Update ${adminUser?.role || 'Super Admin'}` : 
             "Create New Super Admin"}
          </h2>
         
        </div>
        
        {/* Form validation status indicator - only show after submission */}
      
        <form
          key={`form-${slug}-${isEdit}-${formResetKey}`}
          onSubmit={(e) => {
            e.preventDefault();
          }}
          className="space-y-4 w-1/2"
          autoComplete="off"
          noValidate
        >
          {slug === "change-password" ? (
            // Password change form
            <>
             
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">New Password <span className="text-red-500">*</span></label>
                <Input
                  key={`newPassword-${slug}-${formResetKey}`}
                  type="password"
                  placeholder="Enter New Password"
                  inputText={adminUser?.newPassword || ""}
                  onChangeValue={(e) => {
                    const newUser = { ...adminUser, newPassword: e.target.value };
                    setAdminUser(newUser);
                    validateField('newPassword', e.target.value, isEdit);
                    if (apiErrors.newPassword) {
                      setApiErrors(prev => ({ ...prev, newPassword: undefined }));
                    }
                    // Clear password error if it exists
                    if (apiErrors.password) {
                      setApiErrors(prev => ({ ...prev, password: undefined }));
                    }
                    // Reset hasSubmitted to hide errors while typing
                    if (hasSubmitted) {
                      setHasSubmitted(false);
                    }
                  }}
                  classList={validationErrors.newPassword || apiErrors.password ? "border-red-500 focus:border-red-500" : ""}
                ></Input>
                {hasSubmitted && (validationErrors.newPassword || apiErrors.newPassword || apiErrors.password) && (
                  <p className="mt-1 text-sm text-red-600 flex items-center">
                    <i className="fas fa-exclamation-circle mr-1"></i>
                    {validationErrors.newPassword || apiErrors.newPassword?.[0] || apiErrors.password?.[0]}
                  </p>
                )}
                
                {/* Password strength indicator and requirements for change password */}
                {adminUser?.newPassword && (
                  <>
                    <div className="mt-4 h-3 w-full bg-gray-200 rounded overflow-hidden">
                      <div className={`h-full transition-all duration-300 ${getBarColor()}`} style={{ width: `${strengthPercent}%` }}></div>
                    </div>

                    <ul className="mt-4 space-y-1 text-sm">
                      {validated.map(({ key, valid }) => (
                        <li key={key} className={`flex items-center ${valid ? "text-green-600" : "text-gray-600"}`}>
                          {valid ? <i className="fas fa-check-circle text-green-600"></i> : <i className="fas fa-circle text-gray-300"></i>}&nbsp;
                          {
                            {
                              length: "At least 8 characters",
                              uppercase: "One uppercase letter", 
                              lowercase: "One lowercase letter",
                              number: "One number",
                              special: "One special character",
                            }[key]
                          }
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Confirm New Password <span className="text-red-500">*</span></label>
                <Input
                  key={`confirmPassword-${slug}-${formResetKey}`}
                  type="password"
                  placeholder="Confirm New Password"
                  inputText={adminUser?.confirmPassword || ""}
                  onChangeValue={(e) => {
                    const newUser = { ...adminUser, confirmPassword: e.target.value };
                    setAdminUser(newUser);
                    validateField('confirmPassword', e.target.value, isEdit);
                    if (apiErrors.confirmPassword) {
                      setApiErrors(prev => ({ ...prev, confirmPassword: undefined }));
                    }
                    // Reset hasSubmitted to hide errors while typing
                    if (hasSubmitted) {
                      setHasSubmitted(false);
                    }
                  }}
                  classList={validationErrors.confirmPassword ? "border-red-500 focus:border-red-500" : ""}
                ></Input>
                {hasSubmitted && (validationErrors.confirmPassword || apiErrors.confirmPassword) && (
                  <p className="mt-1 text-sm text-red-600 flex items-center">
                    <i className="fas fa-exclamation-circle mr-1"></i>
                    {validationErrors.confirmPassword || apiErrors.confirmPassword?.[0]}
                  </p>
                )}
              </div>
            </>
          ) : (
            // Regular user form
            <>
              <div>
                <label className="">Name <span className="text-red-500">*</span></label>
                <Input
                  key={`name-${slug}`}
                  // labelText="Name"
                  type="text"
                  inputText={adminUser?.name || ""}
                  placeholder="Enter Name"
                  onChangeValue={(e) => {
                    const newUser = { ...adminUser, name: e.target.value };
                    setAdminUser(newUser);
                    // validateField('name', e.target.value, isEdit);
                    // Clear API errors for this field when user starts typing
                    if (apiErrors.name) {
                      setApiErrors(prev => ({ ...prev, name: undefined }));
                    }
                    // Reset hasSubmitted to hide errors while typing
                    if (hasSubmitted) {
                      setHasSubmitted(false);
                    }
                  }}
                  classList={validationErrors.name ? "border-red-500 focus:border-red-500" : ""}
                  autoComplete="off"
                ></Input>
                {hasSubmitted && (validationErrors.name || apiErrors.name) && (
                  <p className="mt-1 text-sm text-red-600 flex items-center">
                    <i className="fas fa-exclamation-circle mr-1"></i>
                    {validationErrors.name || apiErrors.name?.[0]}
                  </p>
                )}
              </div>
            </>
          )}
          
          {slug !== "change-password" && (
            <>
              <div>
                <label className="">Email<span className="text-red-500">*</span></label>
                <Input
                  key={`email-${slug}`}
                  // labelText="Email"
                  type="email"
                  placeholder="Enter Email"
                  inputText={adminUser?.email || ""}
                  autoComplete="off"
                  onChangeValue={(e) => {
                    console.log("e.target.value", e.target.value);
                    setAdminUser({ ...adminUser, email: e.target.value });
                  }}
                  classList={validationErrors.email ? "border-red-500 focus:border-red-500" : ""}
                ></Input>
                {hasSubmitted && (validationErrors.email || apiErrors.email) && (
                  <p className="mt-1 text-sm text-red-600 flex items-center">
                    <i className="fas fa-exclamation-circle mr-1"></i>
                    {validationErrors.email || apiErrors.email?.[0]}
                  </p>
                )}
              </div>
            </>
          )}
          
          {slug !== "change-password" && (
            <>
              <div>
                <label className="">Password <span className="text-red-500">*</span></label>
                <Input
                  key={`password-${slug}`}
                  // labelText="Password"
                  type="password"
                  placeholder="Enter Password"
                  inputText={adminUser?.password || ""}
                  autoComplete="new-password"
                  onChangeValue={(e) => {
                    const newUser = { ...adminUser, password: e.target.value };
                    setAdminUser(newUser);
                    validateField('password', e.target.value, isEdit);
                    // Clear API errors for this field when user starts typing
                    if (apiErrors.password) {
                      setApiErrors(prev => ({ ...prev, password: undefined }));
                    }
                    // Reset hasSubmitted to hide errors while typing
                    if (hasSubmitted) {
                      setHasSubmitted(false);
                    }
                  }}
                  classList={validationErrors.password ? "border-red-500 focus:border-red-500" : ""}
                ></Input>
                {hasSubmitted && (validationErrors.password || apiErrors.password) && (
                  <p className="mt-1 text-sm text-red-600 flex items-center">
                    <i className="fas fa-exclamation-circle mr-1"></i>
                    {validationErrors.password || apiErrors.password?.[0]}
                  </p>
                )}
              </div>
            </>
          )}
          
          {slug !== "change-password" && (
            <>
              <div>
                <div className="mt-4 h-3 w-full bg-gray-200 rounded overflow-hidden">
                  <div className={`h-full transition-all duration-300 ${getBarColor()}`} style={{ width: `${strengthPercent}%` }}></div>
                </div>

                <ul className="mt-4 space-y-1 text-sm">
                  {validated.map(({ key, valid }) => (
                    <li key={key} className={`flex items-center ${valid ? "text-green-600" : "text-gray-600"}`}>
                      {valid ? <i className="fas fa-check-circle text-green-600"></i> : <i className="fas fa-circle text-gray-300"></i>}&nbsp;
                      {
                        {
                          length: "At least 8 characters",
                          uppercase: "One uppercase letter", 
                          lowercase: "One lowercase letter",
                          number: "One number",
                          special: "One special character",
                        }[key]
                      }
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex-1 sm:flex-none min-w-0 w-full sm:w-40 lg:w-50 mb-8">
                <label className="block text-sm font-medium text-gray-700">Status</label>
                 
                  <CustomSelectDropdown
                  // position="up"
                  forceDirection="down"
                   options={[
                    { value: "active", label: "Active", name: "Active" },
                    { value: "inactive", label: "Inactive", name: "Inactive" }
                  ]}
                  value={status}
                    onChange={(e) => {
                      setStatus(e.target.value);
                    // Clear API errors for this field when user changes value
                    if (apiErrors.status) {
                      setApiErrors(prev => ({ ...prev, status: undefined }));
                    }
                    // Reset hasSubmitted to hide errors while typing
                    if (hasSubmitted) {
                      setHasSubmitted(false);
                    }
                    }}
                    placeholder="Select sort option"
                  />
                </div>
              {/* <div className="space-y-2"> */}
              {/* <div className="flex-1 sm:flex-none min-w-0 w-full sm:w-40 lg:w-50">

                <label className="block text-sm font-medium text-gray-700">Status</label>
                <CustomSelectDropdown
                  options={[
                    { value: "active", label: "Active", name: "Active" },
                    { value: "inactive", label: "Inactive", name: "Inactive" }
                  ]}
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    // Clear API errors for this field when user changes value
                    if (apiErrors.status) {
                      setApiErrors(prev => ({ ...prev, status: undefined }));
                    }
                    // Reset hasSubmitted to hide errors while typing
                    if (hasSubmitted) {
                      setHasSubmitted(false);
                    }
                  }}
                  className={apiErrors.status ? "border-red-500" : ""}
                  placeholder="Select Status"
                />
                {hasSubmitted && apiErrors.status && (
                  <p className="mt-1 text-sm text-red-600 flex items-center">
                    <i className="fas fa-exclamation-circle mr-1"></i>
                    {apiErrors.status[0]}
                  </p>
                )}
              </div> */}
            </>
          )}

          <div className="flex justify-end space-x-2 mt-6" style={{ marginBottom: "20px" }}>
            <Button
              type="reset"
              onClicked={() => {
                // router.back();
if(slug === "change-password"){

  router.push(`/dashboard/profile/${userInfo?.id}`);
}else{
  router.back();
}
              }}
              classList="button_gen_dark"
              id="cancelBtn"
              text={"Cancel"}
              tooltip="Cancel and go back to user list"
            ></Button>
            <Button
              type="submit"
              onClicked={() => {
                setHasSubmitted(true)
                showSubmitConfirmation();
              }}
              classList={`button_gen ${!isFormValid ? 'opacity-50 cursor-not-allowed' : ''}`}
              id="createBtn"
              icon={slug === "change-password" ? <i className="fas fa-key"></i> : <i className="far fa-plus"></i>}
              text={slug === "change-password" ? "Change Password" : (isEdit ? "Update" : "Submit")}
              tooltip={!isFormValid ? "Please fill all required fields" : (slug === "change-password" ? "Change the user's password" : (isEdit ? "Update the super admin user" : "Create a new super admin user"))}
            ></Button>
          </div>
        </form>
        
      </div>
      
    </div>
  );
}

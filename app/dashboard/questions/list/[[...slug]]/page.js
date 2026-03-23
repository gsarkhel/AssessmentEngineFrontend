"use client";
import React, { useEffect, useState } from "react";
import Button from "@/components/Button";
import { useRouter, useSearchParams } from "next/navigation";
import QDetailsCard from "../../../components/QDetailsCard";
import NotificationBar from "@/components/NotificationBar";
import { useModal } from "@/lib/ModalProvider";
import TableWithFilters, { TABLE_PAGE_SIZE_OPTIONS } from "../../../components/TableWithFilters";
import AuditTrailModal from "@/components/AuditTrailModal";
import { useDispatch, useSelector } from "react-redux";
import { stripTags } from "@/app/utils/utils";
import { getApiSession, getAccessToken } from "@/app/utils/sessionHelper";
import DropDownButton from "@/components/DropDownButton";
import { AssignToBankApi, deleteQuestionApi, getAllQuestionsApi, RemoveFromBankApi, exportClientTemplateApi } from "@/modules/question/api";
import { exportQuestionsClientTemplateApi, getQuestionBankQuestionsApi } from "@/modules/question-bank/api";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { hideLoader, setBackNavigation, showLoader } from "@/store/slices/global";
import { getMyProfileApi } from "@/modules/user/api";

import { setQuestionsInStore, setQuestionsInStoreForbank } from "@/store/slices/question";
import { getQuestionBankBySlugApi, getQuestionBankAuditTrailApi, getAllQuestionsApiWithQuestionBankId } from "@/modules/question-bank/api";
import ViewToggle from "@/app/dashboard/components/ViewToggle";
import VerticleLine from "@/app/dashboard/components/VerticleLine";
import HeaderListOfUsedgrp from "../../../components/headerListOfUsedgrp";
import CustomSelectDropdown from "@/components/CustomSelectDropdown";

const pattern = /^\d+-/;

// CRITICAL: Error page component with auto-redirect functionality
// This component handles SSO login errors and can automatically redirect after a delay
function SSOErrorPage({ errorMessage, onGoToLogin, autoRedirect = false, redirectDelay = 5000 }) {
  // Auto-redirect after specified delay
  useEffect(() => {
    if (autoRedirect) {
      const timer = setTimeout(() => {
        onGoToLogin();
      }, redirectDelay);
      
      return () => clearTimeout(timer);
    }
  }, [autoRedirect, redirectDelay, onGoToLogin]);
  
  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-lg p-8 text-center">
        <div className="text-red-500 text-5xl mb-4">
          <i className="far fa-times-circle"></i>
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-3">Authentication Failed</h1>
        <p className="text-gray-700 mb-6 whitespace-pre-wrap break-words">{errorMessage}</p>
        {autoRedirect && (
          <p className="text-sm text-gray-500 mb-4">
            Redirecting to login page in {redirectDelay / 1000} seconds...
          </p>
        )}
        <div className="flex flex-col sm:flex-row justify-center gap-3">
          <button
            onClick={onGoToLogin}
            className="px-5 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
          >
            Go to Login
          </button>
        </div>
      </div>
    </div>
  );
}

export default function page({ params }) {
  const { slug: slugs } = React.use(params);
  const searchParams = useSearchParams();
  const router = useRouter();
  
  // Check if there's an error message in URL parameters (from SSO login failure)
  // Initialize with safe defaults first, then compute values
  // Support both: msg + error=authentication_failed and sso_login_error parameters
  const hasErrorInUrl = (() => {
    try {
      if (!searchParams) return false;
      // Check for msg parameter with error=authentication_failed
      const hasMsgError = searchParams.has("msg") && searchParams.has("error") && searchParams.get("error") === "authentication_failed";
      // Check for sso_login_error parameter
      const hasSsoError = searchParams.has("sso_login_error");
      return hasMsgError || hasSsoError;
    } catch (error) {
      console.error("Error checking URL parameters:", error);
      return false;
    }
  })();
  
  const decodedErrorMessage = (() => {
    try {
      if (!hasErrorInUrl || !searchParams) return null;
      
      // Priority 1: Check for sso_login_error parameter (from dashboard redirect)
      if (searchParams.has("sso_login_error")) {
        const ssoErrorFromUrl = searchParams.get("sso_login_error");
        if (!ssoErrorFromUrl) return null;
        try {
          return decodeURIComponent(ssoErrorFromUrl);
        } catch (decodeError) {
          // If decoding fails, use the original message
          console.warn("Failed to decode sso_login_error message, using original:", decodeError);
          return ssoErrorFromUrl;
        }
      }
      
      // Priority 2: Check for msg parameter with error=authentication_failed (legacy format)
      if (searchParams.has("msg")) {
        const errorMessageFromUrl = searchParams.get("msg");
        if (!errorMessageFromUrl) return null;
        try {
          return decodeURIComponent(errorMessageFromUrl);
        } catch (decodeError) {
          // If decoding fails, use the original message
          console.warn("Failed to decode error message, using original:", decodeError);
          return errorMessageFromUrl;
        }
      }
      
      return null;
    } catch (error) {
      console.error("Error processing error message:", error);
      return null;
    }
  })();
  
  // Use unified authentication method to support both NextAuth and Workday SSO
  // NOTE: Hooks must be called unconditionally, but we'll check for errors early and return before API calls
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
  
  // CRITICAL: Store SSO login error in state so it persists even if URL params are cleared
  // Initialize from URL params synchronously (before hooks) to catch error immediately
  // NOTE: We can't check auth method at initialization, so we'll initialize it and then
  // clear it later if user is NextAuth (SSO errors only apply to Workday)
  // MUST BE DECLARED BEFORE useEffects that use it
  const [ssoLoginError, setSsoLoginError] = useState(() => {
    try {
      if (searchParams?.has("sso_login_error")) {
        const ssoError = searchParams.get("sso_login_error");
        if (ssoError) {
          const decodedMsg = decodeURIComponent(ssoError);
          console.log("🔴 SSO login error found in URL, initializing state (will verify auth method later):", decodedMsg);
          return decodedMsg;
        }
      }
    } catch (e) {
      console.error("Error initializing ssoLoginError from URL:", e);
    }
    return null;
  });
  
  // API Session state
  const [apiSession, setApiSession] = useState(null);
  
  // Update apiSession whenever authentication data changes
  useEffect(() => {
    const session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo]);

  // Fetch current user profile to check admin role
  // CRITICAL: Skip all API calls if there's an SSO login error (in state or URL)
  // BUT: Only skip for Workday users - NextAuth users should proceed normally
  useEffect(() => {
    // Don't make any API calls if there's an SSO login error AND user is using Workday
    // SAFETY: Explicitly check !isNextAuth to ensure NextAuth users are never blocked
    if (!isNextAuth && isWorkday && (ssoLoginError || (hasErrorInUrl && decodedErrorMessage))) {
      const errorMsg = ssoLoginError || decodedErrorMessage;
      console.log("⚠️ SSO login error detected (Workday), skipping all API calls:", errorMsg);
      return;
    }

    const fetchCurrentUserProfile = async () => {
      if (!apiSession) {
        console.log("❌ No API session available, skipping user profile fetch");
        return;
      }

      try {
        console.log("🔍 Fetching current user profile to check admin role");
        const userProfile = await getMyProfileApi(apiSession);
        const userData = userProfile?.user || userProfile.data;
        
        console.log("🔍 User profile data:", userData);
        
        if (userData) {
          setCurrentUserRole(userData.role || userData.roles?.name);
          
          // Store current user email
          const userEmail = userData.email || userInfo?.email;
          setCurrentUserEmail(userEmail);
          
          // Check if user is admin (super_admin or admin role)
          const userRole = userData.role || userData.roles?.name;
          const isAdminUser = userRole === 'super_admin' || userRole === 'Super Admin' || userRole === 'admin';
          
          console.log("🔍 User role:", userProfile, "Is admin:", isAdminUser, "User email:", userEmail);
          setIsAdmin(isAdminUser);
        }
      } catch (error) {
        console.error("❌ Failed to fetch user profile:", error);
        // Default to non-admin if profile fetch fails
        setIsAdmin(false);
      }
    };

    fetchCurrentUserProfile();
  }, [apiSession, ssoLoginError, hasErrorInUrl, decodedErrorMessage]);
  
  const { openModal, closeModal } = useModal();
  const subHeaderdata = ["Created By", "Languages", "Tags"];
  const [selectedQuestions, setSelectedQuestions] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [listView, setListView] = useState(true);
  const [notificationShow, setNotificationShow] = useState(false);
  const [auditTrailModalOpen, setAuditTrailModalOpen] = useState(false);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditTrailData, setAuditTrailData] = useState([]);
  const [selectedLanguage, setSelectedLanguage] = useState("");
  const [selectedOrder, setSelectedOrder] = useState("desc");
  const [order_by, setOrder_by] = useState("id");
  const [searchString, setSearchString] = useState("");
  const [debouncedSearchString, setDebouncedSearchString] = useState("");
  const [questionBank, setQuestionBank] = useState(null);
  const [currentUserRole, setCurrentUserRole] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUserEmail, setCurrentUserEmail] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(TABLE_PAGE_SIZE_OPTIONS[0]);
  const [pagination, setPagination] = useState(null);
  
  // Local state for temporary selections in create-bank mode
  const [tempSelectedQuestions, setTempSelectedQuestions] = useState([]);
  const { selectedQuestions: selectedQuestionsFromStore } = useSelector((state) => state?.question);
  const { selectedQuestionsForBank } = useSelector((state) => state?.question);

  // router is already declared at the top of the component
  const { languages } = useSelector((state) => state?.global);
  const [notificationMsg, setNotificationMsg] = useState("");
  const [isErrorNotification, setIsErrorNotification] = useState(false);



  const isQuestionBankmain = slugs?.length > 0 && !pattern.test(slugs?.[0]) && slugs?.[0] !== "create-bank";
  const questionBankIdmain = isQuestionBankmain ? slugs?.[0]?.replace(/\D/g, "") : "";
  // Function to remove msg parameter from URL


  console.log("questionBankIdmain", questionBankIdmain);
  const removeMsgFromUrl = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.delete('msg');
    url.searchParams.delete('error');
    url.searchParams.delete('sso_login_error');
    router.replace(url.pathname + url.search, { scroll: false });
  };
  // const apiSession = getApiSession({ isNextAuth, isWorkday, session, userInfo });
  const dispatch = useDispatch();
  
  // Get the appropriate session object for API calls
 

  // Debug information (can be removed in production)
 
  const TypeOfQuestions = [
    { text: "Single Choice", value: "SingleChoice", minOpt: "3" },
    { text: "Multiple Choice", value: "MultipleChoice", minOpt: "4" },
    { text: "True or False", value: "TrueFalse", minOpt: "2" },
    { text: "Drop Down", value: "Dropdown", minOpt: "2" },
    { text: "Matching", value: "Matching", minOpt: "3" },
    { text: "Ranking", value: "Ranking", minOpt: "4" },
    { text: "Fill in the Blank", value: "FillInTheBlank", minOpt: "3" },
  ];

  function getQuestionText(qtype, questionData = null) {
    const match = TypeOfQuestions.find((q) => q.value === qtype);
    if (!match) return null;
    
    // Special handling for MultipleChoice: check if multiple is false
    if (qtype === "MultipleChoice" && (questionData?.options?.isMultiple === false || questionData?.options?.multiple === false)) {
      return "Single Choice";
    }
    
    return match.text;
  }

  // Check if current user can edit a question
  // Rules:
  // 1. Super admin can edit all questions
  // 2. If question has creator data, only creator (email match) can edit
  // 3. If question has no creator data, allow edit (backwards compatibility for old questions)
  const canEditQuestion = (question) => {
    // Super admin can edit all questions
    if (isAdmin) {
      console.log("✅ Super admin - edit allowed:", question.id);
      return true;
    }

    // Check if question has creator data
    if (!question?.creator || !question.creator?.email) {
      // No creator data - allow edit for backwards compatibility (old questions)
      // If you want strict enforcement, change this to return false
      console.log("⚠️ Question has no creator data, allowing edit (backwards compatibility):", question.id);
      return true;
    }

    // Question has creator data - check if current user is the creator
    const creatorEmail = question.creator.email;
    if (!currentUserEmail) {
      // No current user email - can't verify ownership, don't allow edit
      console.log("⚠️ No current user email, edit not allowed:", question.id);
      return false;
    }

    // Check if current user email matches creator email (case-insensitive)
    const canEdit = currentUserEmail.toLowerCase() === creatorEmail.toLowerCase();
    
    console.log("🔍 Edit permission check:", {
      questionId: question.id,
      currentUserEmail,
      creatorEmail,
      isAdmin,
      canEdit
    });

    return canEdit;
  };
  const SortData = [
   
    {
      name: "Most Recent to Oldest",
      order_by: "id",
      order_direction: "desc",
    },
   
    {
      name: "Alphabetically A-Z",
      order_by: "title",
      order_direction: "asc",
    },
    {
      name: "Alphabetically Z-A",
      order_by: "title",
      order_direction: "desc",
    },
    
  ];
  
  // Retry function with exponential backoff
  const retryWithBackoff = async (fn, maxRetries = 3, baseDelay = 1000) => {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        if (error.response?.status === 429 && attempt < maxRetries) {
          const delay = baseDelay * Math.pow(2, attempt - 1);
          console.log(`⏳ Rate limited, retrying in ${delay}ms (attempt ${attempt}/${maxRetries})`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        throw error;
      }
    }
  };

  // Client-side sorting function
  const sortQuestions = (questions, orderBy, orderDirection) => {
    if (!orderBy || !orderDirection || questions.length === 0) {
      return questions;
    }

    return [...questions].sort((a, b) => {
      let aValue, bValue;

      switch (orderBy) {
        case 'title':
          aValue = stripTags(a.title || '').toLowerCase();
          bValue = stripTags(b.title || '').toLowerCase();
          break;
        case 'id':
          aValue = parseInt(a.id) || 0;
          bValue = parseInt(b.id) || 0;
          break;
        case 'created_at':
          aValue = new Date(a.created_at || 0);
          bValue = new Date(b.created_at || 0);
          break;
        case 'updated_at':
          aValue = new Date(a.updated_at || 0);
          bValue = new Date(b.updated_at || 0);
          break;
        case 'language':
          aValue = (a.available_languages || []).join(',').toLowerCase();
          bValue = (b.available_languages || []).join(',').toLowerCase();
          break;
        default:
          return 0;
      }

      if (orderDirection === 'asc') {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });
  };

  // get All questions data from server
  const getQuestionData = async () => {
    console.log("🔄 getQuestionData() called");
    
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      dispatch(hideLoader());
      setLoading(false);
      return;
    }
    
    setLoading(true);
    dispatch(showLoader());
    
    try {
      // Build API parameters, only including non-empty values
      const apiParams = {
         per_page: perPage.toString(),
         page: currentPage.toString(), // Add current page parameter
      };
      let tempLanguage = ""; // Default to empty string
      
      // Update language parameter if a specific language is selected
      if (selectedLanguage && selectedLanguage.trim() !== "" ) {
        if(selectedLanguage === "es") {
          tempLanguage = "es-419";
        } else {
          tempLanguage = selectedLanguage;
        }
      }
      if (debouncedSearchString && debouncedSearchString.trim() !== "") {
        apiParams.search = debouncedSearchString.trim();
      }
      
      if (order_by && order_by.trim() !== "") {
        apiParams.order_by = order_by;
      }
      
      if (selectedOrder && selectedOrder.trim() !== "") {
        apiParams.order_direction = selectedOrder;
      }
      

     
      // Handle question bank ID - only add to params if using general questions API
      if (slugs?.[0] !== "create-bank" && slugs?.length > 0 && !pattern.test(slugs?.[0])) {
        const questionBankId = slugs?.[0]?.replace(/\D/g, "");
        if (questionBankId && questionBankId.trim() !== "" && !isQuestionBankmain) {
          apiParams.question_bank_id = questionBankId;
        }
      }
      
      console.log("📋 API parameters:", apiParams);
      console.log("🔀 Sort parameters - order_by:", order_by, "order_direction:", selectedOrder);
      
      // Use question bank API if we're in a question bank context
      let res;
      if (isQuestionBankmain && questionBankIdmain) {
        console.log("🔄 Using question bank API for bank ID:", questionBankIdmain);
        console.log("🔍 Question bank slug being used:", slugs?.[0]);
        console.log("🔍 Language parameter (tempLanguage):", tempLanguage);
        apiParams.language = tempLanguage || "en";
        console.log("🔍 API parameters being sent:", apiParams);
        if(searchString !== ""){
          apiParams.question_bank_id = slugs?.[0];
          res = await retryWithBackoff(() => getAllQuestionsApiWithQuestionBankId(apiSession, slugs?.[0], apiParams));
        } else {
          res = await retryWithBackoff(() => getQuestionBankQuestionsApi(apiSession, slugs?.[1], apiParams));
        }
      } else {
        console.log("🔍 Language parameter (tempLanguage):", tempLanguage);
        apiParams.lang = tempLanguage;
        console.log("🔄 Using general questions API");
        console.log("🔍 API parameters being sent:", apiParams);
        res = await retryWithBackoff(() => getAllQuestionsApi(apiSession, apiParams));
      }

      console.log("✅ API call successful:", res);
      
      // Extract questions and pagination from response
      // Response structure: { data: [...], pagination: {...} } or { questions: [...], pagination: {...} }
      let questionsData = [];
      let paginationData = null;
      
      if (Array.isArray(res)) {
        // Response is directly an array (backwards compatibility)
        questionsData = res;
      } else if (Array.isArray(res.data)) {
        // Response has data property with array
        questionsData = res.data;
        paginationData = res.pagination;
      } else if (res.data && Array.isArray(res.data.data)) {
        // Nested data structure
        questionsData = res.data.data;
        paginationData = res.data.pagination || res.pagination;
      } else if (res.data && Array.isArray(res.data.questions)) {
        // Response has questions property
        questionsData = res.data.questions;
        paginationData = res.data.pagination || res.pagination;
      } else if (Array.isArray(res.questions)) {
        // Response has questions at root level
        questionsData = res.questions;
        paginationData = res.pagination;
      } else {
        console.warn("⚠️ Unexpected response structure:", res);
        questionsData = [];
      }
      
      // Update pagination state
      if (paginationData) {
        setPagination(paginationData);
        console.log("📊 Pagination info:", paginationData);
      } else {
        // If no pagination data, create a default one based on current data
        setPagination({
          current_page: currentPage,
          total_pages: 1,
          total_questions: questionsData.length,
          per_page: 100
        });
      }
      
      // Apply client-side sorting as fallback (only if needed)
      // Note: Server-side sorting should be preferred, but we keep this as fallback
      const sortedQuestions = sortQuestions(questionsData || [], order_by, selectedOrder);
      console.log("🔄 Questions loaded:", sortedQuestions.length, "items");
      
      setQuestions(sortedQuestions);
    } catch (error) {
      console.error("❌ API call failed:", error);
      setQuestions([]);
      
      // Show user-friendly error message for rate limiting
      if (error.response?.status === 429) {
        setNotificationMsg("Too many requests. Please wait a moment and try again.");
        setIsErrorNotification(true);
        setNotificationShow(true);
      } else if (error.response?.status >= 500) {
        setNotificationMsg("Server error. Please try again later.");
        setIsErrorNotification(true);
        setNotificationShow(true);
      } else {
        setNotificationMsg("Failed to load questions. Please try again.");
        setIsErrorNotification(true);
        setNotificationShow(true);
      }
    } finally {
      setLoading(false);
    }

    // Load question bank data if needed
    if (slugs?.[1]) {
      try {
        const res = await retryWithBackoff(() => getQuestionBankBySlugApi(apiSession, slugs?.[1]));
        setQuestionBank(res.data);
        console.log(res.data, "res.data---")
      } catch (error) {
        console.error("❌ Failed to load question bank:", error);
        setQuestionBank(null);
      }
    }

    dispatch(hideLoader());
  };

  // Fetch audit trail data
  const fetchAuditTrailData = async () => {
    if (!apiSession || !slugs?.[1]) {
      console.error('❌ No valid session or question bank slug for audit trail');
      return;
    }

    try {
      console.log('🔄 Fetching audit trail data for question bank:', slugs[1]);
      const res = await getQuestionBankAuditTrailApi(apiSession, slugs[1]);
      console.log('✅ Audit trail data fetched:', res);
      setAuditTrailData(res.data || []);
    } catch (error) {
      console.error('❌ Failed to fetch audit trail data:', error);
      setAuditTrailData([]);
    }
  };
  
  // NOTE: Error state initialization moved above, before authentication hooks

  // All useEffect hooks must be declared before any conditional returns
  useEffect(() => {
    // CRITICAL: Only process SSO errors for Workday users
    // NextAuth users should ignore sso_login_error parameter
    // Don't process sso_login_error as notification if we're showing error page
    // SAFETY: Explicitly check !isNextAuth to ensure NextAuth users are never blocked
    if (!isNextAuth && isWorkday && ssoLoginError) {
      console.log("⚠️ SSO login error in state (Workday), skipping notification handling");
      return; // Exit early - error page will be shown instead
    }
    
    console.log("--------", searchParams.has("msg"), searchParams.has("sso_login_error"));
    
    // Handle sso_login_error parameter (priority - from dashboard redirect)
    // NOTE: Only process for Workday users - NextAuth users should ignore this
    // SAFETY: Explicitly check !isNextAuth to ensure NextAuth users are never blocked
    if (!isNextAuth && isWorkday && searchParams.has("sso_login_error")) {
      try {
        const ssoError = searchParams.get("sso_login_error");
        // Decode the message in case it was URL encoded
        const decodedMsg = ssoError ? decodeURIComponent(ssoError) : ssoError;
        console.log("SSO login error from URL:", decodedMsg);
        setNotificationMsg(decodedMsg);
        setIsErrorNotification(true); // Always an error for sso_login_error
        setNotificationShow(true);
        
        // Remove sso_login_error parameter from URL after showing notification
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          url.searchParams.delete('sso_login_error');
          router.replace(url.pathname + url.search, { scroll: false });
        }
      } catch (e) {
        console.error("Error handling sso_login_error:", e);
      }
      return; // Exit early if sso_login_error is present
    }
    
    // Handle msg parameter (legacy format)
    if (searchParams.has("msg")) {
      try {
        const msg = searchParams.get("msg");
        // Decode the message in case it was URL encoded
        const decodedMsg = msg ? decodeURIComponent(msg) : msg;
        const isError = searchParams.has("error") && searchParams.get("error") === "authentication_failed";
        console.log("Message from URL:", decodedMsg, "Is error:", isError);
        setNotificationMsg(decodedMsg);
        setIsErrorNotification(isError); // Set as error if authentication_failed
        setNotificationShow(true);
        
        // Remove error and msg parameters from URL after showing notification
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          url.searchParams.delete('msg');
          url.searchParams.delete('error');
          router.replace(url.pathname + url.search, { scroll: false });
        }
      } catch (e) {
        console.error("Error handling msg parameter:", e);
      }
    }
  }, [searchParams, router]);
  
  // Debounce search input to prevent excessive API calls
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchString(searchString);
    }, 500);

    return () => clearTimeout(timer);
  }, [searchString]);
  
  useEffect(() => {
    console.log("notificationShow useEffect triggered:", notificationShow)
    if (notificationShow) {
      console.log("Setting up timer for notification")
      const timer = setTimeout(() => {
        console.log("Timer expired, hiding notification")
        setNotificationShow(false);
        removeMsgFromUrl();
      }, 5000);
      
      // Cleanup timer on unmount or when notificationShow changes
      return () => {
        console.log("Cleaning up timer")
        clearTimeout(timer);
      }
    }
  }, [notificationShow]);
  
  useEffect(() => {
    dispatch(setQuestionsInStore([]));
    dispatch(
      setBackNavigation({
        label: slugs?.length > 1 ? "Question Bank" : "Question List",
        isBackEnable: slugs?.length > 1,
        navigationPath: slugs?.length > 1 ? "/dashboard/question-bank/list" : "/dashboard/questions/list",
      })
    );
  }, [slugs]);
  
  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedLanguage, debouncedSearchString, selectedOrder, order_by]);
  
  // Reset to first page when perPage changes
  useEffect(() => {
    setCurrentPage(1);
  }, [perPage]);
  
  useEffect(() => {
    // CRITICAL: Don't make API calls if there's an SSO login error (in state or URL)
    // BUT: Only skip for Workday users - NextAuth users should proceed normally
    // This prevents calling question API which would fail and show a different error
    // SAFETY: Explicitly check !isNextAuth to ensure NextAuth users are never blocked
    if (!isNextAuth && isWorkday && (ssoLoginError || (hasErrorInUrl && decodedErrorMessage))) {
      const errorMsg = ssoLoginError || decodedErrorMessage;
      console.log("⚠️ SSO login error detected (Workday), skipping getQuestionData() API call:", errorMsg);
      return;
    }
    
    // const apiSession = getApiSession({ isNextAuth, isWorkday, session, userInfo });
  
    
    if (apiSession) {
      console.log("✅ API session available, calling getQuestionData()");
      getQuestionData();
    } else {
      console.log("❌ No API session available, skipping getQuestionData()");
    }
  }, [isAuthenticated, userInfo, selectedLanguage, debouncedSearchString, selectedOrder, order_by, authMethod, apiSession, currentPage, perPage, ssoLoginError, hasErrorInUrl, decodedErrorMessage]);
  
  useEffect(() => {
    console.log(selectedQuestionsForBank, "selectedQuestionsForBank ", selectedQuestions);
    if (
      slugs?.[0] === "create-bank" &&
      selectedQuestionsForBank &&
      selectedQuestionsForBank.length > 0
    ) {
      setSelectedQuestions(selectedQuestionsForBank);
      setTempSelectedQuestions(selectedQuestionsForBank); // Initialize temp selections with existing bank selections
      dispatch(setQuestionsInStore(selectedQuestionsForBank));
    }
    else if (slugs?.[0]?.includes("-add") && selectedQuestionsFromStore?.length > 0) {
      console.log("added from list ", selectedQuestionsFromStore);
      setSelectedQuestions(selectedQuestionsFromStore);
      // dispatch(setQuestionsInStore(selectedQuestionsFromStore));
    }
  }, []);
  
  // Add debug log to confirm if selectedQuestions is updating
  useEffect(() => {
    console.log('DEBUG: selectedQuestions updated:', selectedQuestions);
  }, [selectedQuestions]);

  // Add debug log to confirm if tempSelectedQuestions is updating
  useEffect(() => {
    console.log('DEBUG: tempSelectedQuestions updated:', tempSelectedQuestions);
  }, [tempSelectedQuestions]);

  // CRITICAL: Store SSO login error from URL in state immediately when detected
  // BUT: Only for Workday users - NextAuth users should ignore sso_login_error
  // This must happen early to persist the error even if URL params are cleared
  // Update error state if URL changes (but don't clear if already set - persist the error)
  useEffect(() => {
    // If user is NextAuth, clear any SSO error state and URL parameter (not relevant for NextAuth)
    if (isNextAuth) {
      if (ssoLoginError) {
        console.log("ℹ️ NextAuth user - clearing SSO error state (not applicable)");
        setSsoLoginError(null);
      }
      if (searchParams.has("sso_login_error")) {
        console.log("ℹ️ NextAuth user - removing sso_login_error from URL (not applicable)");
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          url.searchParams.delete('sso_login_error');
          router.replace(url.pathname + url.search, { scroll: false });
        }
      }
      return; // Exit early for NextAuth users
    }
    
    // Only process SSO errors for Workday authentication
    if (isWorkday && searchParams.has("sso_login_error") && !ssoLoginError) {
      try {
        const ssoError = searchParams.get("sso_login_error");
        if (ssoError) {
          const decodedMsg = decodeURIComponent(ssoError);
          console.log("🔴 SSO login error detected in URL (Workday), updating state:", decodedMsg);
          setSsoLoginError(decodedMsg);
        }
      } catch (e) {
        console.error("Error processing sso_login_error:", e);
      }
    }
  }, [searchParams, ssoLoginError, isWorkday, isNextAuth, router]);

  // PRIORITY: If there's an SSO login error (from state or URL), show error page FIRST
  // CRITICAL: Only show SSO errors for Workday authentication, NOT NextAuth
  // NextAuth users should never see SSO login errors - they use a different authentication flow
  // This ensures NextAuth users can access the page even if sso_login_error is in URL from previous session
  // SAFETY: Explicitly check !isNextAuth (and ensure isNextAuth is not undefined/null) to ensure NextAuth users are never blocked
  // Only show error if we're CERTAIN it's Workday (isNextAuth must be explicitly false, not undefined)
  // ABSOLUTE SAFETY: If isNextAuth is true, NEVER show error page (even if other conditions are met)
  const displayError = (isNextAuth === true) ? null : (isNextAuth === false && isWorkday === true && (ssoLoginError || (hasErrorInUrl && decodedErrorMessage ? decodedErrorMessage : null))) || null;
  
  // CRITICAL: Check error BEFORE any other rendering logic
  // But ONLY for Workday SSO errors - NextAuth users should proceed normally
  // SAFETY: Triple-check - only show if isNextAuth is explicitly false AND isWorkday is explicitly true
  // ABSOLUTE SAFETY: If isNextAuth is true, NEVER show error page
  // This prevents blocking when auth method is still being determined (undefined values)
  if (isNextAuth === true) {
    // NextAuth user - never show SSO error page, proceed normally
  } else if (displayError && isNextAuth === false && isWorkday === true) {
    const handleGoToLogin = () => {
      // Clear error state before navigating
      setSsoLoginError(null);
      router.push('/login');
    };
    
    return (
      <SSOErrorPage
        errorMessage="Unauthorized User! Only Content Author Login Allowed."
        onGoToLogin={handleGoToLogin}
        autoRedirect={true}
        redirectDelay={5000}
      />
    );
  }

  // Show loading while checking authentication
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading questions...</p>
        </div>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated || (!apiSession && !userInfo)) {
    // Show generic "Authentication Required" message
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Authentication Required</h1>
          <p className="text-gray-600 mb-4">Please log in to access the questions page.</p>
          <button 
            onClick={() => router.push('/login')}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  const deleteSelectedQuestions = async () => {
    
    
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      setNotificationMsg("No valid session available for deletion. Please try again.");
      setNotificationShow(true);
      closeModal();
      return;
    }
    
    try {
      if (slugs?.length == 2) {
        //alert("remove from bank");
        await retryWithBackoff(() => RemoveFromBankApi(apiSession, {
          question_ids: selectedQuestionsFromStore?.map((i) => i.id),
          question_bank_id: parseInt(slugs[0]),
        }));
        setNotificationShow(true);
        setNotificationMsg(`${selectedQuestionsFromStore.length} Question${selectedQuestionsFromStore.length !== 1 ? "s" : ""} deleted from the Question Bank`);
        setIsErrorNotification(false);
        getQuestionData();
        // Clear selected questions after successful deletion
        dispatch(setQuestionsInStore([]));
        setSelectedQuestions([]);
        closeModal();
      } else {
        await retryWithBackoff(() => deleteQuestionApi(
          apiSession,
          selectedQuestionsFromStore?.map((i) => i.slug)
        ));
        setNotificationShow(true);
        setNotificationMsg(`${selectedQuestionsFromStore.length} Question${selectedQuestionsFromStore.length !== 1 ? "s" : ""} deleted from the Question List`);
        setIsErrorNotification(false);
        getQuestionData();
        // Clear selected questions after successful deletion
        dispatch(setQuestionsInStore([]));
        setSelectedQuestions([]);
        closeModal();
      }
    } catch (error) {
      console.error("❌ Delete failed:", error);
      // Show error message
      const errorMessage = error?.response?.data?.message || 
                          error?.message || 
                          "Failed to delete questions. Please try again.";
      setNotificationMsg(errorMessage);
      setIsErrorNotification(true);
      setNotificationShow(true);
      // Close modal without deleting anything
      closeModal();
      // Don't clear selections or refresh data on error
    }
  };
  const handleSelectAll = (e) => {
    const { checked } = e.target;
    const isCreateBank = slugs?.[0] === "create-bank";
    
    if (checked) {
      if (isCreateBank) {
        setTempSelectedQuestions(questions); // Use temp state instead of store
      } else {
        setSelectedQuestions(questions);
        dispatch(setQuestionsInStore(questions));
      }
    } else {
      if (isCreateBank) {
        setTempSelectedQuestions([]); // Use temp state instead of store
      } else {
        setSelectedQuestions([]);
        dispatch(setQuestionsInStore([]));
      }
    }
  };

  const handleQuestionSelector = (id) => {
    if (selectedQuestions?.some((q) => q.id === id)) {
      const updatedList = selectedQuestions.filter((item) => item.id !== id);
      setSelectedQuestions(updatedList);
    } else {
      const matchedQuestion = questions?.find((question) => question.id === id);
      if (matchedQuestion) {
        setSelectedQuestions([...selectedQuestions, matchedQuestion]);
      }
    }
  };

  // Handle question selection for create-bank mode using temporary state
  const handleTempQuestionSelector = (id) => {
    if (tempSelectedQuestions?.some((q) => q.id === id)) {
      const updatedList = tempSelectedQuestions.filter((item) => item.id !== id);
      setTempSelectedQuestions(updatedList);
    } else {
      const matchedQuestion = questions?.find((question) => question.id === id);
      if (matchedQuestion) {
        setTempSelectedQuestions([...tempSelectedQuestions, matchedQuestion]);
      }
    }
  };

  // // Export handler function
  // const handleExport = async (format) => {
  //   if (!apiSession) {
  //     console.error('❌ No valid session available for export');
  //     setNotificationMsg('Authentication required for export');
  //     setNotificationShow(true);
  //     return;
  //   }

  //   try {
  //     console.log(`🔄 Exporting questions in ${format} format`);
  //     dispatch(showLoader());
      
  //     // Determine if we're in a question bank context
  //     const isQuestionBank = slugs?.length > 0 && !pattern.test(slugs?.[0]) && slugs?.[0] !== "create-bank";
  //     const questionBankId = isQuestionBank ? slugs?.[0]?.replace(/\D/g, "") : "";
      
  //     // Use the new export API for question banks
    
  //       // Use the original export API for general question lists
  //       const exportParams = {
  //         format: format.toLowerCase(),
  //         question_bank_id: questionBankId || "",
  //         selected_questions: selectedQuestionsFromStore?.length > 0 ? selectedQuestionsFromStore.map(q => q.id) : undefined,
  //         lang: selectedLanguage || undefined,
  //         search: searchString || undefined
  //       };

  //       const response = await exportClientTemplateApi(apiSession, exportParams);
        
  //       console.log('✅ General export successful, response received:', response);
  //       console.log('Response type:', typeof response);
  //       console.log('Is Blob:', response instanceof Blob);
  //       console.log('Response constructor:', response?.constructor?.name);
        
  //       // Direct file download from blob
  //       const mimeType = format === 'PDF' ? 'application/pdf' : 
  //                       format === 'CSV' ? 'text/csv' : 
  //                       'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        
  //       // Handle different response types properly
  //       let blob;
  //       if (response instanceof Blob) {
  //         // If it's already a blob, use it directly
  //         blob = response;
  //         console.log('Using existing blob');
  //       } else if (response instanceof ArrayBuffer) {
  //         // If it's an ArrayBuffer, create blob from it
  //         blob = new Blob([response], { type: mimeType });
  //         console.log('Created blob from ArrayBuffer');
  //       } else if (typeof response === 'string') {
  //         // If it's a string (base64 or JSON), we need to handle it differently
  //         console.log('Response is string, checking if base64...');
  //         try {
  //           // Try to decode as base64
  //           const binaryString = atob(response);
  //           const bytes = new Uint8Array(binaryString.length);
  //           for (let i = 0; i < binaryString.length; i++) {
  //             bytes[i] = binaryString.charCodeAt(i);
  //           }
  //           blob = new Blob([bytes], { type: mimeType });
  //           console.log('Created blob from base64 string');
  //         } catch (e) {
  //           // If not base64, treat as regular text
  //           blob = new Blob([response], { type: mimeType });
  //           console.log('Created blob from text string');
  //         }
  //       } else {
  //         // For any other type, try to create blob from it
  //         console.log('Creating blob from unknown response type');
  //         blob = new Blob([response], { type: mimeType });
  //       }
        
  //       console.log('Final blob size:', blob.size);
  //       console.log('Final blob type:', blob.type);
        
  //       const url = window.URL.createObjectURL(blob);
        
  //       // Create download link and trigger download
  //       const link = document.createElement('a');
  //       link.href = url;
  //       link.download = `questions_export_newtemp.${format.toLowerCase()}`;
  //       document.body.appendChild(link);
  //       link.click();
        
  //       // Cleanup
  //       window.URL.revokeObjectURL(url);
  //       document.body.removeChild(link);
        
  //       setNotificationMsg(`Export completed successfully in ${format} format`);
      
      
  //     setNotificationShow(true);
      
  //   } catch (error) {
  //     console.error('❌ Export failed:', error);
  //     setNotificationMsg(`Export failed: ${error.message || 'Unknown error'}`);
  //     setNotificationShow(true);
  //   } finally {
  //     dispatch(hideLoader());
  //   }
  // };
const handleBankExport = async (format) => {
  if (!apiSession) {
    console.error('❌ No valid session available for export');
    setNotificationMsg('Authentication required for export');
    setNotificationShow(true);
    return;
  }
  try {
    console.log(`🔄 Exporting questions in ${format} format`);
    dispatch(showLoader());
    
    // Determine if we're in a question bank context
    const isQuestionBank = slugs?.length > 0 && !pattern.test(slugs?.[0]) && slugs?.[0] !== "create-bank";
    const questionBankId = isQuestionBank ? slugs?.[0]?.replace(/\D/g, "") : "";
    
    // Determine which selected questions to use based on the mode
    const isCreateBank = slugs?.[0] === "create-bank";
    const currentSelectedQuestions = isCreateBank ? selectedQuestionsForBank : selectedQuestionsFromStore;
    
    console.log('🔍 Export context:', {
      isQuestionBank,
      isCreateBank,
      questionBankId,
      selectedCount: currentSelectedQuestions?.length || 0,
      selectedIds: currentSelectedQuestions?.map(q => q.group_id || q.id) || []
    });
    
    // Handle tags properly - they might be a string, array, or other type
    let tags = [];
    if (questionBank?.tags) {
      if (typeof questionBank.tags === 'string') {
        tags = questionBank.tags?.split(",").filter(Boolean);
      } else if (Array.isArray(questionBank.tags)) {
        tags = questionBank.tags?.filter(Boolean);
      } else {
        // If tags is neither string nor array, convert to string first
        tags = String(questionBank.tags).split(",").filter(Boolean);
      }
    }
    
    // Use the new export API for question banks
    if (isQuestionBank && questionBankId) {
      console.log(`🔄 Exporting questions from bank ID: ${questionBankId}`);
      // selectedLanguage == 'es'?selectedLanguage =  "es-419":selectedLanguage = selectedLanguage;
      const exportParams = {
        question_bank_id: questionBankId || "",
        question_groupids: selectedQuestionsFromStore?.length > 0 ? selectedQuestionsFromStore.map(q => q.group_id) : undefined,
        language: selectedLanguage === 'es' ? 'es' : selectedLanguage || undefined,
        search: searchString || undefined
      };
console.log(exportParams , 'exportParams bank ')
      const response = await retryWithBackoff(() => exportQuestionsClientTemplateApi(apiSession, exportParams));
      
      // console.log('✅ Bank export successful, response received:', response);
      // console.log('Response type:', typeof response);
      // console.log('Is Blob:', response instanceof Blob);
      // console.log('Response constructor:', response?.constructor?.name);
      
      // Since API now returns blob directly, use it as is
      const mimeType = format === 'PDF' ? 'application/pdf' : 
                      format === 'CSV' ? 'text/csv' : 
                      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      
      // The response should now be a blob directly from the API
      let blob = response;
      if (!(response instanceof Blob)) {
        // Fallback: create blob from response if it's not already a blob
        blob = new Blob([response], { type: mimeType });
        console.log('Created blob from response');
      } else {
        console.log('Using existing blob from API');
      }
      
      console.log('Final blob size:', blob.size);
      console.log('Final blob type:', blob.type);
      
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        throw new Error('Browser APIs are not available. This function must be called from the client side.');
      }
      
      const url = window.URL.createObjectURL(blob);
      
      // Create download link and trigger download
      const link = document.createElement('a');
      link.href = url;
      link.download = `questions_bank_${questionBank?.custom_id || questionBankId}_export.${format.toLowerCase()}`;
      document.body.appendChild(link);
      link.click();
      
      // Cleanup
      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);
      
      setNotificationMsg(`Export completed successfully for question bank in ${format} format`);
      
    } else {

      // Use the original export API for general question lists
      const exportParams = {
        question_groupids: selectedQuestionsFromStore?.length > 0 ? selectedQuestionsFromStore.map(q => q.group_id) : undefined,
        tags: tags.length > 0 ? tags.join(",") : "",
        language: selectedLanguage === 'es' ? 'es' : selectedLanguage || undefined,
        search: searchString || undefined

      };
      console.log(exportParams , 'exportParams list  ')

      const response = await retryWithBackoff(() => exportQuestionsClientTemplateApi(apiSession, exportParams));
      
      console.log('✅ General export successful, response received:', response);
      console.log('Response type:', typeof response);
      console.log('Is Blob:', response instanceof Blob);
      console.log('Response constructor:', response?.constructor?.name);
      
      // Since API now returns blob directly, use it as is
      const mimeType = format === 'PDF' ? 'application/pdf' : 
                      format === 'CSV' ? 'text/csv' : 
                      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      
      // The response should now be a blob directly from the API
      let blob = response;
      if (!(response instanceof Blob)) {
        // Fallback: create blob from response if it's not already a blob
        blob = new Blob([response], { type: mimeType });
        console.log('Created blob from response');
      } else {
        console.log('Using existing blob from API');
      }
      
      console.log('Final blob size:', blob.size);
      console.log('Final blob type:', blob.type);
      
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        throw new Error('Browser APIs are not available. This function must be called from the client side.');
      }
      
      const url = window.URL.createObjectURL(blob);
      
      // Create download link and trigger download
      const link = document.createElement('a');
      link.href = url;
      link.download = `questions_export.${format.toLowerCase()}`;
      document.body.appendChild(link);
      link.click();
      
      // Cleanup
      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);
      
      setNotificationMsg(`Export completed successfully in ${format} format`);
    }
    
    setNotificationShow(true);
    
  } catch (error) {
    console.error('❌ Export failed:', error);
    setNotificationMsg(`Export failed: ${error.message || 'Unknown error'}`);
    setNotificationShow(true);
  } finally {
    dispatch(hideLoader());
  }
};
  return (
    <div>
      {/* Debug Section - Remove in production */}
      {/* <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
        <h3 className="font-semibold mb-2">Debug Information:</h3>
        <div className="text-sm space-y-1">
          <p><strong>Auth Method:</strong> {authMethod}</p>
          <p><strong>Authenticated:</strong> {isAuthenticated ? 'Yes' : 'No'}</p>
          <p><strong>Has User Info:</strong> {userInfo ? 'Yes' : 'No'}</p>
          <p><strong>Has Session:</strong> {apiSession ? 'Yes' : 'No'}</p>
          <p><strong>API Session Available:</strong> {apiSession ? 'Yes' : 'No'}</p>
          <p><strong>Questions Count:</strong> {questions.length}</p>
        </div>
        <button 
          onClick={() => {
            console.log("🔄 Manual trigger - calling getQuestionData()");
            getQuestionData();
          }}
          className="mt-2 px-3 py-1 bg-blue-500 text-white text-sm rounded hover:bg-blue-600"
        >
          Manual Load Questions
        </button>
      </div> */}
      
      <div className="flex flex-col lg:flex-row lg:justify-between gap-4 mb-4">
        <div className="flex-1 min-w-0 flex items-start gap-2 pr-4">
          {questionBank?.id && (
            <span
              style={{
                background: "#C0E0F6",
                color: "var(--qb-blue)",
              }}
              className="px-4 py-1 rounded-full text-center flex-shrink-0"
            >
              {questionBank?.custom_id}
            </span>
          )}
          <span className="break-words" style={{ wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{questionBank?.name}</span>
        </div>
        <div className="flex flex-wrap gap-2 overflow-x-auto min-w-0 flex-shrink-0" style={{ maxWidth: '100%' }}>
          {pattern.test(slugs?.[0]) ? (
            <>
              <Button
                onClicked={() => {
                  openModal(
                    <div className="">
                      <div className="flex justify-center flex-col mb-5">
                        <div className="text-center text-[#3685C0] text-5xl mb-5">
                          <i className="far fa-info-circle" />
                        </div>
                        <div className="text-center">
                          Do you want to add the selected question(s) from <br /> Question List?
                        </div>
                      </div>
                      <div className="flex justify-center space-x-4">
                        <Button onClicked={closeModal} classList="button_gen_dark whitespace-nowrap text-sm lg:text-base" id="cancelBtn" text={"Cancel"} tooltip="Cancel adding questions to bank"></Button>
                        <Button
                          onClicked={async () => {
                            // const apiSession = getApiSession();
                            
                            if (!apiSession) {
                              console.error('❌ No valid session available for API calls');
                              return;
                            }
                            
                            await retryWithBackoff(() => AssignToBankApi(apiSession, {
                              question_bank_id: parseInt(slugs?.[0]?.split('-')[0]),
                              question_ids: selectedQuestionsFromStore?.map((r) => r.id),
                            }));
                            closeModal();
                            router.push(`/dashboard/questions/list/${slugs?.[0]?.split('-')[0]}/${slugs?.[0]?.split('-add')[1]}/?msg=Questions added successfully`);
                          }}
                          classList="button_gen whitespace-nowrap text-xs sm:text-sm lg:text-base flex-shrink-0"
                          id="createBtn"
                          icon={<i className="fas fa-check"></i>}
                          text={"Confirm"}
                          tooltip="Confirm adding selected questions to bank"
                        ></Button>
                      </div>
                    </div>
                  );
                }}
                classList= {`button_gen whitespace-nowrap text-xs sm:text-sm lg:text-base flex-shrink-0 ${selectedQuestions?.length === 0 ? 'button_gen_dark pointer-events-none' : ''}`}
                id="openModalBtn"
                disabled={selectedQuestions?.length === 0}
                icon={<i className="far fa-plus"></i>}
                text={"Add to Bank"}
                tooltip={selectedQuestions?.length === 0 ? "Select questions first to add to bank" : `Add selected question(s) to bank`}
              ></Button>
              <Button
                onClicked={() => {
                  router.back();
                }}
                classList="button_gen_dark whitespace-nowrap text-xs sm:text-sm lg:text-base flex-shrink-0"
                id="openModalBtn"
                text={"Cancel"}
                tooltip="Go back to previous page"
              ></Button>
            </>
          ) : (
            <>
              {!isNaN(slugs?.[0]) && (
                <Button
                  onClicked={() => {
                    router.push("/dashboard/question-bank/" + slugs?.[1]);
                  }}
                  classList="button_gen whitespace-nowrap text-xs sm:text-sm lg:text-base flex-shrink-0"
                  id="openModalBtn"
                  icon={<i className="far fa-edit"></i>}
                  text={"Edit"}
                  tooltip="Edit question bank settings"
                ></Button>
              )}
              <Button
                onClicked={async () => {
                  sessionStorage.removeItem('questionFormState');
                  console.log(slugs , 'slugs add clicked')
                  if (slugs?.[0] === "create-bank") {
                    // Commit temporary selections to store
                    await dispatch(setQuestionsInStoreForbank({ modify: true, banks: tempSelectedQuestions }));
                    router.replace(`/dashboard/question-bank/${searchParams.has("edit") ? searchParams.get("edit") : "create"}?_data=${searchParams.get("_data")}`);
                    return;
                  }

                 
                  let newpath =`/dashboard/questions/create/`;
                  if(slugs?.length > 0){
                    newpath += `${slugs?.[0]}`;
                  }
                  if(slugs?.length > 1){
                    newpath += `/${slugs?.[1]}`;
                    newpath += `?bankDetails=${slugs?.[0]}/${slugs?.[1]}`;
                  }
                  // console.log(newpath , 'newpath add clicked')
                  // = `/dashboard/questions/create/${slugs?.length > 0 ? slugs?.[0] : ""}/${slugs?.length > 1 ? slugs?.[1] : ""}`;
                  // console.log(newpath , 'newpath add clicked')
                  // if(searchParams.get("bankDetails")){
                  // }
                  router.push(newpath);
                }}
                classList="button_gen whitespace-nowrap text-xs sm:text-sm lg:text-base flex-shrink-0"
                id="openModalBtn"
                icon={<i className="far fa-plus"></i>}
                text={"Add"}
                tooltip={slugs?.[0] === "create-bank" ? "Continue creating question bank with selected questions" : "Create a new question"}
              ></Button>
              {slugs?.[0] == "create-bank" && <VerticleLine />}

              {slugs?.[0] !== "create-bank" ? (
                <>
                  <Button
                    onClicked={() => {



                      if (slugs?.[0]) {
                        console.log("added from list ", questions);
                       

                        dispatch(setQuestionsInStoreForbank(questions));
                        dispatch(setQuestionsInStore(questions));

                        router.push(`/dashboard/questions/list/${slugs?.[0]}-add${slugs?.[1]}`);
                      } else {
                        router.push(`/dashboard/question-bank/list/addtobank`);
                      }
                    }}
                    classList={`${slugs?.[0] ? "button_gen" : selectedQuestions?.length > 0 ? "button_gen" : "button_gen_dark pointer-events-none"} whitespace-nowrap text-xs sm:text-sm lg:text-base flex-shrink-0`}
                    id="openModalBtn"
                    icon={<i className="far fa-plus"></i>}
                    text={slugs?.[0] ? "Add From List" : "Add to Bank"}
                    tooltip={slugs?.[0] ? "Add questions from questions list to bank" : selectedQuestions?.length > 0 ? `Add selected question(s) to bank` : "Select questions first to add to bank"}
                  ></Button>
                  
                
                  <Button
                    onClicked={() => {
                      if(slugs?.[0]){
                        router.push("/dashboard/question-import?bankId=" + slugs?.[0]+"-"+slugs?.[1]);
                      } else {
                        router.push("/dashboard/question-import");
                      }
                    }}
                    classList="button_gen whitespace-nowrap text-xs sm:text-sm lg:text-base flex-shrink-0"
                    id="openModalBtn"
                    icon={<i className="fas fa-file-download"></i>}
                    text={"Import"}
                    tooltip="Import questions"
                  ></Button>
                  {/* <Button
                    onClicked={() => {
                      if(slugs?.[0] === "create-bank"){
                        setNotificationMsg("Export is not available for create bank");
                        setNotificationShow(true);
                      } else {
                        handleExport(value);
                      }
                    }}
                    classList="button_gen"
                    id="openModalBtn"
                    icon={<i className="fas fa-file-export"></i>}
                    text={
                      <>
                        Export <i className="fas fa-chevron-down ml-2" />{" "}
                      </>
                    }
                  ></Button> */}
                  <Button
                    icon={<i className="fas fa-file-export"></i>}
                  
                    classList="button_gen"
                   text={"Export"}
                   tooltip="Export questions"
                   onClicked={() => {
                     
                        handleBankExport("xlsx");

                      
                    }}
                  ></Button>
                  <VerticleLine />
                  <Button
                    onClicked={() => {
                      openModal(
                        <div className="flex flex-col items-center justify-center">
                          <div className="flex justify-center items-center p-4">
                            <i className="far fa-times-circle text-red-500 text-5xl"></i>
                          </div>
                          <div className="text-center p-4">
                            <h2 className="text-2xl font-semibold mb-2">Are you sure?</h2>
                            <p className="text-gray-500 text-sm font-semibold">
                              Do you really want to delete the selected question(s)?
                              <br />
                              This action cannot be undone.
                            </p>
                          </div>

                          {slugs?.[1] && <div className="flex justify-center items-center space-x-4 mt-2">
                            <span className="text-gray-500 text-sm ">
                              <span className="font-semibold">Note:</span> The questions are only removed from this<br></br> question bank and not from the question list.
                            </span>
                          </div>}

                          <div className="flex justify-center items-center space-x-4 mt-2">
                            <Button
                              onClicked={closeModal}
                              classList="button_gen_dark flex items-center justify-center whitespace-nowrap text-xs sm:text-sm lg:text-base flex-shrink-0"
                              id="cancelBtn"
                              text={"Cancel"}
                              tooltip="Cancel deletion"
                            ></Button>
                            <Button
                              onClicked={deleteSelectedQuestions}
                              classList="flex items-center justify-center bg-red-500 gap-x-2 whitespace-nowrap text-xs sm:text-sm lg:text-base flex-shrink-0"
                              id="createBtn"
                              icon={<i className="fas fa-trash"></i>}
                              text={"Delete"}
                              tooltip="Confirm deletion of selected questions"
                            ></Button>
                          </div>
                        </div>
                      );
                    }}
                    classList={`button_gen_dark ${selectedQuestionsFromStore?.length > 0 ? "!bg-[#d7000f]" : "pointer-events-none"} whitespace-nowrap text-xs sm:text-sm lg:text-base flex-shrink-0`}
                    id="openModalBtn"
                    icon={<i className="fas fa-trash"></i>}
                    text={"Delete"}
                    tooltip={selectedQuestionsFromStore?.length > 0 ? `Delete ${selectedQuestionsFromStore?.length} selected question${selectedQuestionsFromStore?.length !== 1 ? 's' : ''}` : "Select questions to delete"}
                  ></Button>
                </>
              ) : (
                <Button
                  onClicked={() => {
                    if (slugs?.[0] === "create-bank") {
                      // Reset temp selections and go back without updating store
                      setTempSelectedQuestions([]);
                      router.replace(`/dashboard/question-bank/${searchParams.has("edit") ? searchParams.get("edit") : "create"}?_data=${searchParams.get("_data")}`);
                    } else {
                      router.back();
                    }
                  }}
                  classList="button_gen_dark whitespace-nowrap text-xs sm:text-sm lg:text-base flex-shrink-0"
                  id="cancelBtn"
                  text={"Cancel"}
                  tooltip={slugs?.[0] === "create-bank" ? "Cancel question bank creation" : "Go back to previous page"}
                ></Button>
              )}
            </>
          )}
        </div>
      </div>
      {questionBank?.id && (
        <div className="flex items-start gap-4 mb-4">
          <div className="flex-1">
            <HeaderListOfUsedgrp 
              direction="flex-col" 
              label={"Link to Assessment"} 
              listobject={questionBank?.assigned_assessments}
              redirectionUrl={"/dashboard/assessment/details"}
              noIDaddded={true}
            />
          </div>
          {/* Only show audit trail button for admin users */}
          {isAdmin && (
            <div className="w-60 border border-gray-200 p-4 rounded-md bg-gray-50 flex items-center justify-center">
              <Button
                onClicked={async () => {
                  try {
                    dispatch(showLoader());
                    setAuditLoading(true);
                    setAuditTrailModalOpen(true);
                    await fetchAuditTrailData();
                  } finally {
                    setAuditLoading(false);
                    dispatch(hideLoader());
                  }
                }}
                classList="button_gen"
                id="auditTrail"
                text={"View Audit Trail"}
                tooltip="View audit trail for this question bank (Admin only)"
              />
            </div>
          )}
        </div>
      )}
      {slugs?.[1] && questionBank && (
        <div className="flex gap-4 mb-4">
          <div className="flex-1 bg-white rounded-xl py-2 pl-5">
            <strong className="text-sm">Description :</strong>
            <p className="text-xs thinfont">{questionBank?.description}</p>
          </div>
          <div className="w-60 bg-white rounded-xl p-2">
            <strong className="text-sm">Tags :</strong>
            <div className=" flex space-x-2 flex-wrap space-y-0.5">
              {questionBank?.tags?.map((tag) => (
                <div key={tag} className="bg-[#00847E] text-sm px-2 rounded-xl text-white uppercase text-[12px] py-0.5">{tag}</div>
              ))}
            </div>
          </div>
        </div>
      )}
      {console.log("notificationShow--  ", notificationShow, "notificationMsg:", notificationMsg)}
       {notificationShow && (
        <NotificationBar
          text={notificationMsg}
          bgColor={isErrorNotification ? "red" : "green"}
          onclicked={() => {
            console.log("add - close clicked");
            setNotificationShow(false);
            setIsErrorNotification(false);
            removeMsgFromUrl();
          }}
        ></NotificationBar>
      )}
      <div className="w-full ">
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4 mb-4">
          {/* Search Input - Full width on mobile, flex-1 on desktop */}
          <div className="w-full lg:flex-1 lg:max-w-md min-w-0">
            <div className="conty_header_search_ar rounded-xl border-1 border-gray-300 w-full" style={{position: 'relative'}}>
              <span className="ch_search_icon">
                <i className="far fa-search"></i>
              </span>
              <input
                onChange={(e) => {
                  const searchvalue = e.target.value;
                  setSearchString(searchvalue?.trim());
                }}
                type="text"
                placeholder="Search Question"
                className="!bg-white conty_header_search_input !rounded-xl w-full"
              />
            </div>
          </div>
          
          {/* Filters Row - Responsive layout with proper z-index */}
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 w-full lg:w-auto lg:flex-shrink-0 relative z-10">
            {/* View Toggle - Always visible */}
            <div className="flex-shrink-0">
              <ViewToggle listView={listView} setListView={setListView} />
            </div>
            
            {/* Sort and Language Controls */}
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 flex-1 lg:flex-none min-w-0">
              <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-none">
                <label className="text-sm font-semibold text-gray-700 whitespace-nowrap flex-shrink-0">Sort By</label>
                <div className="flex-1 sm:flex-none min-w-0 w-full sm:w-40 lg:w-50">
                  <CustomSelectDropdown
                    options={SortData.map((option, index) => ({
                      value: index.toString(),
                      code: index.toString(),
                      name: option.name,
                      label: option.name,
                      order_by: option.order_by,
                      order_direction: option.order_direction
                    }))}
                    value={(() => {
                      const foundIndex = SortData.findIndex(option => option.order_by === order_by && option.order_direction === selectedOrder);
                      return foundIndex >= 0 ? foundIndex.toString() : "";
                    })()}
                    onChange={(e) => {
                      const selectedIndex = parseInt(e.target.value);
                      const selectedSort = SortData[selectedIndex];
                      if (selectedSort) {
                        setOrder_by(selectedSort.order_by);
                        setSelectedOrder(selectedSort.order_direction);
                      } else {
                        setOrder_by("");
                        setSelectedOrder("");
                      }
                    }}
                    placeholder="Select sort option"
                  />
                </div>
              </div>
              
              <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-none">
                <label className="text-sm font-semibold text-gray-700 whitespace-nowrap flex-shrink-0">Language</label>
                <div className="flex-1 sm:flex-none z-20 min-w-0 w-full sm:w-40 lg:w-50">
                  <CustomSelectDropdown
                    options={[
                      { value: "", code: "", name: "All language", label: "All language" },
                      ...(languages?.map((option) => ({
                        value: option.code,
                        code: option.code,
                        name: option.name,
                        label: option.name
                      })) || [])
                    ]}
                    value={selectedLanguage || ""}
                    onChange={(e) => {
                      let language = e.target.value;
                      console.log("language ", language);
                      if(e.target.value === "es-419") {
                        // language = "es";
                      }
                      setSelectedLanguage(language);
                    }}
                    placeholder="Select language"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="flex justify-between items-center mb-4">
          {!listView && (
            <label className="flex items-center">
              <input type="checkbox" id="selectAll" className="mr-2 cursor-pointer" 
              checked={
                slugs?.[0] === "create-bank" 
                  ? tempSelectedQuestions.length === questions.length && questions.length > 0
                  : selectedQuestions.length === questions.length && questions.length > 0
              }
              onChange={handleSelectAll} />
              <span className="text-gray-800 font-medium">Select All</span>
            </label>
          )}
        </div>
      </div>
      {/* {notificationShow && <NotificationBar massage={notificationMsg?notificationMsg:" <strong>2 Question</strong> added to the <strong> question bank </strong>"}></NotificationBar>} */}
      <div
        className="question_dashboard"
        style={{
          overflowY: "auto",
          height:
            slugs?.[1]
              ? "calc(100vh - 420px)"
              : "calc(100vh - 250px)",
          paddingRight: "10px"
        }}
      >
        {loading ? (
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
              <p className="mt-4 text-gray-600">Loading questions...</p>
            </div>
          </div>
        ) : questions.length === 0 ? (
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <p className="text-gray-600 text-lg">No Data Found</p>
            </div>
          </div>
        ) : listView ? (
          <TableWithFilters
            selectedRowIds={slugs?.[0] === "create-bank" ? tempSelectedQuestions.map(q => q.id) : selectedQuestions.map(q => q.id)}
            onCheckboxChenge={(selectedRows) => {
              console.log('DEBUG: onCheckboxChenge called with:', selectedRows);
              if (slugs?.[0] === "create-bank") {
                setTempSelectedQuestions(selectedRows); // Use temp state instead of store
              } else {
                setSelectedQuestions(selectedRows);
                dispatch(setQuestionsInStore(selectedRows));
              }
            }}
            data={questions}
            customPagination={true}
            footerContent={
              pagination && (
                <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <span>
                      Showing {((pagination.current_page - 1) * pagination.per_page) + 1} to {Math.min(pagination.current_page * pagination.per_page, pagination.total_questions)} of {pagination.total_questions} questions
                    </span>
                    <select
                      value={perPage}
                      onChange={(e) => {
                        setPerPage(parseInt(e.target.value));
                        setCurrentPage(1); // Reset to first page when changing page size
                      }}
                      className="border border-gray-300 rounded px-2 py-1 text-sm cursor-pointer"
                    >
                      {TABLE_PAGE_SIZE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                    <span>per page</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      disabled={currentPage === 1 || pagination.total_pages === 1}
                      className="cursor-pointer px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                    >
                      Previous
                    </button>
                    {pagination.total_pages === 1 ? (
                      <button
                        disabled
                        className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        1
                      </button>
                    ) : (
                      Array.from({ length: Math.min(10, pagination.total_pages) }, (_, i) => {
                        let pageNum;
                        if (pagination.total_pages <= 10) {
                          pageNum = i + 1;
                        } else if (currentPage <= 3) {
                          pageNum = i + 1;
                        } else if (currentPage >= pagination.total_pages - 2) {
                          pageNum = pagination.total_pages - 9 + i;
                        } else {
                          pageNum = currentPage - 2 + i;
                        }
                        
                        return (
                          <button
                            key={pageNum}
                            onClick={() => setCurrentPage(pageNum)}
                            className={`px-3 py-1 border rounded text-sm ${
                              currentPage === pageNum
                                ? 'bg-[#3884BC] text-white border-[#3884BC]'
                                : 'border-gray-300 hover:bg-gray-50'
                            } cursor-pointer`}
                          >
                            {pageNum}
                          </button>
                        );
                      })
                    )}
                    
                    <button
                      onClick={() => setCurrentPage(prev => Math.min(pagination.total_pages, prev + 1))}
                      disabled={currentPage === pagination.total_pages || pagination.total_pages === 1}
                      className="cursor-pointer px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )
            }
            columns={[
              {
                label: "Question ID",
                value: "custom_id",
                width: "10",
              },
              {
                label: "Question",
                width: "50",
                renderCell: (row, index) => {
                  const canEdit = canEditQuestion(row);
                  return (
                    <div
                      className={`truncate whitespace-nowrap overflow-hidden ${
                        canEdit ? 'cursor-pointer  hover:text-blue-800' : 'cursor-not-allowed text-gray-500'
                      }`}
                      title={canEdit ? stripTags(row.title) : `${stripTags(row.title)} (You don't have permission to edit this question)`}
                      data-title={stripTags(row.title)}
                      onClick={() => {
                        if (!canEdit) {
                          // Show notification that user can't edit
                          setNotificationMsg("You don't have permission to edit this question. Only the creator or super admin can edit.");
                          setIsErrorNotification(true);
                          setNotificationShow(true);
                          return;
                        }
                        // router.push(`/dashboard/questions/${row.slug}`);
                        // If bank id and bank slug are available, add param bankDetails; else work as it originally does
                        if(slugs?.[1] && questionBank){
                          const bankDetails = `?bankDetails=${encodeURIComponent(questionBank?.id + "/" + questionBank?.slug)}`;
                          router.push(`/dashboard/questions/${row.slug}${bankDetails}`);
                        }
                        else{
                          router.push(`/dashboard/questions/${row.slug}`);
                        
                        }
                      }}
                    >
                      {stripTags(row.title)}
                    </div>
                  );
                },
              },
              {
                label: "Type",
                renderCell: (row, index) => {
                  const typetext = getQuestionText(row?.type, row);
                  return <div>{typetext}</div>;
                },
                width: "15",
              },
              {
                label: "Language",
                width: "25",

                renderCell: (row, index) => {
                  const newString = row.available_languages.join(", ").toUpperCase();
                  return <div className="flex space-x-2 text-[#00847E] uppercase">{newString}</div>;
                },
              },
            ]}
          />
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4" style={{ position: 'relative', zIndex: 0 }}>
            {questions?.map((question, i) => {
              // Use tempSelectedQuestions for checked state in create-bank mode
              const isCreateBank = slugs?.[0] === "create-bank";
              const selectedList = isCreateBank ? tempSelectedQuestions : selectedQuestions;
              const canEdit = canEditQuestion(question);
              
              return (
                <QDetailsCard
                  isSelected={selectedList?.some((q) => q.id === question.id)}
                  handleQuestionSelector={(id) => {
                    if (isCreateBank) {
                      handleTempQuestionSelector(id); // Use temp handler for create-bank mode
                    } else {
                      handleQuestionSelector(id);
                    }
                  }}
                  key={`card_${i}`}
                  id={question.id}
                  data={question}
                  subHeaderdata={subHeaderdata}
                  canEdit={canEdit}
                  onEdit={() => {
                    if (!canEdit) {
                      setNotificationMsg("You don't have permission to edit this question. Only the creator or super admin can edit.");
                      setIsErrorNotification(true);
                      setNotificationShow(true);
                      return;
                    }
                    // Navigate to question detail page with bankDetails if available
                    if(slugs?.[1] && questionBank){
                      const bankDetails = `?bankDetails=${encodeURIComponent(questionBank?.id + "/" + questionBank?.slug)}`;
                      router.push(`/dashboard/questions/${question.slug}${bankDetails}`);
                    } else {
                      router.push(`/dashboard/questions/${question.slug}`);
                    }
                  }}
                  onCheckboxChenge={() => {
                    if (isCreateBank) {
                      // No action needed for temp state - it's handled by handleTempQuestionSelector
                    } else {
                      dispatch(setQuestionsInStore(selectedQuestions));
                    }
                  }}
                ></QDetailsCard>
              );
            })}
          </div>
        )}
        
        {/* Pagination Controls - Show below grid view */}
        {pagination && !listView && (
          <div className="flex flex-col sm:flex-row justify-between items-center mt-6 pt-4 border-t border-gray-200 gap-4">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <span>
                Showing {((pagination.current_page - 1) * pagination.per_page) + 1} to {Math.min(pagination.current_page * pagination.per_page, pagination.total_questions)} of {pagination.total_questions} questions
              </span>
              <select
                value={perPage}
                onChange={(e) => {
                  setPerPage(parseInt(e.target.value));
                  setCurrentPage(1); // Reset to first page when changing page size
                }}
                className="border border-gray-300 rounded px-2 py-1 text-sm cursor-pointer"
              >
                {TABLE_PAGE_SIZE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
              <span>per page</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1 || pagination.total_pages === 1}
                className="cursor-pointer px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Previous
              </button>
              {pagination.total_pages === 1 ? (
                <button
                  disabled
                  className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  1
                </button>
              ) : (
                Array.from({ length: Math.min(10, pagination.total_pages) }, (_, i) => {
                  let pageNum;
                  if (pagination.total_pages <= 10) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= pagination.total_pages - 2) {
                    pageNum = pagination.total_pages - 9 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }
                  
                  return (
                    <button
                      key={pageNum}
                      onClick={() => setCurrentPage(pageNum)}
                      className={`px-3 py-1 border rounded text-sm ${
                        currentPage === pageNum
                          ? 'bg-[#3884BC] text-white border-[#3884BC]'
                          : 'border-gray-300 hover:bg-gray-50'
                      } cursor-pointer`}
                    >
                      {pageNum}
                    </button>
                  );
                })
              )}
              
              <button
                onClick={() => setCurrentPage(prev => Math.min(pagination.total_pages, prev + 1))}
                disabled={currentPage === pagination.total_pages || pagination.total_pages === 1}
                className="cursor-pointer px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
      
      {/* Audit Trail Modal */}
      <AuditTrailModal
      
        isOpen={auditTrailModalOpen}
        onClose={() => setAuditTrailModalOpen(false)}
        auditEvents={[auditTrailData]}
        maintext={"bank"}
        // subtext={"question"}
        loading={auditLoading}
      />
    </div>
  );
}

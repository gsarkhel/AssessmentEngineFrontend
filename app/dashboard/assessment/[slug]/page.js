"use client";
import Button from "@/components/Button";
import InputBox from "@/components/InputBox";
import {
  getMediaFileSteem,
  uploadGlobalMedia,
  deleteGlobalMedia,
} from "@/modules/global/api";  
import ToggleButton from "@/components/ToggleButton";
import { createAssessment, getAssessmentBySlug, updateAssessmentApi, publishAssessment, getAssessmentAuditTrail, exportAssessment, removeQuestionBankFromAssessment } from "@/modules/assessment/api";
import { hideLoader, setBackNavigation, showLoader } from "@/store/slices/global";
import { setQuestionBanksInStore, setAssessmentFormInStore, resetAssessmentForm } from "@/store/slices/questionBank";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { useRouter } from "next/navigation";
import React, { useEffect, useState, useRef, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useModal } from "@/lib/ModalProvider";
import NotificationBar from "@/components/NotificationBar";
import DropDownButton from "@/components/DropDownButton";
import AssessmentPreviewModal from "@/components/AssessmentPreviewModal";
import AssessmentAuditTrailModal from "@/components/AssessmentAuditTrailModal";
import dynamic from "next/dynamic";
const CkEditorWrapper = dynamic(() => import("@/components/CkEditorWrapper"), {
  ssr: false,
  loading: () => <div className="my-4 p-4 border border-gray-300 rounded">Loading editor...</div>
});
import { useSessionVisibilityHandler } from "@/hooks/useSessionVisibilityHandler";
import SessionWarningBanner from "@/components/SessionWarningBanner";
import { getMyProfileApi } from "@/modules/user/api";
import { getAllQuestionsApi } from "@/modules/question/api";

export default function page({ params }) {
  const { data: session, status } = useSession();
  
  // Use unified authentication method to support both NextAuth and Workday SSO
  const {
    authMethod,
    isAuthenticated,
    isLoading: authLoading,
    error: authError,
    userInfo,
    isNextAuth,
    isWorkday
  } = useAuthMethod();
  
  // Use the reusable session visibility handler
  const {
    sessionWarning,
    sessionStatus,
    isSessionValid,
    isSessionExpiring,
    isSessionExpired,
    validateSessionForOperation,
    clearWarning
  } = useSessionVisibilityHandler({
    refreshThreshold: 30, // Refresh when < 30 minutes left - longer sessions for form completion
    warningThreshold: 60, // Warn when < 60 minutes left - give users plenty of time
    showWarnings: true, // Show UI warnings for better user experience
    enableLogging: true
  });

  // Get the appropriate session object for API calls
  const getApiSession = () => {
    if (isNextAuth && session) {
      // Use NextAuth session
      return session;
    } else if (isWorkday && userInfo) {
      // Use Workday SSO session (which now contains SSO token)
      return userInfo;
    }
    return null;
  };
  const { slug } = React.use(params);
  const [mediaName, setMediaName] = useState("");
  const [mediaFile, setMediaFile] = useState(null); // Store the actual File object
  const [isMediaUploading, setIsMediaUploading] = useState(false);
  const [fileInputError, setFileInputError] = useState("");
  const fileDialogOpenedRef = React.useRef(false);
  const restoreFileTimeoutRef = React.useRef(null);
  const persistentRestoreIntervalRef = React.useRef(null);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const dispatch = useDispatch();
  const { selectedQuestionBanks, assessmentForm } = useSelector((state) => state?.questionBank);
  const [assessmentData, setAssessmentData] = useState({
    ...assessmentForm,
    is_graded: assessmentForm?.is_graded ?? true, // default graded true when creating
    view_answer: assessmentForm?.view_answer ?? true, // allow learners to view answers by default
  });
  const [validationErrors, setValidationErrors] = useState({});
  const [isSubmit, setIsSubmit] = useState(false);
  const [isGraded, setIsGraded] = useState(true);
  const [deletedBankIds, setDeletedBankIds] = useState([]);
  const [deletedBanksForApi, setDeletedBanksForApi] = useState([]); // Store deleted banks info for API calls on save
  const [notificationMsg, setNotificationMsg] = useState("");
  const [notificationShow, setNotificationShow] = useState(false);
  const [auditTrailData, setAuditTrailData] = useState([]);
  const [auditTrailLoading, setAuditTrailLoading] = useState(false);
  const [bankValidationErrors, setBankValidationErrors] = useState([]);
  const { openModal, closeModal } = useModal();
  const hasFetchedFromApi = useRef({});
  const previousBankIds = useRef(new Set());
  const originalIsGradedFromApi = useRef(null); // Store original is_graded from API for edit mode
  const originalBanksFromApi = useRef([]); // Store original banks from API for edit mode
  const [bankAddedNotification, setBankAddedNotification] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [questionCountError, setQuestionCountError] = useState("");
  const [bankQuestionCountErrors, setBankQuestionCountErrors] = useState({}); // Track errors per bank: { bankId: { type: 'missing' | 'exceeds', available: number } }
  const [noBanksError, setNoBanksError] = useState(""); // Error when trying to remove all banks in edit mode
  const [duplicateQuestionsInfo, setDuplicateQuestionsInfo] = useState(null); // Track duplicate questions info
  const MAX_DESCRIPTION_LENGTH = 1000;
  const [isDescriptionOverLimit, setIsDescriptionOverLimit] = useState(false);

  const isHtmlEffectivelyEmpty = (html) => {
    if (html === null || html === undefined) return true;
    const str = String(html);
    // Strip tags and normalize common "empty" artifacts produced by rich text editors
    const plain = str
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return plain.length === 0;
  };
  // Helper: determine if assessment should show graded fields
  const shouldShowGradedFields = () => {
    // Show graded fields only if the current toggle is on
    // Use isGraded state which is the source of truth for the toggle
    return isGraded;
  };

  // Helper: compute which fields are required based on grading
  const getRequiredFields = () => {
    // Description is optional (API accepts nullable string)
    const base = ["title", "total_questions"];
    if (shouldShowGradedFields()) {
      base.push("pass_score_percentage", "attempt_limit", "time_limit_minutes");
    }
    return base;
  };

  // Helper: prepare data for Redux store - exclude is_graded in edit mode
  const prepareDataForRedux = (data) => {
    // In edit mode (slug !== "create"), exclude is_graded from Redux to preserve original API value
    if (slug !== "create" && !isDuplicate) {
      const { is_graded, ...dataWithoutIsGraded } = data;
      return dataWithoutIsGraded;
    }
    return data;
  };

  // Helper: check if question banks have changed in edit mode
  const haveBanksChanged = () => {
    if (slug === "create" || isDuplicate) {
      return false; // No original banks in create mode
    }
    
    const currentBankIds = new Set(
      selectedQuestionBanks.map(bank => bank.question_bank_id || bank.id)
    );
    
    const originalBankIds = new Set(
      originalBanksFromApi.current.map(bank => bank.question_bank_id || bank.id)
    );
    
    // Check if the sets are different
    if (currentBankIds.size !== originalBankIds.size) {
      return true;
    }
    
    // Check if all banks in current exist in original
    for (const id of currentBankIds) {
      if (!originalBankIds.has(id)) {
        return true;
      }
    }
    
    return false;
  };

  useEffect(() => {
    if(bankAddedNotification == true){
      // setbankAddedNotification(false);
     
    }
  }, [bankAddedNotification]);
  
  // Fetch current user profile to check admin role
  useEffect(() => {
    const fetchCurrentUserProfile = async () => {
      const apiSession = getApiSession();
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
          // Check if user is admin (super_admin or admin role)
          const userRole = userData.role || userData.roles?.name;
          const isAdminUser = userRole === 'super_admin' || userRole === 'Super Admin' || userRole === 'admin';
          
          console.log("🔍 User role:", userRole, "Is admin:", isAdminUser);
          setIsAdmin(isAdminUser);
        }
      } catch (error) {
        console.error("❌ Failed to fetch user profile:", error);
        // Default to non-admin if profile fetch fails
        setIsAdmin(false);
      }
    };

    fetchCurrentUserProfile();
  }, [session, userInfo, isNextAuth, isWorkday]);
  
  function hasMissingRequiredFields(data) {
    const requiredFields = getRequiredFields();
    return requiredFields.some(
      (field) => {
        // Special handling for numeric fields
        if (field === "total_questions" || field === "pass_score_percentage" || 
            field === "attempt_limit" || field === "time_limit_minutes") {
          return !data[field] && data[field] !== 0;
        }
        // For text fields, check if empty string or whitespace
        return !data[field] || (typeof data[field] === 'string' && data[field].trim() === "");
      }
    );
  }


  const router = useRouter();

  // Removed navigation restrictions to allow adding banks in both create and edit modes

  useEffect(() => {
    // Set navigation path to assessment list - removed restrictions to allow navigation
    dispatch(setBackNavigation({ 
      isBackEnable: true, 
      label: "Assessment",
      navigationPath: "/dashboard/assessment/list"
    }));
    if (slug === "create") {
      setIsEdit(false);
      // Restore form from Redux on mount for create mode
      if (assessmentForm && Object.keys(assessmentForm).length > 0) {
        setAssessmentData({
          ...assessmentForm,
          is_graded: assessmentForm?.is_graded ?? true,
          view_answer: assessmentForm?.view_answer ?? true,
        });
        setIsGraded(assessmentForm?.is_graded ?? true);
        // Restore media name from intro_media_url if it exists
        if (assessmentForm?.intro_media_url) {
          const mediaUrl = assessmentForm.intro_media_url;
          // Extract filename from URL (could be just filename or full path)
          const fileName = mediaUrl.split("/").pop() || mediaUrl;
          setMediaName(fileName);
        }
      }
      // Initialize previous bank IDs for create mode
      if (selectedQuestionBanks && selectedQuestionBanks.length > 0) {
        previousBankIds.current = new Set(
          selectedQuestionBanks.map(bank => bank.question_bank_id || bank.id)
        );
      }
    }
    else {
      const apiSession = getApiSession();
      if (apiSession) {
        setIsEdit(true);
        // Restore original is_graded from sessionStorage if ref is empty (e.g., after navigation)
        if (!originalIsGradedFromApi.current) {
          try {
            const stored = sessionStorage.getItem(`assessment_${slug}_original_is_graded`);
            if (stored !== null) {
              originalIsGradedFromApi.current = JSON.parse(stored);
            }
          } catch (e) {
            console.warn("Failed to read original is_graded from sessionStorage:", e);
          }
        }
        
        // In edit mode, prioritize Redux data if it exists (user may have made changes before navigation)
        // Only fetch from API if Redux doesn't have the data or we haven't fetched before
        if (assessmentForm && assessmentForm.id && hasFetchedFromApi.current[slug]) {
          // We have Redux data and have fetched before - restore from Redux immediately
          // This preserves user changes made before navigation
          let preservedIsGraded = originalIsGradedFromApi.current;
          
          if (preservedIsGraded === null || preservedIsGraded === undefined) {
            try {
              const stored = sessionStorage.getItem(`assessment_${slug}_original_is_graded`);
              if (stored !== null) {
                preservedIsGraded = JSON.parse(stored);
                originalIsGradedFromApi.current = preservedIsGraded;
              }
            } catch (e) {
              console.warn("Failed to read original is_graded from sessionStorage:", e);
            }
          }
          
          // Restore from Redux with preserved is_graded
          if (preservedIsGraded !== null && preservedIsGraded !== undefined) {
            setAssessmentData({
              ...assessmentForm,
              is_graded: preservedIsGraded,
              view_answer: assessmentForm?.view_answer ?? true,
            });
            setIsGraded(preservedIsGraded);
            // Restore media name from intro_media_url if it exists
            if (assessmentForm?.intro_media_url) {
              const mediaUrl = assessmentForm.intro_media_url;
              const fileName = mediaUrl.split("/").pop() || mediaUrl;
              setMediaName(fileName);
            }
          } else {
            setAssessmentData({
              ...assessmentForm,
              view_answer: assessmentForm?.view_answer ?? true,
            });
            // Restore media name from intro_media_url if it exists
            if (assessmentForm?.intro_media_url) {
              const mediaUrl = assessmentForm.intro_media_url;
              const fileName = mediaUrl.split("/").pop() || mediaUrl;
              setMediaName(fileName);
            }
          }
        } else if (!hasFetchedFromApi.current[slug] && (!assessmentForm || !assessmentForm.id)) {
          // No Redux data or haven't fetched before - fetch from API
          getAssessment();
        } else if (originalIsGradedFromApi.current !== null && originalIsGradedFromApi.current !== undefined) {
          // Have original value but no Redux data - just set is_graded if needed
          setIsGraded(originalIsGradedFromApi.current);
          if (assessmentData && assessmentData.is_graded !== originalIsGradedFromApi.current) {
            setAssessmentData(prev => ({
              ...prev,
              is_graded: originalIsGradedFromApi.current,
            }));
          }
        }
      }
    }
  }, [isAuthenticated, userInfo, slug]);

  // Separate effect to restore from Redux when it updates (e.g., after returning from navigation)
  useEffect(() => {
    // Only restore if we're in edit mode and have fetched from API at least once
    if (isEdit && hasFetchedFromApi.current[slug] && assessmentForm && (assessmentForm.title || assessmentForm.id)) {
      // In edit mode, ALWAYS use the original is_graded value from API - never use Redux or defaults
      // Try ref first, then sessionStorage
      let preservedIsGraded = originalIsGradedFromApi.current;
      
      if (preservedIsGraded === null || preservedIsGraded === undefined) {
        // Try to restore from sessionStorage
        try {
          const stored = sessionStorage.getItem(`assessment_${slug}_original_is_graded`);
          if (stored !== null) {
            preservedIsGraded = JSON.parse(stored);
            originalIsGradedFromApi.current = preservedIsGraded;
          }
        } catch (e) {
          console.warn("Failed to read original is_graded from sessionStorage:", e);
        }
      }
      
      // Always restore from Redux when available (contains user's latest changes)
      // This ensures fields like total_questions are restored after navigation
      if (preservedIsGraded !== null && preservedIsGraded !== undefined) {
        setAssessmentData({
          ...assessmentForm,
          is_graded: preservedIsGraded,
          view_answer: assessmentForm?.view_answer ?? true,
        });
        setIsGraded(preservedIsGraded);
        // Restore media name from intro_media_url if it exists
        if (assessmentForm?.intro_media_url) {
          const mediaUrl = assessmentForm.intro_media_url;
          const fileName = mediaUrl.split("/").pop() || mediaUrl;
          setMediaName(fileName);
        }
      } else {
        // If we don't have the original value yet, just update other fields but keep current is_graded
        setAssessmentData({
          ...assessmentForm,
          // Preserve current is_graded if we don't have the original value
          is_graded: assessmentData?.is_graded,
          view_answer: assessmentForm?.view_answer ?? true,
        });
        // Restore media name from intro_media_url if it exists
        if (assessmentForm?.intro_media_url) {
          const mediaUrl = assessmentForm.intro_media_url;
          const fileName = mediaUrl.split("/").pop() || mediaUrl;
          setMediaName(fileName);
        }
      }
    }
    // Initialize previous bank IDs when restoring from Redux (handles both create and edit modes)
    if (selectedQuestionBanks && selectedQuestionBanks.length > 0 && previousBankIds.current.size === 0) {
      previousBankIds.current = new Set(
        selectedQuestionBanks.map(bank => bank.question_bank_id || bank.id)
      );
    }
  }, [assessmentForm, isEdit, slug, selectedQuestionBanks]);

  useEffect(() => {
  }, [validationErrors, isSubmit, isGraded]);

  // Auto-hide notification after 5 seconds
  useEffect(() => {
    if (notificationShow) {
      const timer = setTimeout(() => {
        setNotificationShow(false);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [notificationShow]);

  function getUniqueByKey(arr, key) {
    const seen = new Map();
    const result = arr.filter((item) => {
      if (!seen.has(item[key])) {
        seen.set(item[key], true);
        return true;
      }
      return false;
    });
    return result;
  }

  const fetchAuditTrail = async () => {
    console.log("fetchAuditTrail called with slug:", slug);
    const apiSession = getApiSession();
    console.log("API Session for audit trail:", apiSession);
    
    if (!apiSession || slug === "create") {
      console.log("No API session or create mode - skipping audit trail fetch");
      return;
    }
    
    setAuditTrailLoading(true);
    try {
      console.log("Fetching audit trail for assessment:", slug);
      const result = await getAssessmentAuditTrail(apiSession, slug);
      console.log("Audit trail result:", result);
      
      if (result.success) {
        const auditData = result.data.data || [];
        console.log("Setting audit trail data:", auditData);
        setAuditTrailData(auditData);
      } else {
        console.error("Failed to fetch audit trail:", result.error);
        setAuditTrailData([]);
      }
    } catch (error) {
      console.error("Error fetching audit trail:", error);
      setAuditTrailData([]);
    } finally {
      setAuditTrailLoading(false);
    }
  };

  const getAssessment = async () => {
    const apiSession = getApiSession();
    if (!apiSession) {
      return;
    }
    getAssessmentBySlug(apiSession, slug).then(async (res) => {
      const data = res?.data;
      const payload = {
        title: data?.title,
        intro_screen_text: data?.intro_screen_text,
        tags: data?.tags,
        id: data?.id,
        custom_id: data?.custom_id,
        description: data?.description,
        pass_score_percentage: data?.pass_score_percentage,
        intro_media_type: data?.intro_media_type,
        intro_media_url: data?.intro_media_url,
        media_source: typeof data?.media_source === 'string' ? data.media_source : "",
        attempt_limit: data?.attempt_limit,
        time_limit_minutes: data?.time_limit_minutes,
        question_bank_shuffle: data?.question_bank_shuffle,
        publish_status: data?.publish_status,
        status: data?.status,
        total_questions: data?.total_questions,
        is_graded: data?.is_graded ,
        view_answer: data?.view_answer ?? true,
      };
console.log("payload", payload);
      setIsGraded(data?.is_graded);
      // Store original is_graded from API for edit mode to preserve it during navigation
      // Store in both ref (for current session) and sessionStorage (persists across navigation)
      originalIsGradedFromApi.current = data?.is_graded;
      if (slug !== "create" && data?.is_graded !== undefined && data?.is_graded !== null) {
        try {
          sessionStorage.setItem(`assessment_${slug}_original_is_graded`, JSON.stringify(data.is_graded));
        } catch (e) {
          console.warn("Failed to store original is_graded in sessionStorage:", e);
        }
      }
      if (data.intro_media_url) {
      setMediaName(data.intro_media_url);
        await getMediaFile(data.intro_media_url);
      } 

      setAssessmentData(payload);
      // Clear any pending deleted banks when fetching fresh data
      setDeletedBanksForApi([]);
      setDeletedBankIds([]);
      // Store initial data to Redux, but exclude is_graded in edit mode to preserve original
      dispatch(setAssessmentFormInStore(prepareDataForRedux(payload)));
      const banks = data?.assessment_banks?.map((bank) => {
        // Ensure languages is properly handled
        let languages = [];
        if (Array.isArray(bank?.languages)) {
          languages = bank.languages;
        } else if (bank?.languages && typeof bank.languages === 'object') {
          languages = Object.values(bank.languages);
        } else if (Array.isArray(data?.languages)) {
          // Fallback to assessment-level languages if bank-level languages are not available
          languages = data.languages;
        }
        
        return {
          ...bank,
          name: bank?.question_bank_name,
          id: bank?.id,
          custom_id: bank?.custom_id,
          question_bank_id: bank?.question_bank_id,
          shuffle_answer_options: bank?.shuffle_answer_options,
          random_selection: bank?.random_selection,
          languages: languages, // Use processed languages
          number_of_questions: bank?.number_of_questions,
          question_ids: bank?.question_ids || [], // Preserve question_ids array if available
        };
      });
      
// Merge API banks with existing Redux banks, but prioritize API data for languages
const allBanks = [...banks, ...selectedQuestionBanks];

const normalizedBanks = allBanks
  .map(bank => {
    // Ensure languages is preserved and properly structured
    let languages = [];
    if (Array.isArray(bank.languages)) {
      languages = bank.languages;
    } else if (bank.languages && typeof bank.languages === 'object') {
      languages = Object.values(bank.languages);
    }
    
    return {
      ...bank,
      id: bank.question_bank_id || bank.id,
      custom_id: bank.custom_id || bank.id,
      languages: languages,
      question_ids: bank.question_ids || [], // Preserve question_ids array
    };
  })
  .filter(bank => !(assessmentForm.deletedBankIds || []).includes(bank.id)); // <-- use Redux value here!

// Handle duplicates by prioritizing API data (which has languages) over Redux data
const uniqueBanks = [];
const seenIds = new Set();

// First, add all API banks (they have languages)
banks.forEach(bank => {
  const id = bank.question_bank_id || bank.id;
  if (!seenIds.has(id)) {
    seenIds.add(id);
    uniqueBanks.push(bank);
  }
});

// Then, add Redux banks that don't exist in API data
selectedQuestionBanks.forEach(bank => {
  const id = bank.question_bank_id || bank.id;
  if (!seenIds.has(id)) {
    seenIds.add(id);
    uniqueBanks.push(bank);
  }
});

dispatch(setQuestionBanksInStore(uniqueBanks));
      
      // Store original banks from API for edit mode to detect changes
      if (slug !== "create") {
        originalBanksFromApi.current = uniqueBanks.map(bank => ({
          id: bank.question_bank_id || bank.id,
          question_bank_id: bank.question_bank_id,
        }));
      }
      
      // Initialize previous bank IDs to prevent false positives on initial load
      previousBankIds.current = new Set(
        uniqueBanks.map(bank => bank.question_bank_id || bank.id)
      );
      
      // Fetch audit trail data after assessment data is loaded
      fetchAuditTrail();
      
      // Mark that we've fetched from API for this slug
      hasFetchedFromApi.current[slug] = true;
    });
  };

  const resolveCustomIdForPublish = async (apiSession) => {
    const localCustomId =
      assessmentData?.custom_id ||
      assessmentData?.customId ||
      assessmentForm?.custom_id ||
      assessmentForm?.customId;

    if (localCustomId) {
      return localCustomId;
    }

    if (!apiSession || slug === "create") {
      return null;
    }

    try {
      const response = await getAssessmentBySlug(apiSession, slug);
      const data = response?.data || response;
      const resolvedCustomId =
        data?.custom_id ||
        data?.customId ||
        data?.customID ||
        data?.customIdentifier ||
        null;

      if (resolvedCustomId) {
        setAssessmentData((prev) => ({
          ...prev,
          custom_id: resolvedCustomId,
        }));
      }

      return resolvedCustomId;
    } catch (error) {
      console.error("Failed to fetch custom ID before publishing:", error);
      return null;
    }
  };

  const resolveAssessmentIdForExport = async (apiSession) => {
    // First try to get ID and custom_id from local state
    const localId = assessmentData?.id || assessmentForm?.id;
    const localCustomId = assessmentData?.custom_id || assessmentForm?.custom_id;

    // If both ID and custom_id are available locally, return them
    if (localId && localCustomId) {
      return { id: localId, custom_id: localCustomId };
    }

    // If either is missing and we're in edit mode, fetch from API
    if (!apiSession || slug === "create") {
      // Return what we have even if incomplete (better than nothing)
      return { id: localId || null, custom_id: localCustomId || null };
    }

    try {
      const response = await getAssessmentBySlug(apiSession, slug);
      const data = response?.data || response;
      const resolvedId = data?.id || localId || null;
      const resolvedCustomId = data?.custom_id || 
                                data?.customId || 
                                data?.customID || 
                                data?.customIdentifier || 
                                localCustomId || 
                                null;

      if (resolvedId) {
        // Update local state with both ID and custom_id
        setAssessmentData((prev) => ({
          ...prev,
          id: resolvedId,
          custom_id: resolvedCustomId || prev.custom_id,
        }));
      }

      return { id: resolvedId, custom_id: resolvedCustomId };
    } catch (error) {
      console.error("Failed to fetch assessment ID before export:", error);
      // Return what we have locally even if API fetch failed
      return { id: localId || null, custom_id: localCustomId || null };
    }
  };
  const getMediaFile = async (media_url) => {
    const apiSession = getApiSession();
    if (!apiSession) {
      console.warn("No API session available for fetching media file");
      return;
    }
    
    try {
      const blob = await getMediaFileSteem(apiSession, media_url);
      
      if (!blob) {
        console.warn("No blob received for media file:", media_url);
        return;
      }

      // Extract filename from URL
      const fileName = media_url.split("/").pop() || media_url;
      
      // 👇 Create File from blob
      const file = new File([blob], fileName, {
        type: blob.type || "application/octet-stream",
        lastModified: Date.now(),
      });

      // Store file and name for restoration
      setMediaFile(file);
      setMediaName(file.name);

      // 👇 Assign to file input
      if (typeof document === 'undefined') return;
      const fileInput = document.querySelector("#mediainput");
      
      if (fileInput) {
        /*
         * Some browsers (notably Firefox and a number of mobile engines) do not
         * expose the DataTransfer constructor or disallow programmatic
         * assignment to <input type="file">.  We feature-detect first and fall
         * back silently when it is not supported so the rest of the page keeps
         * working.
         */
        try {
          if (typeof window !== "undefined" && "DataTransfer" in window) {
            const dataTransfer = new DataTransfer();
            dataTransfer.items.add(file);
            fileInput.files = dataTransfer.files;
          }
        } catch (err) {
          // Ignore – browser blocked programmatic assignment.  The user can
          // still upload a new file manually, and we already have the
          // original media_url in state if no change is needed.
          console.info("Unable to pre-populate file input:", err);
        }
        
        // Verify the file was set
        if (fileInput.files.length > 0) {
          console.log("✅ Media file restored to input:", fileName, "File size:", file.size);
        } else {
          console.warn("⚠️ File input files array is empty after setting file");
        }
      } else {
        console.warn("⚠️ File input element not found");
      }
    } catch (error) {
      console.error("❌ Error fetching/restoring media file:", error);
      throw error;
    }
  };

  // Helper function to restore file to input
  const restoreFileToInput = (file, fileInput) => {
    try {
      if (typeof window !== "undefined" && "DataTransfer" in window) {
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);
        fileInput.files = dataTransfer.files;
        return true;
      }
    } catch (err) {
      console.info("Unable to restore file input:", err);
    }
    return false;
  };

  // Start persistent monitoring to keep restoring file if it gets cleared
  const startPersistentRestore = useCallback(() => {
    // Clear any existing interval
    if (persistentRestoreIntervalRef.current) {
      clearInterval(persistentRestoreIntervalRef.current);
    }
    
    let checkCount = 0;
    const maxChecks = 100; // Monitor for 5 seconds (100 * 50ms)
    
    persistentRestoreIntervalRef.current = setInterval(() => {
      checkCount++;
      
      if (typeof document === 'undefined') return;
      const fileInput = document.getElementById('mediainput');
      if (!fileInput) {
        if (checkCount >= maxChecks) {
          clearInterval(persistentRestoreIntervalRef.current);
          persistentRestoreIntervalRef.current = null;
        }
        return;
      }
      
      const hasNoFile = !fileInput.files || fileInput.files.length === 0;
      const hasExistingMedia = !!(assessmentData?.intro_media_url || mediaName || mediaFile);
      
      // If file is missing but we have media, restore it
      if (hasNoFile && hasExistingMedia) {
        // Priority 1: Use stored file object
        if (mediaFile && mediaFile instanceof File) {
          restoreFileToInput(mediaFile, fileInput);
        } 
        // Priority 2: Use intro_media_url
        else if (assessmentData?.intro_media_url) {
          getMediaFile(assessmentData.intro_media_url);
        }
      } else if (!hasNoFile) {
        // File is present, stop monitoring
        clearInterval(persistentRestoreIntervalRef.current);
        persistentRestoreIntervalRef.current = null;
      }
      
      // Stop after max checks
      if (checkCount >= maxChecks) {
        clearInterval(persistentRestoreIntervalRef.current);
        persistentRestoreIntervalRef.current = null;
      }
    }, 50); // Check every 50ms for faster response
  }, [assessmentData, mediaName, mediaFile]);

  // Handle file input click to track when dialog opens
  const handleFileInputClick = useCallback(() => {
    // Track that dialog is opening
    fileDialogOpenedRef.current = true;
    
    // Clear any existing restore timeout and interval
    if (restoreFileTimeoutRef.current) {
      clearTimeout(restoreFileTimeoutRef.current);
      restoreFileTimeoutRef.current = null;
    }
    if (persistentRestoreIntervalRef.current) {
      clearInterval(persistentRestoreIntervalRef.current);
      persistentRestoreIntervalRef.current = null;
    }
    
    // Start monitoring immediately - check every 50ms for faster detection
    let checkCount = 0;
    const maxChecks = 60; // Monitor for 3 seconds (60 * 50ms)
    
    const immediateCheck = setInterval(() => {
      checkCount++;
      
      if (!fileDialogOpenedRef.current || checkCount >= maxChecks) {
        clearInterval(immediateCheck);
        return;
      }
      
      if (typeof document === 'undefined') return;
      const fileInput = document.getElementById('mediainput');
      if (fileInput) {
        const hasNoFile = !fileInput.files || fileInput.files.length === 0;
        const hasExistingMedia = !!(assessmentData?.intro_media_url || mediaName || mediaFile);
        
        // If file is missing but we have media, restore it immediately
        if (hasNoFile && hasExistingMedia) {
          // Priority 1: Use stored file object
          if (mediaFile && mediaFile instanceof File) {
            const restored = restoreFileToInput(mediaFile, fileInput);
            if (restored) {
              // Start persistent restore to keep it restored
              startPersistentRestore();
            }
          } 
          // Priority 2: Use intro_media_url
          else if (assessmentData?.intro_media_url) {
            getMediaFile(assessmentData.intro_media_url).then(() => {
              // Start persistent restore to keep it restored
              startPersistentRestore();
            }).catch(() => {
              // Retry
              setTimeout(() => {
                if (assessmentData?.intro_media_url) {
                  getMediaFile(assessmentData.intro_media_url);
                  startPersistentRestore();
                }
              }, 200);
            });
          }
        } else if (!hasNoFile) {
          // File is present, stop checking
          fileDialogOpenedRef.current = false;
          clearInterval(immediateCheck);
        }
      }
    }, 50);
  }, [assessmentData, mediaName, mediaFile, startPersistentRestore]);

  // Function to restore file input if canceled
  const restoreFileInputIfCanceled = useCallback(async () => {
    if (!fileDialogOpenedRef.current) return;
    if (typeof document === 'undefined') return;
    
    const fileInput = document.getElementById('mediainput');
    if (!fileInput) {
      // Retry after short delay
      restoreFileTimeoutRef.current = setTimeout(() => {
        restoreFileInputIfCanceled();
      }, 50);
      return;
    }
    
    // Check if file input is empty (user canceled)
    const hasNoFile = !fileInput.files || fileInput.files.length === 0;
    const hasExistingMedia = !!(assessmentData?.intro_media_url || mediaName || mediaFile);
    
    // If input is empty but we have existing media, restore it
    if (hasNoFile && hasExistingMedia) {
      let restored = false;
      
      // Priority 1: Use stored file object (for new tasks or recently uploaded files)
      if (mediaFile && mediaFile instanceof File) {
        restored = restoreFileToInput(mediaFile, fileInput);
        if (restored) {
          // Start persistent monitoring to keep restoring if it gets cleared
          startPersistentRestore();
          fileDialogOpenedRef.current = false;
          return;
        }
      }
      
      // Priority 2: Use intro_media_url to fetch file (for edit mode with existing media)
      if (!restored && assessmentData?.intro_media_url) {
        try {
          await getMediaFile(assessmentData.intro_media_url);
          // Start persistent monitoring to keep restoring if it gets cleared
          startPersistentRestore();
          fileDialogOpenedRef.current = false;
        } catch (error) {
          console.error('Error restoring file from URL:', error);
          // Retry once
          setTimeout(() => {
            if (assessmentData?.intro_media_url) {
              getMediaFile(assessmentData.intro_media_url);
              startPersistentRestore();
            }
            fileDialogOpenedRef.current = false;
          }, 200);
        }
      } else {
        fileDialogOpenedRef.current = false;
      }
    } else if (!hasNoFile) {
      // File was selected (not canceled), just reset flag
      fileDialogOpenedRef.current = false;
    } else {
      // No file and no existing media, just reset flag
      fileDialogOpenedRef.current = false;
    }
  }, [assessmentData, mediaName, mediaFile, startPersistentRestore]);

  // Wrapper function for InputBox onChangeValue
  const handleInputChange = (name) => (value) => {
    console.log("handleInputChange called with name:", name, "and value:", value);
    
    // Validate attempt_limit before setting (client-side validation)
    if (name === "attempt_limit" && value && shouldShowGradedFields()) {
      const numValue = parseFloat(value);
      if (!isNaN(numValue) && (numValue > 1000 || parseInt(value) > 1000)) {
        // Limit to 1000 on input
        value = "1000";
      }
    }
    
    const updated = { ...assessmentData, [name]: value };
    setAssessmentData(updated);
    // Clear validation errors for this field when user edits it
    if (validationErrors[name]) {
      setValidationErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
    // Clear attempt_limit_max error if it exists
    if (validationErrors.attempt_limit_max && name === "attempt_limit") {
      setValidationErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors.attempt_limit_max;
        return newErrors;
      });
    }
    // Clear question count error and duplicate info when total_questions changes (user might fix the issue)
    if (name === "total_questions") {
      setQuestionCountError("");
      setDuplicateQuestionsInfo(null);
    }
    // Persist to Redux to maintain state during navigation
    // Exclude is_graded in edit mode to preserve original API value
    dispatch(setAssessmentFormInStore(prepareDataForRedux(updated)));
  };

  // Helper function to detect duplicate questions across banks
  const detectDuplicateQuestions = (questionsWithBankInfo) => {
    // Map to track question IDs and which banks they appear in
    const questionIdMap = new Map(); // questionId -> { banks: Set of bank names/ids, count: number }
    
    questionsWithBankInfo.forEach(({ question, bankId, bankName }) => {
      const qId = question.id || question.question_id;
      if (!qId) return;
      
      if (!questionIdMap.has(qId)) {
        questionIdMap.set(qId, {
          banks: new Set(),
          count: 0,
          question: question
        });
      }
      
      const entry = questionIdMap.get(qId);
      entry.banks.add(bankName || bankId);
      entry.count++;
    });
    
    // Find duplicates (questions appearing in multiple banks)
    const duplicates = [];
    questionIdMap.forEach((entry, questionId) => {
      if (entry.banks.size > 1) {
        duplicates.push({
          questionId: questionId,
          questionTitle: entry.question?.title || 'Unknown Question',
          banks: Array.from(entry.banks),
          count: entry.count
        });
      }
    });
    
    // Calculate unique question count
    const uniqueQuestionCount = questionIdMap.size;
    const totalQuestionCount = questionsWithBankInfo.length;
    const duplicateCount = totalQuestionCount - uniqueQuestionCount;
    
    return {
      hasDuplicates: duplicates.length > 0,
      duplicates: duplicates,
      uniqueCount: uniqueQuestionCount,
      totalCount: totalQuestionCount,
      duplicateCount: duplicateCount
    };
  };

  // Validate question counts from banks (mirrors preview logic)
  const validateQuestionCounts = async () => {
    const apiSession = getApiSession();
    if (!apiSession || !Array.isArray(selectedQuestionBanks) || selectedQuestionBanks.length === 0) {
      return { isValid: true, error: "", duplicateInfo: null };
    }

    try {
      const isGraded = shouldShowGradedFields();
      const totalQuestionsRequired = assessmentData?.total_questions 
        ? parseInt(assessmentData.total_questions) 
        : null;
      
      let totalAvailableQuestions = 0;
      const bankErrors = [];
      const questionsWithBankInfo = []; // Track which bank each question came from for duplicate detection

      // Validate each bank
      for (const bank of selectedQuestionBanks) {
        const bankId = bank.question_bank_id || bank.id;
        const bankName = bank.name || bank.question_bank_name || bankId;
        if (!bankId) {
          console.warn(`⚠️ Bank missing ID, skipping:`, bank);
          continue;
        }

        let availableQuestions = 0;
        let questionsArray = [];
        let usedLanguageData = false;
        let apiFetchSucceeded = false;

        // PRIORITY 1: Always fetch fresh data from API first to ensure we have the latest question count
        // This ensures deleted questions are immediately reflected in validation
        try {
          console.log(`🔍 Bank ${bankId} (${bank.name}): Fetching fresh questions from API for validation`);
          // Fetch questions from this bank - fetch all questions without language/status filtering
          const questionsRes = await getAllQuestionsApi(apiSession, {
            question_bank_id: bankId,
            per_page: "300"
          });

          // Handle different response structures
          if (Array.isArray(questionsRes)) {
            // Response is directly an array
            questionsArray = questionsRes;
          } else if (Array.isArray(questionsRes.data)) {
            // Response has data property with array
            questionsArray = questionsRes.data;
          } else if (questionsRes.data && Array.isArray(questionsRes.data.data)) {
            // Nested data structure
            questionsArray = questionsRes.data.data;
          } else if (questionsRes.data && Array.isArray(questionsRes.data.questions)) {
            // Response has questions property
            questionsArray = questionsRes.data.questions;
          } else {
            console.warn(`⚠️ Bank ${bankId}: Unexpected response structure:`, questionsRes);
          }

          availableQuestions = questionsArray.length;
          apiFetchSucceeded = true;
          console.log(`✅ Bank ${bankId} (${bank.name}): Found ${availableQuestions} fresh questions from API`, {
            bankId,
            bankName: bank.name,
            randomSelection: bank.random_selection,
            numberRequested: bank.number_of_questions,
            availableQuestions,
            responseStructure: questionsRes
          });
        } catch (bankError) {
          console.warn(`⚠️ Bank ${bankId} (${bank.name}): API fetch failed, falling back to cached data:`, bankError);
          apiFetchSucceeded = false;
        }

        // PRIORITY 2: Fall back to cached data only if API call failed
        if (!apiFetchSucceeded) {
          // Try to use question_ids array if available (cached data)
          if (Array.isArray(bank.question_ids) && bank.question_ids.length > 0) {
            availableQuestions = bank.question_ids.length;
            console.log(`⚠️ Bank ${bankId} (${bank.name}): Using cached question_ids array length: ${availableQuestions} (may be stale)`);
          }
          // PRIORITY 3: Try to use question_count from languages array
          else if (Array.isArray(bank.languages) && bank.languages.length > 0) {
            const enLang = bank.languages.find((l) => l.code === "en");
            if (enLang && enLang.question_count !== undefined && enLang.question_count !== null) {
              availableQuestions = parseInt(enLang.question_count) || 0;
              usedLanguageData = true;
              console.log(`⚠️ Bank ${bankId} (${bank.name}): Using question_count from languages data: ${availableQuestions} (may be stale)`);
            }
          }

          // If still no data, skip this bank
          if (availableQuestions === 0) {
            console.error(`❌ Bank ${bankId}: Cannot determine question count (API failed and no cached data available)`);
            continue;
          }
        }

        // Use fresh API data for duplicate detection (prioritize fresh data over cached question_ids)
        // This ensures deleted questions are not included in duplicate detection
        let allQuestionIds = []; // All question IDs in the bank
        let questionIdsForDuplicateDetection = []; // Question IDs to use for duplicate detection
        
        if (apiFetchSucceeded && questionsArray.length > 0) {
          // PRIORITY 1: Use fresh API data (most accurate, reflects deleted questions)
          allQuestionIds = questionsArray.map(q => q.id || q.question_id).filter(id => id);
          console.log(`✅ Bank ${bankId} (${bank.name}): Using fresh API data for duplicate detection: ${allQuestionIds.length} questions`);
        } else if (Array.isArray(bank.question_ids) && bank.question_ids.length > 0) {
          // PRIORITY 2: Fall back to cached question_ids if API fetch failed
          allQuestionIds = bank.question_ids;
          console.log(`⚠️ Bank ${bankId} (${bank.name}): Using cached question_ids array: ${allQuestionIds.length} questions (may be stale)`);
        } else if (questionsArray.length > 0) {
          // PRIORITY 3: Extract question IDs from API response (if available but apiFetchSucceeded is false)
          allQuestionIds = questionsArray.map(q => q.id || q.question_id).filter(id => id);
          console.log(`✅ Bank ${bankId} (${bank.name}): Extracted ${allQuestionIds.length} question IDs from API response`);
        }
        
        // Determine which question IDs to use for duplicate detection
        // When random selection is enabled, we only consider the questions that will be selected
        // (we use a sample of the first N questions as a proxy for random selection)
        if (allQuestionIds.length > 0 && bank.random_selection === 1 && bank.number_of_questions) {
          const numQuestions = parseInt(bank.number_of_questions);
          if (numQuestions > 0 && numQuestions <= allQuestionIds.length) {
            // For random selection, use the first N questions as a representative sample for duplicate detection
            // This is a conservative approach - we assume these N questions could be selected
            questionIdsForDuplicateDetection = allQuestionIds.slice(0, numQuestions);
            console.log(`✅ Bank ${bankId}: Random selection enabled - using ${numQuestions} questions for duplicate detection (sample of ${allQuestionIds.length} available)`);
          } else {
            questionIdsForDuplicateDetection = allQuestionIds;
          }
        } else {
          // For non-random selection, use all question IDs for duplicate detection
          questionIdsForDuplicateDetection = allQuestionIds;
        }
        
        // Track question IDs for duplicate detection (using the appropriate subset based on random selection)
        questionIdsForDuplicateDetection.forEach(questionId => {
          questionsWithBankInfo.push({
            question: { id: questionId, question_id: questionId }, // Create minimal question object with ID
            bankId: bankId,
            bankName: bankName
          });
        });

        // Validate and count questions for this bank
        if (bank.random_selection === 1 && bank.number_of_questions) {
          const numQuestions = parseInt(bank.number_of_questions);
          if (numQuestions > 0 && numQuestions > availableQuestions) {
            bankErrors.push({
              bankId: bankId,
              bankName: bank.name || bankId,
              error: `Bank "${bank.name || bankId}" has random selection enabled with ${numQuestions} questions requested, but only ${availableQuestions} ${availableQuestions === 1 ? 'question is' : 'questions are'} available.`
            });
          } else {
            // For random selection, count the requested number (or available if less)
            const countToAdd = Math.min(numQuestions, availableQuestions);
            totalAvailableQuestions += countToAdd;
            console.log(`✅ Bank ${bankId} (random): Adding ${countToAdd} questions (requested: ${numQuestions}, available: ${availableQuestions}). Total: ${totalAvailableQuestions}`);
          }
        } else {
          // For non-random selection, count all available questions
          totalAvailableQuestions += availableQuestions;
          console.log(`✅ Bank ${bankId} (no random): Adding ${availableQuestions} questions. Total: ${totalAvailableQuestions}`);
        }
      }

      // Detect duplicates across banks
      let duplicateInfo = null;
      let uniqueAvailableQuestions = totalAvailableQuestions;
      
      console.log(`📊 Before duplicate detection: Total questions=${totalAvailableQuestions}, Questions with bank info=${questionsWithBankInfo.length}`);
      
      if (questionsWithBankInfo.length > 0) {
        duplicateInfo = detectDuplicateQuestions(questionsWithBankInfo);
        console.log(`📊 Duplicate detection result:`, {
          hasDuplicates: duplicateInfo.hasDuplicates,
          uniqueCount: duplicateInfo.uniqueCount,
          totalCount: duplicateInfo.totalCount,
          duplicateCount: duplicateInfo.duplicateCount,
          duplicates: duplicateInfo.duplicates
        });
        
        if (duplicateInfo.hasDuplicates) {
          // Use unique count instead of total count
          uniqueAvailableQuestions = duplicateInfo.uniqueCount;
          console.warn(`⚠️ Duplicate questions detected: ${duplicateInfo.duplicateCount} duplicates found. Using unique count: ${uniqueAvailableQuestions} instead of total: ${totalAvailableQuestions}`);
        } else {
          console.log(`✅ No duplicates detected. All ${totalAvailableQuestions} questions are unique.`);
        }
      } else {
        console.warn(`⚠️ No questions with bank info found for duplicate detection`);
      }

      console.log(`📊 Validation Summary: Required=${totalQuestionsRequired}, TotalAvailable=${totalAvailableQuestions}, UniqueAvailable=${uniqueAvailableQuestions}, IsGraded=${isGraded}, BanksProcessed=${selectedQuestionBanks.length}`);

      // Check for duplicate questions first - show error if duplicates are detected (similar to preview)
      if (duplicateInfo && duplicateInfo.hasDuplicates && duplicateInfo.duplicateCount > 0) {
        console.warn(
          `Duplicate questions detected across banks: ${duplicateInfo.duplicateCount} duplicates found. Continuing with ${duplicateInfo.uniqueCount} unique questions for validation.`
        );
      }

      // Check if total questions requirement can be met using UNIQUE questions (for both graded and non-graded assessments)
      // Note: uniqueAvailableQuestions already accounts for random selection (uses number_of_questions for banks with random enabled, not total bank questions)
      if (totalQuestionsRequired && totalQuestionsRequired > 0) {
        if (uniqueAvailableQuestions < totalQuestionsRequired) {
          const remainingNeeded = totalQuestionsRequired - uniqueAvailableQuestions;
          let errorMessage = `Insufficient Questions: This assessment requires ${totalQuestionsRequired} questions, but only ${uniqueAvailableQuestions} unique ${uniqueAvailableQuestions === 1 ? 'question is' : 'questions are'} currently available from the selected question banks.`;
          
          if (duplicateInfo && duplicateInfo.hasDuplicates) {
            errorMessage += ` (${duplicateInfo.duplicateCount} duplicate${duplicateInfo.duplicateCount === 1 ? '' : 's'} detected across banks)`;
          }
          
          errorMessage += ` Please add ${remainingNeeded} more ${remainingNeeded === 1 ? 'question' : 'questions'} to meet the requirement.`;
          
          return {
            isValid: false,
            error: errorMessage,
            bankErrors: bankErrors,
            duplicateInfo: duplicateInfo
          };
        }

      }

      // If there are bank-specific errors, return them
      if (bankErrors.length > 0) {
        const errorMessages = bankErrors.map(e => e.error).join(' ');
        return {
          isValid: false,
          error: errorMessages,
          bankErrors: bankErrors,
          duplicateInfo: duplicateInfo
        };
      }

      return { isValid: true, error: "", duplicateInfo: duplicateInfo };
    } catch (error) {
      console.error("Error validating question counts:", error);
      // Don't block submission if validation fails due to network error
      return { isValid: true, error: "", duplicateInfo: null };
    }
  };

  const onSaveAndUpdate = async () => {
    console.log("Save button clicked - starting validation");
    setIsSubmit(true);
    // Don't clear duplicate info here - it will be updated during validation
    // Only clear question count error to start fresh
    setQuestionCountError("");
    
    // Run ALL validations first before returning any errors
    const errors = {};
    let hasValidationErrors = false;
    let bankValidationErrorIds = [];
    let notificationMessage = "";

    // Block save if Description exceeds the editor limit
    if (isDescriptionOverLimit) {
      setNotificationMsg(`Description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters. Please reduce the content.`);
      setNotificationShow(true);
      return;
    }
    
    // Check for missing required fields
    if (hasMissingRequiredFields(assessmentData)) {
      console.log("Missing required fields detected");
      // Set validation errors for missing fields
      getRequiredFields().forEach((field) => {
        // Special handling for numeric fields
        const isNumericField = field === "total_questions" || field === "pass_score_percentage" || 
                               field === "attempt_limit" || field === "time_limit_minutes";
        
        let isMissing = false;
        if (isNumericField) {
          isMissing = !assessmentData[field] && assessmentData[field] !== 0;
        } else {
          isMissing = !assessmentData[field] || (typeof assessmentData[field] === 'string' && assessmentData[field].trim() === "");
        }
        
        if (isMissing) {
          errors[field] = "This field is required";
          hasValidationErrors = true;
        }
      });
    }
    
    // Check for pass score invalid
    const isPassScoreInvalid =
      shouldShowGradedFields() &&
      assessmentData.pass_score_percentage &&
      parseFloat(assessmentData.pass_score_percentage) > 100;
    if (isPassScoreInvalid) {
      errors.pass_score_percentage_1 = "Passing score must be less than or equal to 100";
      hasValidationErrors = true;
    }
    
    // Check if attempt limit exceeds maximum allowed (1000)
    const isAttemptLimitExceeded =
      shouldShowGradedFields() &&
      assessmentData.attempt_limit &&
      (parseInt(assessmentData.attempt_limit) > 1000 || parseFloat(assessmentData.attempt_limit) > 1000);
    if (isAttemptLimitExceeded) {
      errors.attempt_limit_max = "Attempt limit cannot exceed 1000";
      hasValidationErrors = true;
      notificationMessage = "Attempt limit cannot exceed 1000. Please enter a value between 1 and 1000.";
    }
    
    // Check for question banks
    if (!Array.isArray(selectedQuestionBanks) || selectedQuestionBanks.length === 0) {
      console.log("No question banks selected");
      hasValidationErrors = true;
      if (!notificationMessage) {
        notificationMessage = "At least one question bank must be added";
      }
    }

    // Check for question banks with random selection but missing number of questions or exceeding available questions
    const banksWithRandomButNoCount = selectedQuestionBanks.filter(bank => {
      const bankId = bank?.question_bank_id || bank?.id;
      if (bank?.random_selection !== 1) return false;
      
      // Check if field is missing
      if (!bank?.number_of_questions || bank.number_of_questions === "" || bank.number_of_questions === null || bank.number_of_questions === undefined) {
        return true;
      }
      
      // Check if number exceeds available questions
      const numQuestions = parseInt(bank.number_of_questions);
      const enLang = bank?.languages?.find((l) => l.code === "en");
      const availableQuestions = enLang ? enLang.question_count : 0;
      
      if (!isNaN(numQuestions) && numQuestions > availableQuestions) {
        // Set error in bankQuestionCountErrors state
        setBankQuestionCountErrors(prev => ({
          ...prev,
          [bankId]: { type: 'exceeds', available: availableQuestions }
        }));
        return true;
      }
      
      return false;
    });
    
    if (banksWithRandomButNoCount.length > 0) {
      console.log("Question banks with random selection missing number of questions or exceeding available");
      bankValidationErrorIds = banksWithRandomButNoCount.map(bank => bank.question_bank_id || bank.id);
      hasValidationErrors = true;
      if (!notificationMessage) {
        const banksWithExceeds = banksWithRandomButNoCount.filter(bank => {
          const numQuestions = parseInt(bank?.number_of_questions);
          const enLang = bank?.languages?.find((l) => l.code === "en");
          const availableQuestions = enLang ? enLang.question_count : 0;
          return !isNaN(numQuestions) && numQuestions > availableQuestions;
        });
        
        if (banksWithExceeds.length > 0) {
          notificationMessage = `Number of questions exceeds available questions in some question bank(s). Please enter a valid number.`;
        } else {
          notificationMessage = `Number of Questions is mandatory for question bank(s) with Random selection enabled. Please fill in the required field(s).`;
        }
      }
    }
    
    // Validate question counts (mirrors preview logic)
    // Always run this validation to detect duplicates, even if there are other errors
    let questionCountValidation = null;
    if (Array.isArray(selectedQuestionBanks) && selectedQuestionBanks.length > 0) {
      console.log("Validating question counts from banks...");
      questionCountValidation = await validateQuestionCounts();
      
      // Always store duplicate info for display (even if validation passes or fails)
      console.log("Question count validation result:", {
        isValid: questionCountValidation.isValid,
        hasDuplicateInfo: !!questionCountValidation.duplicateInfo,
        duplicateInfo: questionCountValidation.duplicateInfo,
        error: questionCountValidation.error
      });
      
      if (questionCountValidation.duplicateInfo) {
        console.log("Setting duplicate info:", questionCountValidation.duplicateInfo);
        setDuplicateQuestionsInfo(questionCountValidation.duplicateInfo);
      } else {
        console.log("No duplicate info found, clearing duplicate info");
        setDuplicateQuestionsInfo(null);
      }
      
      // Only treat as error if validation fails (but still show duplicate warning)
      if (!questionCountValidation.isValid) {
        console.log("Question count validation failed, setting error:", questionCountValidation.error);
        hasValidationErrors = true;
        setQuestionCountError(questionCountValidation.error);
        // Also add bank-specific errors if any
        if (questionCountValidation.bankErrors && questionCountValidation.bankErrors.length > 0) {
          const bankErrorIds = questionCountValidation.bankErrors.map(e => e.bankId);
          bankValidationErrorIds = [...bankValidationErrorIds, ...bankErrorIds];
        }
        if (!notificationMessage) {
          notificationMessage = questionCountValidation.error;
        }
      } else {
        console.log("Question count validation passed");
      }
    }
    
    // If any validation errors were found, set them all and return
    // Note: duplicateQuestionsInfo is already set above if duplicates were detected
    if (hasValidationErrors) {
      setValidationErrors(errors);
      setBankValidationErrors(bankValidationErrorIds);
      // Ensure question count error is set if validation failed
      if (questionCountValidation && !questionCountValidation.isValid) {
        setQuestionCountError(questionCountValidation.error);
      }
      if (notificationMessage) {
        setNotificationMsg(notificationMessage);
        setNotificationShow(true);
      }
      // Scroll to the first error if possible
      if (bankValidationErrorIds.length > 0) {
        setTimeout(() => {
          if (typeof document === 'undefined') return;
          const firstErrorElement = document.querySelector('.border-red-500');
          if (firstErrorElement) {
            firstErrorElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
            firstErrorElement.focus();
          }
        }, 100);
      }
      console.log("Validation errors set:", errors);
      console.log("Bank validation errors:", bankValidationErrorIds);
      console.log("Duplicate info:", duplicateQuestionsInfo);
      if (questionCountValidation) {
        console.log("Question count error:", questionCountValidation.error);
        console.log("Question count validation duplicate info:", questionCountValidation.duplicateInfo);
      }
      
      // Scroll to error/warning messages area after a brief delay to ensure state updates are rendered
      setTimeout(() => {
        if (typeof document === 'undefined') return;
        // Try to scroll to duplicate warning or error message
        const duplicateWarning = document.querySelector('.bg-yellow-50.border-yellow-200');
        const errorMessage = document.querySelector('.bg-red-50.border-red-200');
        const targetElement = duplicateWarning || errorMessage;
        if (targetElement) {
          targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 150);
      
      return;
    }
    
    // All validations passed (including async question count validation)
    // Clear bank validation errors if validation passed
    setBankValidationErrors([]);
    setQuestionCountError(""); // Clear question count error
    // Note: duplicateQuestionsInfo is NOT cleared here - it's informational and should persist

    // Clear validation errors if all fields are valid
    setValidationErrors({});
    console.log("All validations passed (including question count validation)");
    console.log("Assessment data:", assessmentData);
    console.log("Selected question banks:", selectedQuestionBanks);
    
    // Ensure numeric fields default to 0 for non-graded assessments
    const normalizedData = { ...assessmentData };
    if (!shouldShowGradedFields()) {
      normalizedData.pass_score_percentage = 0;
      normalizedData.attempt_limit = 1;
    }

    // Build assessment_banks array with proper data types
    const assessmentBanks = Array.isArray(selectedQuestionBanks) 
      ? selectedQuestionBanks.map((bank) => {
          const bankId = bank?.question_bank_id || bank?.id;
          // Ensure question_bank_id is an integer (required by API validation)
          const questionBankId = parseInt(bankId);
          if (isNaN(questionBankId)) {
            throw new Error(`Invalid question bank ID: ${bankId}`);
          }
          
          const bankPayload = {
            question_bank_id: questionBankId, // integer - required|exists:question_banks,id
            shuffle_answer_options: Boolean(bank?.shuffle_answer_options || false), // boolean - required
            random_selection: Boolean(bank?.random_selection), // boolean - required (API expects boolean, not 1/0)
          };

          // Do not send languages in create/update payload
          // Languages are already associated with the question bank
          // Sending full language objects with question_count causes SQL errors
          // The backend will get languages from the question bank itself

          // Only include number_of_questions if random_selection is enabled
          // nullable|integer|min:0 - can be null or integer >= 0
          if (bank?.random_selection && bank?.number_of_questions !== undefined && bank?.number_of_questions !== null && bank?.number_of_questions !== "") {
            const numQuestions = parseInt(bank.number_of_questions);
            if (!isNaN(numQuestions) && numQuestions >= 0) {
              bankPayload.number_of_questions = numQuestions;
            }
          }

          return bankPayload;
        })
      : [];

    // Build payload with proper data types matching API validation rules
    const payload = {
      // title: required string
      title: String(normalizedData.title || ""),
      
      // intro_screen_text: required string (must always be sent)
      intro_screen_text: String(normalizedData.intro_screen_text || ""),
      
      // description: nullable string (send null if empty, not empty string)
      description: !isHtmlEffectivelyEmpty(normalizedData.description)
        ? String(normalizedData.description)
        : null,
      
      // total_questions: required integer|min:1 (must not be null)
      total_questions: normalizedData.total_questions ? parseInt(normalizedData.total_questions) : null,
      
      // publish_status: required in:draft,published,archived
      publish_status: assessmentData?.publish_status || "draft",
      
      // status: nullable string|in:active,inactive
      status: (isEdit && !isDuplicate) ? (assessmentData?.status || "active") : "active",
      
      // is_graded: boolean (must always be sent)
      is_graded: Boolean(normalizedData.is_graded !== undefined ? normalizedData.is_graded : true),
      
      // question_bank_shuffle: boolean (must always be sent)
      question_bank_shuffle: Boolean(normalizedData.question_bank_shuffle || false),
      
      // view_answer: boolean toggle to control learner access
      view_answer: normalizedData.view_answer !== undefined
        ? Boolean(normalizedData.view_answer)
        : true,
      
      // assessment_banks: required array|min:1
      assessment_banks: assessmentBanks,
    };

    // Add optional nullable string fields (only if they have values)
    // tags: nullable|string
    if (normalizedData.tags) {
      payload.tags = String(normalizedData.tags);
    }
    
    // intro_media_url: nullable|string
    if (normalizedData.intro_media_url) {
      payload.intro_media_url = String(normalizedData.intro_media_url);
    }
    
    // intro_media_type: nullable|in:image,video
    if (normalizedData.intro_media_type && (normalizedData.intro_media_type === "image" || normalizedData.intro_media_type === "video")) {
      payload.intro_media_type = String(normalizedData.intro_media_type);
    }
    
    // media_source: nullable|string
    if (normalizedData.media_source) {
      payload.media_source = String(normalizedData.media_source);
    }

    // Add graded assessment fields
    if (shouldShowGradedFields()) {
      // pass_score_percentage: required_if:is_graded,true|integer|min:0|max:100
      payload.pass_score_percentage = normalizedData.pass_score_percentage !== undefined && normalizedData.pass_score_percentage !== null
        ? parseInt(normalizedData.pass_score_percentage) 
        : 0;
      
      // attempt_limit: required_if:is_graded,true|integer|min:0 (min 1 when graded)
      payload.attempt_limit = normalizedData.attempt_limit !== undefined && normalizedData.attempt_limit !== null
        ? parseInt(normalizedData.attempt_limit) 
        : 1;
      
      // time_limit_minutes: nullable|integer|min:1
      if (normalizedData.time_limit_minutes !== undefined && normalizedData.time_limit_minutes !== null && normalizedData.time_limit_minutes !== "") {
        payload.time_limit_minutes = parseInt(normalizedData.time_limit_minutes);
      }
    } else {
      // For non-graded assessments, set defaults according to validation rules
      payload.pass_score_percentage = 0;
      payload.attempt_limit = 0;
      // time_limit_minutes should not be sent for non-graded assessments
    }
    try {
      console.log("Starting API call with payload:", payload);
      if (isEdit && !isDuplicate) {
        //update api call
        const apiSession = getApiSession();
        console.log("API Session for update:", apiSession);
        if (!apiSession) {
          console.error("No API session available for update");
          setNotificationMsg("Authentication required to save assessment");
          setNotificationShow(true);
          return;
        }
        
        // Delete removed banks before updating assessment
        if (deletedBanksForApi.length > 0) {
          console.log("Deleting removed question banks:", deletedBanksForApi);
          const deletePromises = deletedBanksForApi.map(async (bankInfo) => {
            try {
              const result = await removeQuestionBankFromAssessment(
                apiSession,
                slug,
                bankInfo.questionBankSlug
              );
              if (!result.success) {
                console.warn(`Failed to delete bank ${bankInfo.bankName}:`, result.error);
                // Continue with other deletions even if one fails
              }
              return result;
            } catch (error) {
              console.error(`Error deleting bank ${bankInfo.bankName}:`, error);
              // Continue with other deletions even if one fails
              return { success: false, error: error.message };
            }
          });
          
          // Wait for all delete operations to complete
          await Promise.all(deletePromises);
          console.log("Completed deleting removed question banks");
        }
        
        console.log("Calling updateAssessmentApi with slug:", slug);
        await updateAssessmentApi(apiSession, slug, payload);
        
        // Clear deleted banks after successful save
        setDeletedBanksForApi([]);
        setDeletedBankIds([]);
        
        setNotificationMsg("Assessment updated successfully");
        setNotificationShow(true);
        dispatch(resetAssessmentForm());
        router.push(`/dashboard/assessment/list?msg=Assessment updated successfully`);
      } else {
        const apiSession = getApiSession();
        console.log("API Session for create:", apiSession);
        if (!apiSession) {
          console.error("No API session available for create");
          setNotificationMsg("Authentication required to save assessment");
          setNotificationShow(true);
          return;
        }
        console.log("Calling createAssessment");
        await createAssessment(apiSession, payload);
        setNotificationMsg("Assessment created successfully");
        setNotificationShow(true);
        dispatch(resetAssessmentForm());
        // Redirect to assessment list after successful creation
        router.push(`/dashboard/assessment/list?msg=Assessment created successfully`);
      }
    } catch (error) {
      console.error("Save error:", error);
      console.error("Error response:", error?.response?.data);
      console.error("Error status:", error?.response?.status);
      console.error("Payload that was sent:", JSON.stringify(payload, null, 2));
      
      // Parse API validation errors if they exist
      const apiErrors = error?.response?.data?.errors;
      if (apiErrors && typeof apiErrors === 'object') {
        const fieldErrors = {};
        Object.keys(apiErrors).forEach((field) => {
          // Get the first error message from the array
          if (Array.isArray(apiErrors[field]) && apiErrors[field].length > 0) {
            fieldErrors[field] = apiErrors[field][0];
          } else if (typeof apiErrors[field] === 'string') {
            fieldErrors[field] = apiErrors[field];
          }
        });
        
        // Set field-level validation errors
        if (Object.keys(fieldErrors).length > 0) {
          setValidationErrors(fieldErrors);
          // Also show notification with general message
          const firstError = Object.values(fieldErrors)[0];
          setNotificationMsg(firstError || "Please fix the validation errors below");
          setNotificationShow(true);
          return; // Don't proceed further on validation errors
        }
      }
      
      // Handle 500 errors with more specific messaging
      let errorMessage = "Failed to save assessment. Please try again.";
      if (error?.response?.status === 500) {
        const serverMessage = error?.response?.data?.message;
        const serverError = error?.response?.data?.error;
        if (serverMessage) {
          errorMessage = `Server error: ${serverMessage}`;
        } else if (serverError) {
          errorMessage = `Server error: ${serverError}`;
        } else {
          errorMessage = "Server error occurred. Please check the console for details and try again.";
        }
      } else if (error?.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error?.message) {
        errorMessage = error.message;
      }
      
      // Fallback to general error message
      setNotificationMsg(errorMessage);
      setNotificationShow(true);
    }
  };

  const validate = () => {
    // List only the required fields for validation
    const requiredFields = [
      "title",
      "total_questions",
      ...(shouldShowGradedFields() ? [
        "pass_score_percentage",
        "attempt_limit",
        "time_limit_minutes",
      ] : []),
    ];

    for (const field of requiredFields) {
      if (
        !assessmentData[field] ||
        assessmentData[field].toString().trim() === ""
      ) {
        return false;
      }
    }
    return true;
  };
  
  const deleteMedia = async () => {
    if (!assessmentData.intro_media_url) return;
    try {
      const apiSession = getApiSession();
      if (!apiSession) {
        return;
      }
      await deleteGlobalMedia(apiSession, assessmentData.intro_media_url);
      setAssessmentData((prev) => ({
        ...prev,
        intro_media_url: '',
        intro_media_type: '',
      }));
      
      // Clear stored file and media name
      setMediaFile(null);
      setMediaName('');
      
      // Remove from Redux form as well (exclude is_graded in edit mode)
      dispatch(setAssessmentFormInStore(prepareDataForRedux({
        ...assessmentData,
        intro_media_url: '',
        intro_media_type: '',
      })));
      // Clear file input value
      if (typeof document !== 'undefined') {
        const fileInput = document.getElementById('mediainput');
        if (fileInput) fileInput.value = '';
      }
      setNotificationMsg("Media deleted successfully");
      setNotificationShow(true);
    } catch (error) {
      setNotificationMsg("Failed to delete media. Please try again.");
      setNotificationShow(true);
    }
  };
  const handleFileChange = async (e) => {
    setFileInputError(""); // Clear previous error
    fileDialogOpenedRef.current = false; // Reset dialog state since change event fired
    
    // Clear any restore timeout and persistent restore interval since file was selected
    if (restoreFileTimeoutRef.current) {
      clearTimeout(restoreFileTimeoutRef.current);
      restoreFileTimeoutRef.current = null;
    }
    if (persistentRestoreIntervalRef.current) {
      clearInterval(persistentRestoreIntervalRef.current);
      persistentRestoreIntervalRef.current = null;
    }
    
    if (!e || !e.target) return;
    
    const file = e.target.files && e.target.files[0];
    
    // Handle case where file dialog was canceled but onChange still fired
    if (!file && mediaFile != null && mediaFile instanceof File) {
      // Restore the file that was there before
      setMediaName(mediaFile.name);
      
      // 👇 Assign to file input
      if (typeof document === 'undefined') return;
      const fileInput = document.querySelector("#mediainput");
      if (fileInput) {
        try {
          if (typeof window !== "undefined" && "DataTransfer" in window) {
            const dataTransfer = new DataTransfer();
            dataTransfer.items.add(mediaFile);
            fileInput.files = dataTransfer.files;
          }
        } catch (err) {
          console.info("Unable to pre-populate file input:", err);
        }
      }
    }
    
    // Only process if a file was actually selected
    // If user cancels, onChange typically doesn't fire, but if it does with no file,
    // we don't want to clear existing media - user should use delete button for that
    if (!file) {
      return;
    }
    
    // Store the file object for restoration if user cancels later
    setMediaFile(file);
    
    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'video/mp4'];
    const fileExtension = file.name.toLowerCase().split('.').pop();
    const allowedExtensions = ['jpg', 'jpeg', 'png', 'mp4'];
    
    if (!allowedTypes.includes(file.type) && !allowedExtensions.includes(fileExtension)) {
      const errorMsg = "Only JPG, PNG, and MP4 files are allowed";
      setFileInputError(errorMsg);
      
      // Clear file input on validation error
      if (typeof document !== 'undefined') {
        const fileInput = document.getElementById('mediainput');
        if (fileInput) {
          fileInput.value = '';
        }
      }
      
      // Auto-hide error message after 5 seconds
      setTimeout(() => {
        setFileInputError("");
      }, 5000);
      return;
    }
    
    // Upload the file directly
    // This will replace any existing media
    setIsMediaUploading(true);
    
    try {
      const formData = new FormData();
      formData.append("media", file);
      const apiSession = getApiSession();
      if (!apiSession) {
        throw new Error("Authentication required for upload");
      }
      const uploadedMedia = await uploadGlobalMedia(apiSession, formData);
      if (uploadedMedia.success) {
        setMediaName(file.name);
        // Determine media type from file type (fallback to API response if needed)
        const isImage = allowedTypes.includes(file.type) && !file.type.includes('video');
        const isVideo = file.type === 'video/mp4';
        const detectedMediaType = isImage ? "image" : isVideo ? "video" : uploadedMedia.mediaType || "image";
        
        setAssessmentData((prev) => ({
          ...prev,
          intro_media_type: detectedMediaType,
          intro_media_url: uploadedMedia.filename,
        }));
        setNotificationMsg("Media uploaded successfully");
        setNotificationShow(true);
      } else {
        throw new Error(uploadedMedia.error || "Upload failed");
      }
    } catch (error) {
      const errorMessage = error?.response?.data?.message ||
        error?.message ||
        "Media upload failed. Please try again.";
      
      setFileInputError(errorMessage);
      setNotificationMsg(errorMessage);
      setNotificationShow(true);
      
      // Clear file input on error
      if (typeof document !== 'undefined') {
        const fileInput = document.getElementById('mediainput');
        if (fileInput) {
          fileInput.value = '';
        }
      }
      
      // Clear media state to hide delete button after error
      setMediaFile(null);
      setMediaName("");
      
      // Auto-hide error message after 5 seconds
      setTimeout(() => {
        setFileInputError("");
      }, 5000);
    } finally {
      setIsMediaUploading(false);
    }
  };
  useEffect(() => {
    // Restore file input when returning from navigation if intro_media_url exists
    // This works for both create and edit modes when restoring from Redux
    if (assessmentData?.intro_media_url) {
      const restoreMediaFile = () => {
        if (typeof document === 'undefined') return;
        const fileInput = document.querySelector("#mediainput");
        if (!fileInput) {
          return;
        }
        
        // Check if file is already set
        if (fileInput.files.length > 0) {
          console.log("✅ Media file already in input, skipping restoration");
          return;
        }
        
        // Try to restore the file by fetching it
        const apiSession = getApiSession();
        if (apiSession) {
          console.log("🔄 Restoring media file to input:", assessmentData.intro_media_url);
          getMediaFile(assessmentData.intro_media_url).catch(err => {
            console.warn("Could not restore media file:", err);
          });
        }
      };
      
      // Try immediately
      restoreMediaFile();
      
      // Also try after delays to ensure DOM and API session are ready
      const timeout1 = setTimeout(restoreMediaFile, 100);
      const timeout2 = setTimeout(restoreMediaFile, 500);
      
      return () => {
        clearTimeout(timeout1);
        clearTimeout(timeout2);
      };
    }
  }, [assessmentData?.intro_media_url]);

  // Restore file input after cancel if we have existing media
  useEffect(() => {
    const handleWindowFocus = () => {
      // When window regains focus, check if file dialog was canceled
      if (fileDialogOpenedRef.current) {
        // Try immediately
        restoreFileInputIfCanceled();
        
        // Multiple attempts at different intervals to ensure restoration
        restoreFileTimeoutRef.current = setTimeout(() => {
          restoreFileInputIfCanceled();
        }, 50);
        
        setTimeout(() => {
          if (fileDialogOpenedRef.current) {
            restoreFileInputIfCanceled();
          }
        }, 150);
        
        setTimeout(() => {
          if (fileDialogOpenedRef.current) {
            restoreFileInputIfCanceled();
          }
        }, 300);
        
        setTimeout(() => {
          if (fileDialogOpenedRef.current) {
            restoreFileInputIfCanceled();
          }
        }, 600);
        
        // Final persistent check
        setTimeout(() => {
          if (fileDialogOpenedRef.current) {
            restoreFileInputIfCanceled();
          }
        }, 1000);
      }
    };

    const handleFileInputBlur = () => {
      // When file input loses focus (dialog closes), check if we need to restore
      if (fileDialogOpenedRef.current) {
        setTimeout(() => {
          restoreFileInputIfCanceled();
        }, 100);
      }
    };

    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    
    const fileInput = document.getElementById('mediainput');
    
    window.addEventListener('focus', handleWindowFocus);
    if (fileInput) {
      fileInput.addEventListener('blur', handleFileInputBlur);
    }
    
    return () => {
      window.removeEventListener('focus', handleWindowFocus);
      if (fileInput) {
        fileInput.removeEventListener('blur', handleFileInputBlur);
      }
      if (restoreFileTimeoutRef.current) {
        clearTimeout(restoreFileTimeoutRef.current);
      }
      if (persistentRestoreIntervalRef.current) {
        clearInterval(persistentRestoreIntervalRef.current);
        persistentRestoreIntervalRef.current = null;
      }
    };
  }, [restoreFileInputIfCanceled]);

  useEffect(() => {
    // Only run this effect for create mode, not for edit mode where we have fresh API data
    if (slug === "create" && assessmentForm && assessmentForm.banks && Array.isArray(selectedQuestionBanks)) {
      // Map over selectedQuestionBanks and update with stored values
      const updatedBanks = selectedQuestionBanks.map(bank => {
        const stored = assessmentForm.banks.find(b => b.id === bank.id);
        if (stored) {
          return {
            ...bank,
            random_selection: stored.random_selection || stored.random || 0, // Support both old and new field names
            shuffle_answer_options: stored.shuffle_answer_options || false,
            number_of_questions: stored.number_of_questions,
          };
        }
        return bank;
      });
      dispatch(setQuestionBanksInStore(updatedBanks));
    }
  }, [slug, assessmentForm]);

  useEffect(() => {
    if (assessmentForm && assessmentForm.deletedBankIds) {
      setDeletedBankIds(assessmentForm.deletedBankIds);
    }
  }, [assessmentForm]);

  // Detect when question banks are added and show notification
  useEffect(() => {
    if (!selectedQuestionBanks || selectedQuestionBanks.length === 0) {
      // If no banks and we had banks before, reset the tracking
      if (previousBankIds.current.size > 0) {
        previousBankIds.current = new Set();
      }
      return;
    }

    const currentBankIds = new Set(
      selectedQuestionBanks.map(bank => bank.question_bank_id || bank.id)
    );

    // If this is the first time we see banks (initialization), just store them without showing notification
    if (previousBankIds.current.size === 0) {
      previousBankIds.current = currentBankIds;
      return;
    }

    // Check if there are new banks (banks in current that weren't in previous)
    const newBanks = Array.from(currentBankIds).filter(
      id => !previousBankIds.current.has(id)
    );

    if (newBanks.length > 0) {
      // New banks detected - show notification
      setBankAddedNotification(true);
      // Clear question count error and duplicate info when banks are added (counts might change)
      setQuestionCountError("");
      setDuplicateQuestionsInfo(null);
      // Auto-hide notification after 5 seconds
      const timer = setTimeout(() => {
        setBankAddedNotification(false);
      }, 5000);
      
      // Update previous bank IDs
      previousBankIds.current = currentBankIds;
      
      return () => clearTimeout(timer);
    }

    // Update previous bank IDs for next comparison (in case banks were removed)
    previousBankIds.current = currentBankIds;
  }, [selectedQuestionBanks]);

  const handleDuplicate = (e) => {
    e.preventDefault();
    setIsDuplicate(true);

    const keysToExtract = ["title", "intro_media_url", "intro_media_type", "media_source", "description", "pass_score_percentage", "language", "tags", "attempt_limit", "time_limit_minutes", "total_questions", "status","question_bank_shuffle","publish_status","is_graded","view_answer",  'intro_screen_text'];
    let newObject = keysToExtract.reduce((accumulator, key) => {
      if (assessmentData.hasOwnProperty(key)) {
        accumulator[key] = assessmentData[key];
      }
      return accumulator;
    }, {});
    newObject = { ...newObject, title: `${newObject.title} (copy)` };

    
    setAssessmentData(newObject);
    setNotificationMsg("Assessment duplicated successfully. You can now edit the duplicate.");
    setNotificationShow(true);
  };

  
  // Show loading while checking authentication
  if (authLoading || status === "loading") {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated || (!session && !userInfo)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Authentication Required</h1>
          <p className="text-gray-600 mb-4">Please log in to access this page.</p>
          <button 
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.location.href = '/login';
              }
            }}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Session Warning Banner */}
      {sessionWarning && (
        <div className="mx-6 mt-2 mb-2">
          <SessionWarningBanner 
            warning={sessionWarning}
            onRefresh={() => {
              if (typeof window !== 'undefined') {
                window.location.reload();
              }
            }}
          />
        </div>
      )}
      
      {notificationShow && (
        <NotificationBar
          text={notificationMsg}
          onclicked={() => {
            setNotificationShow(false);
          }}
        />
      )}
      
      {/* Top Action Buttons */}
      {(slug != "create") &&<div className="flex justify-end gap-3 mb-4">
      { isAdmin && <Button
          onClicked={async () => {
            if (!isAdmin) {
              return;
            }
            console.log("Audit trail button clicked - fetching fresh data");
            // Fetch fresh audit trail data on each click
            await fetchAuditTrail();
            
            // Open modal with the fresh data
            openModal(
              <AssessmentAuditTrailModal 
                isOpen={true}
                onClose={closeModal}
                auditEvents={auditTrailData}
                loading={auditTrailLoading}
              />
            );
          }}
          disabled={!isAdmin}
          classList={`button_gen ${!isAdmin ? "opacity-50 cursor-not-allowed" : ""}`}
          id="auditTrailBtn"
          text="View Audit Trail"
          tooltip={!isAdmin ? "View audit trail for this assessment (Super Admin only)" : "View audit trail for this assessment"}
        />}
        <Button
          onClicked={async () => {
            if (assessmentData?.status === "inactive") {
              return;
            }
            try {
              const apiSession = getApiSession();
              if (!apiSession) {
                return;
              }
              const resolvedCustomId = await resolveCustomIdForPublish(apiSession);
              console.log(resolvedCustomId, slug);
              await publishAssessment(apiSession, slug, resolvedCustomId || slug, assessmentData?.title);
              // getAssessmentBySlug(apiSession, slug).then((res) => {
              //   setAssessmentData(res.data);
              // });
              setNotificationMsg("Assessment published successfully");
              setNotificationShow(true);
            } catch (error) {
              setNotificationMsg(error?.response?.data?.message || error?.message || "Failed to publish assessment");
              setNotificationShow(true);
            }
          }}
          disabled={assessmentData?.status === "inactive"}
          classList={`button_gen ${assessmentData?.status === "inactive" ? "opacity-50 cursor-not-allowed" : ""}`}
          id="openModalBtn"
          style={assessmentData?.status === "inactive" ? { opacity: 0.5, cursor: 'not-allowed' } : {}}
          text="Publish"
          tooltip={assessmentData?.status === "inactive" ? "Inactive assessment cannot be published" : "Publish this assessment to make it available to the learner"}
        />
            
        <Button
          text="Export"
          classList="button_gen"
          id="exportBtn"
          icon={<i className="fas fa-file-export"></i>}
          tooltip="Export assessment data to Excel file for analysis"
          onClicked={async () => {
            try {
              const apiSession = getApiSession();
              if (!apiSession) {
                setNotificationMsg("Authentication required for export");
                setNotificationShow(true);
                return;
              }

              // Resolve assessment ID and custom_id (fetch from API if not available in local state)
              const assessmentInfo = await resolveAssessmentIdForExport(apiSession);
              
              if (!assessmentInfo || !assessmentInfo.id) {
                setNotificationMsg("Assessment ID not found. Please refresh the page and try again.");
                setNotificationShow(true);
                return;
              }

              const assessmentId = assessmentInfo.id;
              const customId = assessmentInfo.custom_id || assessmentData?.custom_id;

              setNotificationMsg("Exporting assessment...");
              setNotificationShow(true);

              const result = await exportAssessment(apiSession, assessmentId, customId, assessmentData?.title);
              
              if (result.success) {
                setNotificationMsg(`Assessment exported successfully as ${result.filename}`);
                setNotificationShow(true);
              } else {
                setNotificationMsg(result.error || "Failed to export assessment");
                setNotificationShow(true);
              }
            } catch (error) {
              console.error("Export error:", error);
              setNotificationMsg("Failed to export assessment. Please try again.");
              setNotificationShow(true);
            }
          }}
        />
      </div>}
      
      <div className="bg-white rounded-lg p-6 " style={{ overflowY: "auto" , height: "calc(100vh - 250px)", paddingRight: "10px"}}>
        {isEdit ? (
          <div className="flex items-center mb-4">
            {assessmentData?.id && (
              <span
                style={{
                  background: "#C0E0F6",
                  color: "#3884BC",
                  height: "24px",
                  padding: "2px 12px",
                  borderRadius: "12px",
                  display: "inline-flex",
                  alignItems: "center",
                  fontWeight: 500,
                  fontSize: "0.875rem",
                  marginRight: "12px",
                  lineHeight: "1.25rem",
                  letterSpacing: "0.02em"
                }}
              >
                {assessmentData.custom_id}
              </span>
            )}
            <span className="text-gray-800 font-semibold text-[1.125rem] leading-tight">
              { assessmentData?.title || "Assessment"}
            </span>
          </div>
        ) : (
          <h1 className="text-lg font-semibold mb-4">Create New Assessment</h1>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {/* Left Column */}
          <div
            className="flex flex-col gap-4 p-4"
            style={{
              background: "#F7F7F7 0% 0% no-repeat padding-box",
              border: "1px solid #BDBDBD",
              borderRadius: "10px",
            }}
          >
            {/* Assessment level graded / non-graded toggle */}
            {<ToggleButton
              id="toggle_assessment_graded"
              text={"Graded"}
              onToggle={(value) => {
                setIsGraded(value);
                setAssessmentData((prev) => ({ ...prev, is_graded: value }));
                // Don't save is_graded to Redux in edit mode - preserve original API value
                if (!isEdit || isDuplicate) {
                  dispatch(setAssessmentFormInStore({ is_graded: value }));
                }
              }}
              toggleState={assessmentData?.is_graded ? assessmentData?.is_graded : isGraded}
              tooltip={
                isEdit && !isDuplicate
                  ? "Cannot change grading type for existing assessment"
                  : "Toggle between graded and non-graded assessment"
              }
              disabled={isEdit && !isDuplicate}
            />}

            <InputBox
              classList="mb-2 "
              name="title"
              labelText="Assessment Title"
              type="text"
              maxLength={65}
              charLimit={65}
              mandatory="true"
              needValue={true}
              inputText={assessmentData?.title}
              placeholder="Enter assessment title"
              onChangeValue={handleInputChange("title")}
              hasError={validationErrors.title && isSubmit}
              errorText={validationErrors.title || ""}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InputBox
                classList="mb-2"
                name="intro_screen_text"
                labelText="Subtitle"
                needValue={true}
                type="text"
                inputText={assessmentData?.intro_screen_text}
                placeholder="Enter subtitle text"
                onChangeValue={handleInputChange("intro_screen_text")}
              />
              <InputBox
                classList="mb-2"
                name="tags"
                labelText="Add Tags (comma-separated)"
                needValue={true}
                type="text"
                inputText={assessmentData?.tags}
                placeholder="Enter tags separated by comma"
                onChangeValue={handleInputChange("tags")}
              />
            </div>
            <div className="mb-2">
              <label className="block text-sm font-bold text-gray-700 mb-2">
                Description
              </label>
              <CkEditorWrapper
                value={assessmentData?.description || ""}
                onChange={(html) => handleInputChange("description")(html)}
                maxLength={MAX_DESCRIPTION_LENGTH}
                onOverLimitChange={setIsDescriptionOverLimit}
              />
              <span className="text-xs text-gray-500">Optional</span>
            </div>
          </div>
          {/* Right Column */}
          <div className="rounded-md p-4 flex flex-col gap-6 ">
            {shouldShowGradedFields() && (
              <InputBox
                classList="mb-2"
                name="pass_score_percentage"
                labelText="Passing Score (%)"
                type="number"
                mandatory="true"
                inputText={assessmentData?.pass_score_percentage}
                placeholder="Enter assessment passing score (%)"
                onChangeValue={handleInputChange("pass_score_percentage")}
                hasError={
                  validationErrors.pass_score_percentage ||
                  (validationErrors.pass_score_percentage_1 && isSubmit)
                }
                errorText={validationErrors.pass_score_percentage || validationErrors.pass_score_percentage_1 || ""}
                min="0"
              />
            )}
            <div className="flex flex-col md:flex-row w-full justify-between gap-4">
              <div className="w-full md:w-1/2">
                <label className="block text-sm font-bold text-gray-700 mb-2">Intro Media (Image/Video)</label>
                <div className="flex items-center border rounded-lg px-2 py-1 frm_input overflow-hidden">
                  <input
                    type="file"
                    id={"mediainput"}
                    // label="Intro Media (Image/Video)"
                    name="media"
                    accept=".jpg,.jpeg,.png,.mp4"
                    className="block text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-gray-200 file:text-gray-700 cursor-pointer flex-1 min-w-0 disabled:opacity-50 disabled:cursor-not-allowed"
                    onChange={handleFileChange}
                    onClick={handleFileInputClick}
                    onBlur={() => {
                      // When file input loses focus (dialog closes), check if we need to restore
                      if (fileDialogOpenedRef.current) {
                        setTimeout(() => {
                          restoreFileInputIfCanceled();
                        }, 100);
                      }
                    }}
                    disabled={isMediaUploading}
                  />
                  {isMediaUploading && (
                    <div className="ml-2 flex items-center text-blue-600">
                      <i className="fas fa-spinner fa-spin mr-2"></i>
                      <span className="text-sm">Uploading...</span>
                    </div>
                  )}
                  {(mediaName || assessmentData?.intro_media_url) && !isMediaUploading && (
                    <button
                      type="button"
                      onClick={deleteMedia}
                      className="ml-2 text-red-600 hover:text-red-800 flex-shrink-0"
                      aria-label="Delete media"
                    >
                      <i className="fas fa-trash text-[#D70010]" />
                    </button>
                  )}
                </div>
                <span className="text-xs text-gray-500">JPG, PNG, MP4 can be uploaded</span>
                {fileInputError && (
                  <div className="text-xs text-red-600 mt-2">
                    <div className="flex items-center">
                      <i className="fas fa-exclamation-circle mr-1"></i>
                      {fileInputError}
                    </div>
                  </div>
                )}
              </div>
              <div className="w-full md:w-1/2">
                <label className="block text-sm font-bold text-gray-700 mb-2">Media Source</label>
                <div className="w-full ">
                  <InputBox
                    classList="mb-2"
                    name="media_source"
                    needValue={true}
                    // labelText="Media Source"
                    type="text"
                    inputText={assessmentData?.media_source}
                    placeholder="Media Source"
                    onChangeValue={handleInputChange("media_source")}
                  />
                </div>
              </div>
            </div>

            {/* Media preview and modal trigger */}
            {shouldShowGradedFields() && (
              <InputBox
                classList="mb-2"
                name="attempt_limit"
                labelText="Attempt(s) Allowed"
                type="number"
                mandatory="true"
                inputText={assessmentData?.attempt_limit}
                placeholder="Enter attempt limit (max 1000)"
                onChangeValue={handleInputChange("attempt_limit")}
                hasError={
                  (validationErrors.attempt_limit || validationErrors.attempt_limit_max) &&
                  isSubmit
                }
                errorText={validationErrors.attempt_limit_max || validationErrors.attempt_limit || ""}
                min="1"
                max="1000"
              />
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {shouldShowGradedFields() && (
                <InputBox
                  classList="mb-2"
                  name="time_limit_minutes"
                  mandatory="true"
                  labelText="Time Limit (minutes)"
                  type="number"
                  inputText={assessmentData?.time_limit_minutes}
                  placeholder="Enter time limit"
                  onChangeValue={handleInputChange("time_limit_minutes")}
                  hasError={validationErrors.time_limit_minutes && isSubmit}
                  errorText={validationErrors.time_limit_minutes || ""}
                  min="1"
                />
              )}
              <InputBox
                classList="mb-2"
                name="total_questions"
                labelText="Number of questions"
                type="number"
                mandatory="true"
                inputText={assessmentData?.total_questions}
                placeholder="Enter number of questions"
                onChangeValue={handleInputChange("total_questions")}
                hasError={!!validationErrors.total_questions}
                errorText={validationErrors.total_questions || ""}
                min="1"
              />
            </div>
          </div>
        </div>
                 <div className="mb-4">
                  <div className="flex justify-between items-center mb-2">
                   <div className="flex items-center gap-2">
                     <h2 className="font-semibold mb-2">Question Banks <span className="text-red-500">*</span>
                     {selectedQuestionBanks.length ==0 && isSubmit && <span className="text-red-500 text-xs " style={{fontWeight:"lighter"}}> Please select at least one question bank</span>}
                      </h2>
                      {bankAddedNotification && (
                        <NotificationBar
                          text="Bank added successfully"
                          bgColor="green"
                        />
                      )}
                    </div>
                   {isGraded && <div className="flex items-center justify-end">
              <span className="mr-2">Shuffle</span>
              <ToggleButton
                id="toggle_assessment_shuffle"
                text=""
                onToggle={(value) => {
                  setAssessmentData((prev) => ({ ...prev, question_bank_shuffle: value }));
                  dispatch(setAssessmentFormInStore({ question_bank_shuffle: value }));
                }}
                toggleState={assessmentData?.question_bank_shuffle || false}
                tooltip="Shuffle question order in the assessment"
              />
            </div>}
                  </div>
           
           
           
           <div className=" rounded-md p-4 flex flex-col gap-4 w-full " style={{
             background: "#F7F7F7 0% 0% no-repeat padding-box",
             border: "1px solid #BDBDBD",
             borderRadius: "10px"
           }}>
            <div
              className="w-full flex flex-col gap-2"
              
            >
              {Array.isArray(selectedQuestionBanks) && selectedQuestionBanks.length > 0 ? (
                selectedQuestionBanks.map((bank, index) => {
                  const bankId = bank.question_bank_id || bank.id;
                  const hasValidationError = ((bankValidationErrors.includes(bankId) && isSubmit) || bankQuestionCountErrors[bankId]);
                  return (
                  <div
                    key={bankId}
                    className={`flex w-full justify-between items-center gap-2 mb-2 border rounded bg-white p-3 flex-wrap ${
                      hasValidationError ? 'border-red-300 bg-red-50' : ''
                    }`}
                    style={{
                      background: hasValidationError ? "#FEF2F2" : "#FFFFFF 0% 0% no-repeat padding-box",
                      border: hasValidationError ? "1px solid #FCA5A5" : "1px solid #D2D2D2",
                      borderRadius: "5px"
                    }}
                  >
                    <div className="flex-1">
                      <div className="flex items-center">
                        <span
                          style={{
                            background: "#C0E0F6",
                            color: "#3884BC",
                            height: "24px",
                            padding: "2px 12px",
                            borderRadius: "12px",
                            display: "inline-flex",
                            alignItems: "center",
                            fontWeight: 500,
                            fontSize: "0.875rem",
                            marginRight: "12px",
                            lineHeight: "1.25rem",
                            letterSpacing: "0.02em"
                          }}
                        >
                          {bank?.custom_id || bank?.question_bank_id || bank?.id}
                        </span>
                        <div className="flex flex-col">
                          <span className="text-sm text-gray-800">{bank.name}</span>
                          <span className="text-xs mt-1">
                            {Array.isArray(bank.languages) && bank.languages.length > 0
                              ? bank.languages.map((lang, idx) => {
                                  const enLang = bank.languages.find((l) => l.code === "en");
                                  const total_questions = enLang ? enLang.question_count : 0;
                                  
                                  // EN is always green, other languages follow the color logic
                                  const color = lang.code === "en" 
                                    ? "text-[#00847E]" 
                                    : lang.question_count === total_questions && lang.question_count != 0 
                                    ? "text-[#00847E]" 
                                    : lang.question_count < total_questions && lang.question_count > 0 
                                    ? "text-[#FFA500]" 
                                    : "text-red-700";
                                  
                                  return (
                                    <span key={lang.code} className={`${color} uppercase`}>
                                      {lang.code?.toUpperCase()}
                                      {idx < bank.languages.length - 1 && <span className="text-black">, </span>}
                                    </span>
                                  );
                                })
                              : <span className="text-gray-500">No languages available</span>}
                          </span>
                        </div>
                      </div>
                    </div>
                                         <div className={`flex flex-1 space-x-6 justify-end items-center`}>
                       {shouldShowGradedFields() && (
                         <div className="flex items-center space-x-2">
                           <div className="flex flex-col leading-tight">
                             <span className="text-sm">Shuffle</span>
                             <span className="text-sm">Answer Options</span>
                           </div>
                           <ToggleButton
                             id={"toggle_shuffle" + bank?.id}
                             text=""
                             onToggle={(value) => {
                               const temp = [...selectedQuestionBanks];
                               temp[index] = {
                                 ...temp[index],
                                 shuffle_answer_options: value,
                               };
                               dispatch(setQuestionBanksInStore([...temp]));
                             }}
                             toggleState={bank?.shuffle_answer_options ? true : false}
                             tooltip="Shuffle answer options for this question bank"
                           />
                         </div>
                       )}
                       {shouldShowGradedFields() && (
                         <div className="flex items-center space-x-2">
                           <span className="text-sm">Random</span>
                           <ToggleButton
                             id={"toggle_random" + bank?.id}
                             text=""
                             onToggle={(value) => {
                               const temp = [...selectedQuestionBanks];
                               temp[index] = {
                                 ...temp[index],
                                 random_selection: value?1:0,
                               };
                               dispatch(setQuestionBanksInStore([...temp]));
                             }}
                             toggleState={bank?.random_selection ? true : false}
                             tooltip="Enable random question selection from this bank"
                           />
                         </div>
                       )}
                       {bank?.random_selection === 1 && (
                         <div className="flex flex-col space-y-1">
                           <div className="flex items-center space-x-2">
                             <span className="text-sm">
                               Number of Questions 
                               <span className="text-red-500">*</span>
                               {(hasValidationError || bankQuestionCountErrors[bankId]) && (
                                 <span className="text-red-500 text-xs ml-1">(Required)</span>
                               )}
                             </span>
                             <input
                               type="number"
                               className={`w-16 h-8 px-2 border rounded text-sm ${
                                 (hasValidationError || bankQuestionCountErrors[bankId])
                                   ? "border-red-500 bg-red-50"
                                   : "border-gray-300"
                               }`}
                               value={bank?.number_of_questions || ""}
                               onChange={(e) => {
                                 const value = e.target.value;
                                 const temp = [...selectedQuestionBanks];
                                 temp[index] = {
                                   ...temp[index],
                                   number_of_questions: value,
                                 };
                                 dispatch(setQuestionBanksInStore([...temp]));
                                 
                                 // Calculate available questions from bank's languages (use EN language's question_count)
                                 const enLang = bank?.languages?.find((l) => l.code === "en");
                                 const availableQuestions = enLang ? enLang.question_count : 0;
                                 
                                 // Validate in real-time
                                 const numValue = parseInt(value);
                                 const bankErrors = { ...bankQuestionCountErrors };
                                 
                                 if (!value || value === "" || value === null || value === undefined) {
                                   // Field is empty - mark as missing
                                   bankErrors[bankId] = { type: 'missing', available: availableQuestions };
                                 } else if (!isNaN(numValue) && numValue > 0) {
                                   if (numValue > availableQuestions) {
                                     // Value exceeds available questions
                                     bankErrors[bankId] = { type: 'exceeds', available: availableQuestions };
                                   } else {
                                     // Value is valid - remove error
                                     delete bankErrors[bankId];
                                   }
                                 } else {
                                   // Invalid value - treat as missing
                                   bankErrors[bankId] = { type: 'missing', available: availableQuestions };
                                 }
                                 
                                 setBankQuestionCountErrors(bankErrors);
                                 
                                 // Clear validation error for this bank when user types
                                 if (bankValidationErrors.includes(bankId)) {
                                   setBankValidationErrors(bankValidationErrors.filter(id => id !== bankId));
                                 }
                                 // Clear question count error when user modifies number of questions
                                 setQuestionCountError("");
                               }}
                               min="1"
                               placeholder="Required"
                             />
                           </div>
                           {hasValidationError && !bankQuestionCountErrors[bankId] && (
                             <span className="text-xs text-red-600 font-medium">This field is mandatory when Random selection is enabled</span>
                           )}
                           {bankQuestionCountErrors[bankId] && bankQuestionCountErrors[bankId].type === 'exceeds' && (
                             <span className="text-xs text-red-600 font-medium">
                               Number of questions ({bank?.number_of_questions}) exceeds available questions ({bankQuestionCountErrors[bankId].available}) in this bank
                             </span>
                           )}
                           {bankQuestionCountErrors[bankId] && bankQuestionCountErrors[bankId].type === 'missing' && (
                             <span className="text-xs text-red-600 font-medium">This field is mandatory when Random selection is enabled</span>
                           )}
                         </div>
                       )}
                     </div>
                    <div>
                      <button
                        type="button"
                        title="Remove question bank from assessment"
                        onClick={() => {
                          // Check if removing this bank would leave no banks (BEFORE showing confirmation modal)
                          if (isEdit && !isDuplicate) {
                            const updatedBanks = selectedQuestionBanks?.filter((i) => i.id !== bank.id);
                            if (updatedBanks.length === 0) {
                              // Show error message instead of opening confirmation modal
                              setNoBanksError("Cannot remove all question banks. At least one question bank is required for existing assessments.");
                              setNotificationMsg("Cannot remove all question banks. At least one question bank is required for existing assessments.");
                              setNotificationShow(true);
                              return; // Don't open confirmation modal
                            }
                          }
                          
                          // Clear any previous error before opening modal
                          setNoBanksError("");
                          
                          openModal(
                            <div className="flex flex-col items-center justify-center">
                              <div className="flex justify-center items-center p-4">
                                <i className="far fa-times-circle text-red-500 text-5xl"></i>
                              </div>
                              <div className="text-center p-4">
                                <h2 className="text-2xl font-semibold mb-2">Are you Sure?</h2>
                                <p className="text-gray-500 text-sm">
                                  Do you really want to remove this question bank from the assessment?
                                  <br />
                                  This process cannot be undone.
                                </p>
                              </div>
                              <div className="flex justify-center items-center space-x-4 mt-2">
                                <Button
                                  onClicked={closeModal}
                                  classList="button_gen_dark flex items-center justify-center whitespace-nowrap text-sm lg:text-base"
                                  id="cancelBtn"
                                  text="Cancel"
                                  tooltip="Cancel removing the question bank"
                                />
                                <Button
                                  onClicked={async () => {
                                    try {
                                      // For edit mode (existing assessment), store bank info for later API call on save
                                      if (isEdit && !isDuplicate && slug !== "create") {
                                        // Try different possible identifiers for the question bank slug
                                        const questionBankSlug = bank.slug || bank.question_bank_slug || bank.question_bank_id || bank.id;
                                        
                                        if (questionBankSlug) {
                                          // Store bank info for API call on save (instead of calling API now)
                                          const bankInfo = {
                                            id: bank.id,
                                            custom_id: bank.custom_id || bank.id,
                                            questionBankSlug: questionBankSlug,
                                            bankName: bank.name || bank.question_bank_name || questionBankSlug
                                          };
                                          
                                          setDeletedBanksForApi((prev) => [...prev, bankInfo]);
                                          setDeletedBankIds((prev) => [...prev, bank.id]);
                                          dispatch(
                                            setAssessmentFormInStore(prepareDataForRedux({
                                              ...assessmentData,
                                              deletedBankIds: [...(assessmentData.deletedBankIds || []), bank.id],
                                            }))
                                          );
                                          const updatedBanks = selectedQuestionBanks?.filter((i) => i.id !== bank.id);
                                          
                                          dispatch(setQuestionBanksInStore(updatedBanks));
                                          // Clear question count error and duplicate info when bank is removed (counts might change)
                                          setQuestionCountError("");
                                          setDuplicateQuestionsInfo(null);
                                          setNoBanksError(""); // Clear no banks error when bank is successfully removed
                                          setNotificationMsg("Question bank will be removed when you save the assessment");
                                          setNotificationShow(true);
                                        } else {
                                          setNotificationMsg("Question bank ID not found");
                                          setNotificationShow(true);
                                          return;
                                        }
                                      } else {
                                        // For create mode - just remove from local state (no API call needed)
                                        setDeletedBankIds((prev) => [...prev, bank.id]);
                                        dispatch(
                                          setAssessmentFormInStore(prepareDataForRedux({
                                            ...assessmentData,
                                            deletedBankIds: [...(assessmentData.deletedBankIds || []), bank.id],
                                          }))
                                        );
                                        const updatedBanks = selectedQuestionBanks?.filter((i) => i.id !== bank.id);
                                        
                                        dispatch(setQuestionBanksInStore(updatedBanks));
                                        // Clear question count error and duplicate info when bank is removed (counts might change)
                                        setQuestionCountError("");
                                        setDuplicateQuestionsInfo(null);
                                        setNoBanksError(""); // Clear no banks error when bank is successfully removed
                                        setNotificationMsg("Question bank removed from assessment");
                                        setNotificationShow(true);
                                      }
                                      
                                      closeModal();
                                    } catch (error) {
                                      console.error("Error removing question bank:", error);
                                      setNotificationMsg("Failed to remove question bank. Please try again.");
                                      setNotificationShow(true);
                                    }
                                  }}
                                  classList="flex items-center justify-center bg-red-500 gap-x-2 whitespace-nowrap text-sm lg:text-base"
                                  id="removeBtn"
                                  icon={<i className="fas fa-trash"></i>}
                                  text="Remove"
                                  tooltip="Remove this question bank from the assessment"
                                />
                              </div>
                            </div>
                          );
                        }}
                        className="text-red-500 cursor-pointer px-3 hover:text-red-700"
                      >
                        <i className="fas fa-times text-lg"></i>
                      </button>
                    </div>
                  </div>
                  );
                })
              ) : (
                <div className="text-center py-4">
                  <span className="text-gray-500">No Question Bank Selected</span>
                  {isEdit && !isDuplicate && (
                    <div className="mt-2">
                      <span className="text-red-600 text-sm font-medium">
                        ⚠️ At least one question bank is required for existing assessments
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="w-full flex justify-center">
              <Button
                type="button"
                onClicked={() => {
                  // Clear error when successfully navigating to add banks
                  setNoBanksError("");
                  
                  // Store the current banks' id, random, number_of_questions, and languages in the assessment form
                  // Safely handle empty or undefined selectedQuestionBanks
                  const banksToStore = (Array.isArray(selectedQuestionBanks) && selectedQuestionBanks.length > 0)
                    ? selectedQuestionBanks.map(bank => ({
                        id: bank.question_bank_id || bank.id,
                        custom_id: bank.custom_id || bank.id,
                        random: bank.random,
                        random_selection: bank.random_selection || 0, // Include random_selection
                        number_of_questions: bank.number_of_questions,
                        languages: bank.languages || [], // Ensure languages are preserved
                        question_ids: bank.question_ids || [], // Ensure question_ids are preserved
                        shuffle_answer_options: bank.shuffle_answer_options,
                        name: bank.name,
                        question_bank_id: bank.question_bank_id,
                      }))
                    : [];
                  
                  dispatch(setQuestionBanksInStore(banksToStore));
                  // Exclude is_graded in edit mode to preserve original API value
                  dispatch(setAssessmentFormInStore(prepareDataForRedux({
                    ...assessmentData,
                    banks: banksToStore,
                  })));
                  // Clear question count error and duplicate info when navigating to add banks (user might fix the issue)
                  setQuestionCountError("");
                  setDuplicateQuestionsInfo(null);
                  
                  // Navigate to question bank list - works in both create and edit modes
                  const slugTemp = "create-assessment";
                  router.push(`/dashboard/question-bank/list/${slugTemp}`);
                }}
                classList="button_gen"
                id="addQuestionBtn"
                text="Add Question Bank"
                tooltip="Add question banks to this assessment"
              />
            </div>
          </div>
        </div>
      </div>
        <div className="flex flex-col items-end gap-2 mt-4">
          {cancelError && (
            <span className="text-red-600 text-sm font-medium">{cancelError}</span>
          )}
          {noBanksError && (
            <div className="w-full mb-2 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-800 text-sm font-medium">
                <i className="fas fa-exclamation-triangle mr-2"></i>
                {noBanksError}
              </p>
            </div>
          )}
          {duplicateQuestionsInfo && duplicateQuestionsInfo.hasDuplicates && (
            <div className="w-full mb-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
              <p className="text-yellow-800 text-sm font-medium mb-2">
                <i className="fas fa-exclamation-triangle mr-2"></i>
                <strong>Duplicate Questions Detected:</strong> Some questions appear in multiple question banks. 
                The assessment will use <strong>{duplicateQuestionsInfo.uniqueCount}</strong> unique question{duplicateQuestionsInfo.uniqueCount === 1 ? '' : 's'} 
                (removed {duplicateQuestionsInfo.duplicateCount} duplicate{duplicateQuestionsInfo.duplicateCount === 1 ? '' : 's'}).
              </p>
              {duplicateQuestionsInfo.duplicates.length > 0 && (
                <details className="mt-2">
                  <summary className="text-yellow-700 text-xs cursor-pointer hover:text-yellow-900">
                    View duplicate questions ({duplicateQuestionsInfo.duplicates.length})
                  </summary>
                  <ul className="mt-2 ml-4 text-xs text-yellow-700 space-y-1">
                    {duplicateQuestionsInfo.duplicates.slice(0, 5).map((dup, idx) => (
                      <li key={idx}>
                        Question ID {dup.questionId}: appears in {dup.banks.length} bank{dup.banks.length === 1 ? '' : 's'} ({dup.banks.join(', ')})
                      </li>
                    ))}
                    {duplicateQuestionsInfo.duplicates.length > 5 && (
                      <li className="text-yellow-600 italic">... and {duplicateQuestionsInfo.duplicates.length - 5} more</li>
                    )}
                  </ul>
                </details>
              )}
            </div>
          )}
          {questionCountError && (
            <div className="w-full mb-2 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-800 text-sm font-medium">
                <i className="fas fa-exclamation-triangle mr-2"></i>
                {questionCountError}
              </p>
            </div>
          )}
          <div className="flex gap-4">
          <Button
            type="reset"
            onClicked={() => {
              // Clear any previous cancel error
              setCancelError("");
              router.push(`/dashboard/assessment/list`);
            }}
            classList="button_gen_dark"
            id="cancelBtn"
            text="Cancel"
            tooltip="Cancel and go back to previous page"
          />
          <Button
            onClicked={() => {
              console.log("Preview button clicked");
              
              openModal(
                <AssessmentPreviewModal 
                  assessmentSlug={slug} 
                  onClose={closeModal} 
                />
              );
            }}
            classList="button_gen"
            id="previewBtn"
            text="Preview"
            tooltip="Preview how the assessment will look to the learner"
          />
          {isEdit && !isDuplicate && (
            <Button
              onClicked={handleDuplicate}
              classList="button_gen"
              id="duplicateBtn"
              text="Duplicate"
              tooltip="Create a copy of this assessment"
            />
          )}
          <Button 
            type="submit" 
            onClicked={onSaveAndUpdate} 
            classList="button_gen" 
            id="createBtn" 
            icon={<i className="far fa-save"></i>} 
            text="Save"
            tooltip="Save the assessment and all changes"
          />
          </div>
        </div>
    </div>
  );
}

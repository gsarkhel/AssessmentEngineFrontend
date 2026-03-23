"use client";

import React, { useEffect, useState, useCallback } from "react";
import Button from "@/components/Button";
import QuestionPreviewRenderer from "@/components/QuestionPreviewRenderer";
import AuditTrail from "@/components/AuditTrail";
import Input from "@/components/InputBox";
import { useModal } from "@/lib/ModalProvider";

import AddLanguageQuestion from "../../components/addLanguageQuestion";
import HeaderListOfUsedgrp from "../../components/headerListOfUsedgrp";

import { useRouter, useSearchParams } from "next/navigation";
import { createQuestionApi, getQuestionApi, updateQuestionApi, deleteQuestionApi, getQuestionAuditTrailApi } from "@/modules/question/api";
import { useAuthMethod } from "../../../hooks/useAuthMethod";
import { useSessionVisibilityHandler } from "@/hooks/useSessionVisibilityHandler";
import SessionWarningBanner from "@/components/SessionWarningBanner";
import { useFormDataPersistence } from "@/hooks/useFormDataPersistence";
import { getApiSession } from "@/app/utils/sessionHelper";
import { useResilientSession } from "@/hooks/useResilientSession";
import { useDispatch, useSelector } from "react-redux";
import { hideLoader, setBackNavigation, showLoader } from "@/store/slices/global";
import OptionsComp from "@/components/OptionsComp";
import dynamic from "next/dynamic";
const CkEditorWrapper = dynamic(() => import("@/components/CkEditorWrapper"), {
  ssr: false,
  loading: () => <div className="my-4 p-4 border border-gray-300 rounded">Loading editor...</div>
});
import { uploadGlobalMedia, deleteGlobalMedia, getMediaFileSteem } from "@/modules/global/api";
import CustomSelectDropdown from "@/components/CustomSelectDropdown";
import { getMyProfileApi } from "@/modules/user/api";

/**
 * NewQuestionAdd - Main component for creating and editing questions
 * 
 * This component handles the complete question management workflow including:
 * - Creating new questions
 * - Editing existing questions
 * - Managing question options and answers
 * - Supporting multiple languages
 * - Handling different question types
 * 
 * @param {Object} params - URL parameters containing slug and optional bankId
 */
export default function NewQuestionAdd({ params }) {
  const { slug: slugs } = React.use(params);
  const { openModal, closeModal } = useModal();

  // Extract slug and bankId from URL parameters
  const slug = slugs[0];
  const bankId = slugs?.length > 1 ? slugs[1] : null;

  // Constants
  const MAX_REFERENCE_SOURCE_LENGTH = 200; // Maximum length for reference_source field to prevent database errors
  const MAX_MEDIA_SOURCE_LENGTH = 255; // Maximum length for media_source field to prevent database errors
  const MAX_EDITOR_LENGTH = 500; // Maximum length for editor content

  // Authentication and session management
  const {
    authMethod,
    isAuthenticated,
    isLoading,
    error,
    userInfo,
    isNextAuth,
    isWorkday,
    nextAuthSession
  } = useAuthMethod();
  
  // Resilient session management
  const {
    session: resilientSession,
    isLoading: sessionLoading,
    error: sessionError,
    isOnline,
    sessionWarning: resilientSessionWarning,
    isSessionValid,
    isSessionExpiring,
    isSessionExpired,
    refreshSession: resilientRefreshSession,
    clearWarning: clearSessionWarning
  } = useResilientSession({
    enableAutoRefresh: true,
    enableWarnings: true,
    refreshThreshold: 5 * 60 * 1000, // 5 minutes
    warningThreshold: 30 * 60 * 1000 // 30 minutes
  });
  
  // API Session state
  const [apiSession, setApiSession] = useState(null);
  
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useDispatch();
  const { languages } = useSelector((state) => state?.global);

  // Use the reusable session visibility handler
  const {
    sessionWarning: visibilitySessionWarning,
    sessionStatus,
    isSessionValid: legacySessionValid,
    isSessionExpiring: legacySessionExpiring,
    isSessionExpired: legacySessionExpired,
    validateSessionForOperation,
    clearWarning: legacyClearWarning
  } = useSessionVisibilityHandler({
    refreshThreshold: 30, // Refresh when < 30 minutes left - longer sessions for form completion
    warningThreshold: 60, // Warn when < 60 minutes left - give users plenty of time
    showWarnings: true, // Show UI warnings for better user experience
    enableLogging: true
  });

  // Update apiSession whenever authentication data changes
  useEffect(() => {
    // For Workday login, use getApiSession directly (don't rely on resilientSession which only works for NextAuth)
    // For NextAuth, prioritize resilient session, fallback to original logic
    let session;
    if (isWorkday) {
      // Workday login: use getApiSession directly
      session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    } else {
      // NextAuth login: try resilient session first, then fallback
      session = resilientSession || getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    }
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo, resilientSession]);

  // Fetch current user profile to check super_admin role
  useEffect(() => {
    const fetchCurrentUserProfile = async () => {
      if (!apiSession) {
        console.log("❌ No API session available, skipping user profile fetch");
        return;
      }

      try {
        console.log("🔍 Fetching current user profile to check super_admin role");
        const userProfile = await getMyProfileApi(apiSession);
        const userData = userProfile?.user || userProfile.data;
        
        console.log("🔍 User profile data:", userData);
        
        if (userData) {
          const userRole = userData.role || userData.roles?.name;
          setCurrentUserRole(userRole);
          
          // Check if user is super_admin (only super_admin, not admin)
          const isSuperAdminUser = userRole === 'super_admin' || userRole === 'Super Admin';
          
          console.log("🔍 User role:", userRole, "Is super_admin:", isSuperAdminUser);
          setIsSuperAdmin(isSuperAdminUser);
        }
      } catch (error) {
        console.error("❌ Failed to fetch user profile:", error);
        // Default to non-admin if profile fetch fails
        setIsSuperAdmin(false);
      }
    };

    fetchCurrentUserProfile();
  }, [apiSession]);

  // Component state management
  const [questionType, setQuestionType] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState("");
  const [isEdit, setIsEdit] = useState(false);
  const [isSubmit, setIsSubmit] = useState(false);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [editorData, setEditorData] = useState("");
  const [mediaName, setMediaName] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [fileInputError, setFileInputError] = useState("");
  const [isMediaUploading, setIsMediaUploading] = useState(false);
  const [uploadingOptionId, setUploadingOptionId] = useState(null); // Track which option is uploading
  const [sessionWarning, setSessionWarning] = useState("");

  // Available question types with their configurations
  const QUESTION_TYPES = [
    { text: "Single Choice", value: "SingleChoice", minOpt: "4" },
    { text: "Multiple Choice", value: "MultipleChoice", minOpt: "4" },
    { text: "Matching", value: "Matching", minOpt: "3" },
    { text: "Ranking/Ordering", value: "Ranking", minOpt: "3" },
       // { text: "Likert Scale", value: "LikertScale", minOpt: "3" },
  ];

  // Available reference types
  const REFERENCE_TYPES = [
    { text: "Tech Document", value: "Tech Document" },
    { text: "Online Course", value: "Online Course" },
    { text: "Learning Objective", value: "Learning Objective" },
    { text: "Project / Case Study", value: "Project / Case Study" },
    { text: "Knowledge Article", value: "Knowledge Article" },
    { text: "Workshop / Training Session", value: "Workshop / Training Session" },
   
  ];

  const [notificationMsg, setNotificationMsg] = useState("");
  const [notificationShow, setNotificationShow] = useState(false);
  // Main question data structure
  const [questionData, setQuestionData] = useState({
    language: "en",
    title: "",
    type: "SingleChoice",
    answer: [],
    options: {
      choices: [],
      max: "",
      labelLeft: "",
      labelRight: "",
      // For Matching type, enforce per-column content type
      // columnTypes: { A: 'text' | 'image', B: 'text' | 'image' }
      columnTypes: { A: "text", B: "text" },
    },
    media_url: "",
    media_type: "",
    media_source: "",
    reference_type: "Tech Document",
    reference_source: "",
    tags: "",
    translated: [],
  });

  // Form validation state
  const [validFields, setValidFields] = useState({
    title: false,
    options: false,
    type: false,
    answer: [],
  });

  
  // Audit trail state
  const [auditTrailData, setAuditTrailData] = useState([]);
  
  // User role state for audit trail visibility
  const [currentUserRole, setCurrentUserRole] = useState(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  


  // Memoized callback for updating translated data
  const handleTranslatedDataUpdate = useCallback((index, data) => {
    if (!data) {
      console.warn('handleTranslatedDataUpdate called with null/undefined data');
      return;
    }
    
    setQuestionData((prev) => {
      // Ensure translated array exists
      const currentTranslated = prev.translated || [];
      
      // Validate index
      if (index < 0 || index >= currentTranslated.length) {
        console.warn(`Invalid index ${index} for translated array of length ${currentTranslated.length}`);
        return prev;
      }
      
      // Check if the data has actually changed to prevent unnecessary updates
      // Use deep comparison of key properties instead of JSON.stringify
      const currentItem = currentTranslated[index];
      
      // First check: if data object is empty or has no meaningful changes, skip update
      const dataKeys = Object.keys(data).filter(key => data[key] !== undefined);
      if (dataKeys.length === 0) {
        return prev;
      }
      
      let hasChanges = false;
      
      // Compare key properties that might change
      const keysToCheck = ['title', 'answer', 'options', 'media_url', 'media_type', 'tags', 'media_source', 'reference_type', 'reference_source'];
      for (const key of keysToCheck) {
        if (data.hasOwnProperty(key) && data[key] !== undefined) {
          const currentValue = currentItem[key];
          const newValue = data[key];
          
          // If values are the same reference, skip
          if (currentValue === newValue) {
            continue;
          }
          
          // Deep comparison for objects/arrays (but avoid comparing function references)
          if (typeof currentValue === 'object' && typeof newValue === 'object' && currentValue !== null && newValue !== null) {
            try {
              // For options, compare choices specifically
              if (key === 'options' && currentValue.choices && newValue.choices) {
                const currentChoicesStr = JSON.stringify(currentValue.choices);
                const newChoicesStr = JSON.stringify(newValue.choices);
                if (currentChoicesStr !== newChoicesStr) {
                  hasChanges = true;
                  break;
                }
              } else {
                const currentStr = JSON.stringify(currentValue);
                const newStr = JSON.stringify(newValue);
                if (currentStr !== newStr) {
                  hasChanges = true;
                  break;
                }
              }
            } catch (e) {
              // If JSON.stringify fails, assume change to be safe
              hasChanges = true;
              break;
            }
          } else if (currentValue !== newValue) {
            hasChanges = true;
            break;
          }
        }
      }
      
      if (!hasChanges) {
        // No actual changes, return previous state to prevent re-render
        return prev;
      }
      
      // Create new translated array with updated data
      const updated = currentTranslated.map((item, i) => {
        if (i === index) {
          const updatedItem = { ...item, ...data };
          
          // Update matchValue for matching questions in translated data
          if (prev.type === "Matching" && updatedItem.options?.choices) {
            if (updatedItem.options.choices.length > 0) {
              // Get all Column A and Column B choices separately
              const columnAChoices = updatedItem.options.choices.filter(c => c.column === "A").sort((a, b) => {
                // Sort by their original position in the array
                return updatedItem.options.choices.indexOf(a) - updatedItem.options.choices.indexOf(b);
              });
              const columnBChoices = updatedItem.options.choices.filter(c => c.column === "B").sort((a, b) => {
                // Sort by their original position in the array
                return updatedItem.options.choices.indexOf(a) - updatedItem.options.choices.indexOf(b);
              });
              
              // Update matchValue for each choice
              updatedItem.options.choices.forEach((choice) => {
                if (choice.column === "A") {
                  // Find the position of this A choice among all A choices
                  const aIndex = columnAChoices.indexOf(choice);
                  // Get the corresponding B choice at the same position
                  if (aIndex >= 0 && columnBChoices[aIndex]) {
                    choice.matchValue = columnBChoices[aIndex].label || "";
                  } else {
                    // If no corresponding B choice, set empty string
                    choice.matchValue = "";
                  }
                } else if (choice.column === "B") {
                  // Find the position of this B choice among all B choices
                  const bIndex = columnBChoices.indexOf(choice);
                  // Get the corresponding A choice at the same position
                  if (bIndex >= 0 && columnAChoices[bIndex]) {
                    choice.matchValue = columnAChoices[bIndex].label || "";
                  } else {
                    // If no corresponding A choice, set empty string
                    choice.matchValue = "";
                  }
                }
              });
            }
          }
          
          return updatedItem;
        }
        return item;
      });
      
      const newState = { 
        ...prev, 
        translated: updated 
      };
      
      return newState;
    });
  }, []);

  // Monitor session status and warn users about potential expiry
  // Enhanced with resilient session management
  useEffect(() => {
    // For Workday login, don't use resilient session warnings (they only work for NextAuth)
    if (isWorkday) {
      // For Workday, check if we have a valid session
      const workdaySession = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
      if (!workdaySession || !userInfo) {
        setSessionWarning('Session Error: Session has expired');
      } else {
        setSessionWarning('');
      }
    } else {
      // For NextAuth, use resilient session warning if available
      if (resilientSessionWarning) {
        setSessionWarning(`Session Warning: ${resilientSessionWarning.minutesLeft} minutes remaining`);
      } else if (isSessionExpired) {
        setSessionWarning('Your session has expired. Please refresh the page to continue.');
      } else {
        setSessionWarning('');
      }
    }
  }, [resilientSessionWarning, isSessionExpired, isWorkday, nextAuthSession, userInfo]);

  // Handle network status changes
  useEffect(() => {
    if (!isOnline) {
      setSessionWarning('Network connection lost. Your work is being saved locally.');
    }
  }, [isOnline]);

  // Enhanced form data persistence with automatic save/restore
  const { saveFormData, restoreFormData, clearSavedData, forceSave } = useFormDataPersistence(
    `question_form_${slugs?.[0] || 'new'}`, // Unique form ID
    { questionData, editorData }, // Form data to persist
    (restoredData) => {
      // Callback when data is restored
      if (restoredData.questionData) {
        setQuestionData(restoredData.questionData);
      }
      if (restoredData.editorData) {
        setEditorData(restoredData.editorData);
      }
    },
    {
      autoSave: true,
      saveInterval: 30000, // Save every 30 seconds
      enableRestore: true,
      enableLogging: true
    }
  );

  // Legacy sessionStorage backup (kept for compatibility)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const saveState = () => {
      try {
        const stateToSave = {
          questionData,
          editorData,
          timestamp: Date.now()
        };
        // Save state silently
        if (typeof window !== 'undefined' && window.sessionStorage) {
          sessionStorage.setItem('questionFormState', JSON.stringify(stateToSave));
        }
      } catch (error) {
        console.warn('Failed to save question form state:', error);
      }
    };

    // Save state when component unmounts or when data changes
    const handleBeforeUnload = (event) => {
      // Check if there are unsaved changes
      const hasUnsavedChanges = editorData.trim() !== '' || 
        (questionData.translated && questionData.translated.some(t => t.title && t.title.trim() !== ''));
      
      if (hasUnsavedChanges) {
        // Show warning to user
        event.preventDefault();
        event.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
        return 'You have unsaved changes. Are you sure you want to leave?';
      }
      
      saveState();
      forceSave(); // Also save to enhanced persistence
    };

    // Save state periodically and on unmount
    const intervalId = setInterval(saveState, 10000); // Save every 10 seconds to reduce performance impact
    
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', handleBeforeUnload);
    }
    
    return () => {
      clearInterval(intervalId);
      if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', handleBeforeUnload);
      }
      saveState(); // Final save on unmount
      forceSave(); // Also save to enhanced persistence
    };
  }, [questionData, editorData, forceSave]);

  // Track translated array changes for debugging (only when needed)
  useEffect(() => {
    // Only log when translated array length changes significantly
    const translatedCount = questionData.translated?.length || 0;
    if (translatedCount > 0) {
      console.log('Translated languages:', translatedCount);
    }
  }, [questionData.translated?.length]);

  // Restore state from sessionStorage on mount
  useEffect(() => {
    try {
      const savedState = sessionStorage.getItem('questionFormState');
      if (savedState) {
        const parsedState = JSON.parse(savedState);
        const timeDiff = Date.now() - parsedState.timestamp;
        
        // Only restore if the saved state is less than 1 hour old
        if (timeDiff < 3600000) {
          if (parsedState.questionData) {
            setQuestionData(parsedState.questionData);
          }
          if (parsedState.editorData) {
            setEditorData(parsedState.editorData);
          }
        } else {
          // Clear old state
          sessionStorage.removeItem('questionFormState');
        }
      }
    } catch (error) {
      console.warn('Failed to restore question form state:', error);
      sessionStorage.removeItem('questionFormState');
    }
  }, []);

  /**
   * Initialize component based on URL parameters
   * Sets up edit mode and fetches existing question data if editing
   */
  useEffect(() => {
    // Check for bankDetails in the query parameter (URL)
    const bankDetailsParam = searchParams?.get("bankDetails");
    console.log("bankDetailsParam", bankDetailsParam);
    
    if (bankDetailsParam && bankDetailsParam.trim() !== "") {
      // Example bankDetails = "33/test-bank-3" (URLSearchParams.get() automatically decodes %2F to /)
      const parts = bankDetailsParam.split("/");
      const bankId = parts[0]?.trim();
      const bankSlug = parts[1]?.trim();
      
      console.log("bankId:", bankId, "bankSlug:", bankSlug);
      
      if (bankId && bankSlug) {
        dispatch(setBackNavigation({
          label: "Back to Question Bank",
          isBackEnable: true,
          navigationPath: `/dashboard/questions/list/${bankId}/${bankSlug}`,
        }));
      } else {
        // If format is invalid, still show "Back to Question Bank" but go to list
        dispatch(setBackNavigation({
          label: "Back to Question Bank",
          isBackEnable: true,
          navigationPath: `/dashboard/questions/list`,
        }));
      }
    } else {
      dispatch(setBackNavigation({
        label: "Back to Question List",
        isBackEnable: true,
        navigationPath: "/dashboard/questions/list"
      }));
    }


    if (slug === "create") {
      setIsEdit(false);
      // Clear any old data when creating new question
      setQuestionData({
        language: "en",
        title: "",
        type: "SingleChoice",
        answer: [],
        options: {
          choices: [],
          max: "",
          labelLeft: "",
          labelRight: "",
          columnTypes: { A: "text", B: "text" },
        },
        media_url: "",
        media_type: "",
        media_source: "",
        reference_type: "Tech Document",
        reference_source: "",
        tags: "",
        translated: [],
      });
      setEditorData("");
      // Clear any saved sessionStorage data for new questions
      try {
        sessionStorage.removeItem('questionFormState');
      } catch (error) {
        console.warn('Failed to clear sessionStorage for new question:', error);
      }
    } else {
      setIsEdit(true);
      if (apiSession) {
        getQuestionData();
      }
    }
  }, [apiSession, slug, searchParams]);

  /**
   * Fetch audit trail data for the question
   * @param {string} questionSlug - The question slug to fetch audit trail for
   */
  const getAuditTrailData = async (questionSlug) => {
    try {
      const res = await getQuestionAuditTrailApi(apiSession, questionSlug);
      setAuditTrailData(res.data || []);
    } catch (error) {
      console.error("Error fetching audit trail data:", error);
      setAuditTrailData([]);
    }
  };

  /**
   * Fetch existing question data for editing
   * Handles API call and data transformation
   */
  const getQuestionData = async () => {
    dispatch(showLoader());
    try {
      const res = await getQuestionApi(apiSession, slug);
      let qData = { ...res.data, options: res.data?.options };
      
      // Convert MultipleChoice to SingleChoice if multiple is false
      if (res.data?.options?.isMultiple === false && res.data.type === "MultipleChoice") {
        qData.type = "SingleChoice";
      }
      
      // Ensure isMultiple is set correctly for SingleChoice questions
      // SingleChoice should always have multiple: false
      if (qData.type === "SingleChoice") {
        qData.options = {
          ...qData.options,
          isMultiple: false,
        };
      }
      
      // For Matching type, ensure column value is set from data
      if (qData.type === "Matching" && res.data?.options?.column) {
        qData.options = {
          ...qData.options,
          column: res.data.options.column,
          columnTypes: res.data?.options?.columnTypes || { A: "text", B: "text" },
        };
      }
      // Ensure columnTypes defaults for Matching even if no column header present
      if (qData.type === "Matching") {
        qData.options = {
          ...qData.options,
          columnTypes: qData.options?.columnTypes || { A: "text", B: "text" },
        };
        
        // Initialize matchValue for existing matching questions
        if (qData.options.choices) {
          if (qData.options.choices.length > 0) {
            // Get all Column A and Column B choices separately
            const columnAChoices = qData.options.choices.filter(c => c.column === "A").sort((a, b) => {
              // Sort by their original position in the array
              return qData.options.choices.indexOf(a) - qData.options.choices.indexOf(b);
            });
            const columnBChoices = qData.options.choices.filter(c => c.column === "B").sort((a, b) => {
              // Sort by their original position in the array
              return qData.options.choices.indexOf(a) - qData.options.choices.indexOf(b);
            });
            
            // Update matchValue for each choice
            qData.options.choices.forEach((choice) => {
              if (choice.column === "A") {
                // Find the position of this A choice among all A choices
                const aIndex = columnAChoices.indexOf(choice);
                // Get the corresponding B choice at the same position
                if (aIndex >= 0 && columnBChoices[aIndex]) {
                  choice.matchValue = columnBChoices[aIndex].label || "";
                } else {
                  // If no corresponding B choice, set empty string
                  choice.matchValue = "";
                }
              } else if (choice.column === "B") {
                // Find the position of this B choice among all B choices
                const bIndex = columnBChoices.indexOf(choice);
                // Get the corresponding A choice at the same position
                if (bIndex >= 0 && columnAChoices[bIndex]) {
                  choice.matchValue = columnAChoices[bIndex].label || "";
                } else {
                  // If no corresponding A choice, set empty string
                  choice.matchValue = "";
                }
              }
            });
          }
        }
      }
      
      // Initialize answer array for Ranking questions if empty or missing
      if (qData.type === "Ranking" && qData.options?.choices) {
        if (!qData.answer || !Array.isArray(qData.answer) || qData.answer.length === 0) {
          // Initialize answer as sequence of indices [0, 1, 2, ...]
          qData.answer = qData.options.choices.map((_, index) => index);
        }
      }
      
      // Initialize answer array for Ranking questions in translated versions
      if (qData.type === "Ranking" && qData.translated?.length > 0) {
        qData.translated = qData.translated.map((trans) => {
          if (trans.options?.choices && (!trans.answer || !Array.isArray(trans.answer) || trans.answer.length === 0)) {
            return {
              ...trans,
              answer: trans.options.choices.map((_, index) => index)
            };
          }
          return trans;
        });
      }
      
      // Ensure isMultiple is set correctly for SingleChoice questions in translated versions
      if (qData.type === "SingleChoice" && qData.translated?.length > 0) {
        qData.translated = qData.translated.map((trans) => {
          return {
            ...trans,
            options: {
              ...trans.options,
              isMultiple: false,
            },
          };
        });
      }
      
      setQuestionData(qData);
      setEditorData(qData.title);

      // Fetch audit trail data for edit mode
      await getAuditTrailData(slug);

      const getMediaFile = async (media_url, id='mediainput') => {
        const blob = await getMediaFileSteem(apiSession, media_url);
    
        // 👇 Create File from blob
        const file = new File([blob], media_url.split("/").pop(), {
          type: blob.type || "application/octet-stream",
          lastModified: Date.now(),
        });
    
        //setMediaFile(file); // store in state (optional)
        setPreviewUrl(getMainPreviewUrl(media_url));
    
        // 👇 Assign to file input
        if (typeof document === 'undefined') return;
        const fileInput = document.querySelector("#"+ id);
    // console.log(mediaInput, media_url)
    console.log(id, fileInput, "fileInput")
        if (fileInput) {
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(file);
          fileInput.files = dataTransfer.files;
        }
      };
      // Helper to set file input from media_url
     
      // For main question
      if (qData.media_url) {
        getMediaFile(qData.media_url, "mediainput");
      }
      // For translated questions
      if (qData.translated?.length > 0) {
        qData.translated.forEach((trans, idx) => {
          if (trans.media_url) {
            getMediaFile(trans.media_url, `mediaInput_trans_${idx}`);
          }
        });
      }
    } catch (error) {
      console.error("Error fetching question data:", error);
    } finally {
      dispatch(hideLoader());
    }
  };

  /**
   * Handle input changes for form fields
   * Manages different input types including question type changes
   * @param {Event} e - Input change event
   */
  const handleInputChange = (e) => {
    // console.log("e ", e);
    // Add null check for e.target to prevent destructuring error
    if (!e || !e.target) {
      console.warn('handleInputChange called without valid event object');
      return;
    }

    const { name, value } = e.target;
    setIsSubmit(false);

    if (name === "type") {
      // Handle question type changes
      // Set isMultiple to true if value is "MultipleChoice", otherwise false
      const isMultiple = value === "MultipleChoice" ? true : false;
      setQuestionType(value);

      console.log("isMultiple ", isMultiple)
      setQuestionData((prev) => {
        // Reset all answers and is_correct flags when type changes
        const resetChoices = prev.options.choices.map(choice => ({
          ...choice,
          is_correct: false
        }));

        // Initialize answer array based on question type
        let initializedAnswer = [];
        if (value === "Ranking" && resetChoices.length > 0) {
          // For Ranking, answer should be array of indices in sequence [0, 1, 2, ...]
          initializedAnswer = resetChoices.map((_, index) => index);
        }

        // Reset translated versions as well
        const resetTranslated = prev.translated?.map(t => {
          const resetTranslatedChoices = value === "Matching"
            ? t.options.choices.map((choice, index) => ({
                ...choice,
                is_correct: false,
                column: index % 2 === 0 ? "A" : "B" // Assign alternating columns
              }))
            : t.options.choices.map(choice => ({
                ...choice,
                is_correct: false
              }));
          
          // Initialize answer for Ranking questions in translated versions
          let translatedAnswer = [];
          if (value === "Ranking" && resetTranslatedChoices.length > 0) {
            translatedAnswer = resetTranslatedChoices.map((_, index) => index);
          }
          
          return {
            ...t,
            answer: translatedAnswer,
            options: {
              ...t.options,
              choices: resetTranslatedChoices
            }
          };
        }) || [];

        return {
          ...prev,
          [name]: value,
          answer: initializedAnswer, // Initialize answer array based on type
          options: {
            ...prev.options,
            multiple: isMultiple,
            choices: value === "Matching" 
              ? resetChoices.map((choice, index) => ({
                  ...choice,
                  column: index % 2 === 0 ? "A" : "B" // Assign alternating columns
                }))
              : resetChoices,
            ...(value === "Matching"
              ? { columnTypes: prev.options?.columnTypes || { A: "text", B: "text" } }
              : {}),
          },
          translated: resetTranslated,
        };
      });
    } else if (name === "scaleMax" || name === "scaleLabelLeft" || name === "scaleLabelRight") {
      // Handle Likert Scale specific inputs
      const scaleProperty = name === "scaleMax" ? "max" : name === "scaleLabelLeft" ? "labelLeft" : "labelRight";
      setQuestionData((prev) => ({
        ...prev,
        options: {
          ...prev.options,
          [scaleProperty]: name === "scaleMax" ? parseInt(value) || 5 : value,
        },
      }));
    } else if (name === "media_source" || name === "reference_type" || name === "reference_source") {
      // Handle new media and reference fields
      setQuestionData((prev) => ({
        ...prev,
        [name]: value,
      }));
    } else {
      // Handle other form inputs
      if (questionType === "Matching" && name === "columnsHeader") {
        setQuestionData((prev) => ({
          ...prev,
          [name]: value,
          options: {
            ...prev.options,
            column: value,
          },
        }));
      } else {
        setQuestionData((prev) => ({
          ...prev,
          [name]: value,
        }));
      }
    }
  };






  /**
   * Handle upload of image
   * @param {File} file - Image file to upload
   */
  const handleImageUpload = async (file) => {
    setIsMediaUploading(true);
    setFileInputError(""); // Clear any previous errors
    
    // Determine media type from file type
    const isImage = file.type === "image/jpeg" || file.type === "image/png";
    const isVideo = file.type === "video/mp4";
    
    try {
      const formData = new FormData();
      formData.append("media", file);
      const uploadedMedia = await uploadGlobalMedia(apiSession, formData);
      if (uploadedMedia.success) {
        setMediaName(file.name);
        // Determine media type from file type (fallback to API response if needed)
        const detectedMediaType = isImage ? "image" : isVideo ? "video" : uploadedMedia.mediaType || "image";
        
        setQuestionData((prev) => ({
          ...prev,
          media_type: detectedMediaType,
          media_url: uploadedMedia.filename,
        }));
        setPreviewUrl(getMainPreviewUrl(uploadedMedia.filename));
      } else {
        throw new Error(uploadedMedia.error || "Upload failed");
      }
    } catch (error) {
      const errorMessage = error?.response?.data?.message ||
        error?.message ||
        "Media upload failed. Please try again.";
      
      setFileInputError(errorMessage);
      setPreviewUrl("");
      setMediaName("");
      
      // Clear file input on error
      if (typeof document === 'undefined') return;
      const fileInput = document.getElementById("mediainput");
      if (fileInput) {
        fileInput.value = '';
      }
      
      // Auto-hide error message after 5 seconds
      setTimeout(() => {
        setFileInputError("");
      }, 5000);
    } finally {
      setIsMediaUploading(false);
    }
  };

  /**
   * Handle file upload for question media
   * @param {Event} e - File input change event
   */
  const handleFileChange = async (e) => {
    setFileInputError(""); // Clear previous error
    
    if (!e || !e.target) return;
    
    const file = e.target.files && e.target.files[0];
    
    // Check if file input is empty but there's media data (user might have cleared it)
    if (!file && (e.target.value === '' || !e.target.files || e.target.files.length === 0)) {
      // If file input is cleared and we have media data, clear the media data too
      if (questionData?.media_url || mediaName) {
        setPreviewUrl("");
        setFileInputError("");
        setMediaName("");
        setQuestionData((prev) => ({
          ...prev,
          media_url: "",
          media_type: "",
        }));
      }
      return;
    }
    
    if (file) {
      const allowedTypes = ["image/jpeg", "image/png", "video/mp4"];
      const isImage = file.type === "image/jpeg" || file.type === "image/png";
      const isVideo = file.type === "video/mp4";
      
      setPreviewUrl("");

      // Type check
      if (!allowedTypes.includes(file.type)) {
        const errorMsg = "Only JPG, PNG, or MP4 files are allowed.";
        setFileInputError(errorMsg);
        
        // Clear file input on validation error
        if (typeof document === 'undefined') return;
        const fileInput = document.getElementById("mediainput");
        if (fileInput) {
          fileInput.value = '';
        }
        
        // Auto-hide error message after 5 seconds
        setTimeout(() => {
          setFileInputError("");
        }, 5000);
        return;
      }
      
      // For images, upload directly without validation
      if (isImage) {
        await handleImageUpload(file);
        return;
      }
      
      // For video (mp4), let API handle size validation and show error if too large
      if (isVideo) {
        setIsMediaUploading(true);
        try {
          const formData = new FormData();
          formData.append("media", file);
          const uploadedMedia = await uploadGlobalMedia(apiSession, formData);
          if (uploadedMedia.success) {
            setMediaName(file.name);
            // Determine media type from file type (fallback to API response if needed)
            const detectedMediaType = isImage ? "image" : isVideo ? "video" : uploadedMedia.mediaType || "video";
            
            setQuestionData((prev) => ({
              ...prev,
              media_type: detectedMediaType,
              media_url: uploadedMedia.filename,
            }));
            setPreviewUrl(getMainPreviewUrl(uploadedMedia.filename));
          } else {
            throw new Error(uploadedMedia.error || "Upload failed");
          }
        } catch (error) {
          console.error("Video upload error details:", error);
          const errorMessage = error?.response?.data?.message ||
            error?.response?.data?.error ||
            error?.message ||
            "Media upload failed. Please try again.";
          
          setFileInputError(errorMessage);
          setPreviewUrl("");
          setMediaName("");
          
          // Clear file input on error
          if (typeof document === 'undefined') return;
          const fileInput = document.getElementById("mediainput");
          if (fileInput) {
            fileInput.value = '';
          }
          
          // Auto-hide error message after 5 seconds
          setTimeout(() => {
            setFileInputError("");
          }, 5000);
        } finally {
          setIsMediaUploading(false);
        }
      }
    }
  };

  // Replace the placeholder handleOptionMediaChange with a real implementation
  const handleOptionMediaChange = async (id, field, file, setOptionFileError, setOptionPreviewUrl) => {
    setOptionFileError("");
    setOptionPreviewUrl("");

    if (!file) {
      return;
    }
    // For Matching type, enforce columnTypes
    if (questionData.type === "Matching") {
      const optionColumn = questionData?.options?.choices?.[id]?.column;
      const columnType = questionData?.options?.columnTypes?.[optionColumn];
      if (optionColumn && columnType === "text") {
        setOptionFileError(`Column ${optionColumn} is configured for Text only.`);
        return;
      }
    }
    const allowedTypes = ["image/jpeg", "image/png", "video/mp4"];
    const isImage = file.type === "image/jpeg" || file.type === "image/png";
    const isVideo = file.type === "video/mp4";
    
    // Type check
    if (!allowedTypes.includes(file.type)) {
      setOptionFileError("Only JPG, PNG, or MP4 files are allowed.");
      return;
    }
    
    // Set uploading state for this option
    setUploadingOptionId(id);
    
    // For images, upload directly without validation
    if (isImage) {
      try {
        const formData = new FormData();
        formData.append("media", file);
        const uploadedMedia = await uploadGlobalMedia(apiSession, formData);
        if (uploadedMedia.success) {
          // Determine media type from file type (fallback to API response if needed)
          const detectedMediaType = isImage ? "image" : isVideo ? "video" : uploadedMedia.mediaType || "image";
          
          setQuestionData((prev) => {
            const updatedChoices = [...prev.options.choices];
            updatedChoices[id] = {
              ...updatedChoices[id],
              media_type: detectedMediaType,
              media_url: uploadedMedia.filename,
            };
            setOptionPreviewUrl(getMainPreviewUrl(uploadedMedia.filename));

            return {
              ...prev,
              options: {
                ...prev.options,
                choices: updatedChoices,
              },
            };
          });
        } else {
          throw new Error(uploadedMedia.error || "Upload failed");
        }
      } catch (error) {
        setOptionFileError(
          error?.response?.data?.message ||
          error?.message ||
          "Media upload failed. Please try again."
        );
      } finally {
        // Clear uploading state
        setUploadingOptionId(null);
      }
      return;
    }
    
    // For video (mp4), let API handle size validation and show error if too large
    if (isVideo) {
      try {
        const formData = new FormData();
        formData.append("media", file);
        const uploadedMedia = await uploadGlobalMedia(apiSession, formData);
        if (uploadedMedia.success) {
          // Determine media type from file type (fallback to API response if needed)
          const detectedMediaType = isImage ? "image" : isVideo ? "video" : uploadedMedia.mediaType || "video";
          
          setQuestionData((prev) => {
            const updatedChoices = [...prev.options.choices];
            updatedChoices[id] = {
              ...updatedChoices[id],
              media_type: detectedMediaType,
              media_url: uploadedMedia.filename,
            };
            return {
              ...prev,
              options: {
                ...prev.options,
                choices: updatedChoices,
              },
            };
          });
          setOptionPreviewUrl(getMainPreviewUrl(uploadedMedia.filename));
        } else {
          throw new Error(uploadedMedia.error || "Upload failed");
        }
      } catch (error) {
        setOptionFileError(
          error?.response?.data?.message ||
          error?.response?.data?.error ||
          error?.message ||
          "Media upload failed. Please try again."
        );
      } finally {
        // Clear uploading state
        setUploadingOptionId(null);
      }
    }
  };
  const deleteMedia = async () => {
    if (questionData.media_url) {
      try {
        const result = await deleteGlobalMedia(apiSession, questionData.media_url);
        
        if (result.success) {
          setQuestionData((prev) => ({
            ...prev,
            media_url: "",
            media_type: "",
          }));
          setMediaName("");
          setPreviewUrl(""); // Clear preview on deletion
          // Clear file input value
          if (typeof document === 'undefined') return;
          const fileInput = document.getElementById("mediainput");
          if (fileInput) fileInput.value = "";
          // Show success notification
              // setNotificationMsg("Media deleted successfully!");
              // setNotificationShow(true);
          setTimeout(() => setNotificationShow(false), 3000);
        } else {
          throw new Error(result.error || "Delete failed");
        }
      } catch (error) {
        console.error("Error deleting media:", error);
        // setNotificationMsg(
        //   error?.response?.data?.message ||
        //   error?.message ||
        //   "Failed to delete media. Please try again."
        // );
        // setNotificationShow(true);
        setTimeout(() => setNotificationShow(false), 5000);
      }
    } else {
      // If no media_url, just clear the state
      setQuestionData((prev) => ({
        ...prev,
        media_url: "",
        media_type: "",
      }));
      setMediaName("");
      setPreviewUrl(""); // Clear preview if no media
      // Clear file input value
      if (typeof document === 'undefined') return;
      const fileInput = document.getElementById("mediainput");
      if (fileInput) fileInput.value = "";
    }
  };
  /**
   * Handle option changes (label, correctness, media)
   * Manages single choice vs multiple choice logic
   * @param {number} index - Option index
   * @param {string} field - Field to update
   * @param {any} value - New value
   */
  const handleOptionChange = (index, field, value) => {
    setIsSubmit(false);
    // Do not update columnsHeader when updating options
    if (questionData.type === "Matching" && field === "column") {
      setQuestionData((prev) => {
        const updatedChoices = [...prev.options.choices];
        updatedChoices[index] = {
          ...updatedChoices[index],
          [field]: value,
        };

        // Update matchValue for matching questions
        if (questionData.type === "Matching") {
          if (updatedChoices.length > 0) {
            // Get all Column A and Column B choices separately
            const columnAChoices = updatedChoices.filter(c => c.column === "A").sort((a, b) => {
              // Sort by their original position in the array
              return updatedChoices.indexOf(a) - updatedChoices.indexOf(b);
            });
            const columnBChoices = updatedChoices.filter(c => c.column === "B").sort((a, b) => {
              // Sort by their original position in the array
              return updatedChoices.indexOf(a) - updatedChoices.indexOf(b);
            });
            
            // Update matchValue for each choice
            updatedChoices.forEach((choice) => {
              if (choice.column === "A") {
                // Find the position of this A choice among all A choices
                const aIndex = columnAChoices.indexOf(choice);
                // Get the corresponding B choice at the same position
                if (aIndex >= 0 && columnBChoices[aIndex]) {
                  choice.matchValue = columnBChoices[aIndex].label || "";
                } else {
                  // If no corresponding B choice, set empty string
                  choice.matchValue = "";
                }
              } else if (choice.column === "B") {
                // Find the position of this B choice among all B choices
                const bIndex = columnBChoices.indexOf(choice);
                // Get the corresponding A choice at the same position
                if (bIndex >= 0 && columnAChoices[bIndex]) {
                  choice.matchValue = columnAChoices[bIndex].label || "";
                } else {
                  // If no corresponding A choice, set empty string
                  choice.matchValue = "";
                }
              }
            });
          }
        }

        // Build answer as array of objects: [{ index, column }]
        const updatedAnswer = updatedChoices
          .map((choice, i) => choice.column ? { index: i, column: choice.column } : null)
          .filter(Boolean);

        return {
          ...prev,
          options: {
            ...prev.options,
            choices: updatedChoices,
            // Do NOT update columnsHeader/column header here
          },
          answer: updatedAnswer,
        };
      });
      return;
    }

    // Special handling for Matching type: update answer as an object mapping index to column value
    if (questionData.type === "Matching") {
      setQuestionData((prev) => {
        // Enforce per-column content type: block label changes in image-only columns
        if (field === "label") {
          const currentColumn = prev?.options?.choices?.[index]?.column;
          const colType = prev?.options?.columnTypes?.[currentColumn];
          if (currentColumn && colType === "image") {
            console.warn(`Label input is disabled for image-only Column ${currentColumn}`);
            return prev;
          }
        }
        const updatedChoices = [...prev.options.choices];
        updatedChoices[index] = {
          ...updatedChoices[index],
          [field]: value,
        };

        // Update matchValue for matching questions
        if (updatedChoices.length > 0) {
          // Get all Column A and Column B choices separately
          const columnAChoices = updatedChoices.filter(c => c.column === "A").sort((a, b) => {
            // Sort by their original position in the array
            return updatedChoices.indexOf(a) - updatedChoices.indexOf(b);
          });
          const columnBChoices = updatedChoices.filter(c => c.column === "B").sort((a, b) => {
            // Sort by their original position in the array
            return updatedChoices.indexOf(a) - updatedChoices.indexOf(b);
          });
          
          // Update matchValue for each choice
          updatedChoices.forEach((choice) => {
            if (choice.column === "A") {
              // Find the position of this A choice among all A choices
              const aIndex = columnAChoices.indexOf(choice);
              // Get the corresponding B choice at the same position
              if (aIndex >= 0 && columnBChoices[aIndex]) {
                choice.matchValue = columnBChoices[aIndex].label || "";
              } else {
                // If no corresponding B choice, set empty string
                choice.matchValue = "";
              }
            } else if (choice.column === "B") {
              // Find the position of this B choice among all B choices
              const bIndex = columnBChoices.indexOf(choice);
              // Get the corresponding A choice at the same position
              if (bIndex >= 0 && columnAChoices[bIndex]) {
                choice.matchValue = columnAChoices[bIndex].label || "";
              } else {
                // If no corresponding A choice, set empty string
                choice.matchValue = "";
              }
            }
          });
        }

        // If the field being updated is 'column', update the column value in options as well
        let updatedOptions = { ...prev.options, choices: updatedChoices, required: true };
        if (field === "column") {
          updatedOptions.column = value;
        }

        // Build answer object: { [index]: column }
        const updatedAnswer = {};
        updatedChoices.forEach((choice, i) => {
          if (choice.column) {
            updatedAnswer[i] = choice.column;
          }
        });

        return {
          ...prev,
          options: updatedOptions,
          answer: updatedAnswer,
        };
      });
      return;
    }

    setQuestionData((prev) => {
      const updatedChoices = [...prev.options.choices];
      updatedChoices[index] = {
        ...updatedChoices[index],
        [field]: value,
      };

      let updatedAnswers = Array.isArray(prev.answer) ? [...prev.answer] : [];

      if (field === "is_correct") {
        // Handle SingleChoice logic - only one option can be selected
        if ((prev.type === "SingleChoice" || prev.type === "TrueFalse" || prev.type === "Dropdown") && value) {
          // If this is a SingleChoice question and we're checking a box,
          // uncheck all other options and set only this one as correct
          updatedChoices.forEach((choice, i) => {
            if (i !== index) {
              choice.is_correct = false;
            }
          });
          updatedAnswers = [index]; // Only this option is correct
        } else {
          // Handle MultipleChoice logic (existing behavior)
          if (value) {
            if (!updatedAnswers.includes(index)) updatedAnswers.push(index);
          } else {
            updatedAnswers = updatedAnswers.filter((i) => i !== index);
          }
        }
      } else if (prev.type === "Ranking" && (field === "order" || field === "correctRank")) {
        // For Ranking questions, when order/correctRank changes, update answer array to reflect new sequence
        const sortedIndices = updatedChoices
          .map((choice, i) => ({
            index: i,
            order: choice.order ?? choice.correctRank ?? i,
            choice: choice
          }))
          .sort((a, b) => a.order - b.order)
          .map(item => item.index);
        
        updatedAnswers = sortedIndices;
      } else {
        // For non-is_correct field changes, ensure answer array is synced with current states
        // This ensures that when options are modified in edit mode, the answer array reflects the current state
        if (prev.type === "Ranking") {
          // For Ranking questions, answer array should reflect the current sequence
          // Sort options by order/correctRank if available, otherwise use current array order
          const sortedIndices = updatedChoices
            .map((choice, i) => ({
              index: i,
              order: choice.order ?? choice.correctRank ?? i,
              choice: choice
            }))
            .sort((a, b) => a.order - b.order)
            .map(item => item.index);
          
          // Update answer array to reflect the sorted sequence
          updatedAnswers = sortedIndices;
        } else if (prev.type === "SingleChoice" || prev.type === "TrueFalse" || prev.type === "Dropdown") {
          // For SingleChoice, find the first (and should be only) correct answer
          const correctIndex = updatedChoices.findIndex((choice) => choice.is_correct);
          updatedAnswers = correctIndex !== -1 ? [correctIndex] : [];
        } else {
          // For MultipleChoice, get all correct answers
          updatedAnswers = updatedChoices
            .map((choice, i) => choice.is_correct ? i : null)
            .filter((i) => i !== null);
        }
      }

      // Update is_correct in translated versions
      const updatedTranslated = prev.translated?.map((t) => {
        const updatedTranslatedChoices = [...t.options.choices];

        if (field === "is_correct") {
          if ((prev.type === "SingleChoice" || prev.type === "TrueFalse" || prev.type === "Dropdown") && value) {
            // Apply same SingleChoice logic to translations
            updatedTranslatedChoices.forEach((choice, i) => {
              choice.is_correct = i === index;
            });
            return {
              ...t,
              answer: [index],
              options: {
                ...t.options,
                choices: updatedTranslatedChoices,
              },
            };
          } else {
            // Handle MultipleChoice logic for translations
            updatedTranslatedChoices[index] = {
              ...updatedTranslatedChoices[index],
              is_correct: value,
            };

            let updatedTranslatedAnswers = Array.isArray(t.answer) ? [...t.answer] : [];
            if (value) {
              if (!updatedTranslatedAnswers.includes(index)) {
                updatedTranslatedAnswers.push(index);
              }
            } else {
              updatedTranslatedAnswers = updatedTranslatedAnswers.filter((i) => i !== index);
            }

            return {
              ...t,
              answer: updatedTranslatedAnswers,
              options: {
                ...t.options,
                choices: updatedTranslatedChoices,
              },
            };
          }
        } else if (prev.type === "Ranking" && (field === "order" || field === "correctRank")) {
          // For Ranking questions, when order/correctRank changes in translated version, update answer array
          updatedTranslatedChoices[index] = {
            ...updatedTranslatedChoices[index],
            [field]: value,
          };
          
          const sortedIndices = updatedTranslatedChoices
            .map((choice, i) => ({
              index: i,
              order: choice.order ?? choice.correctRank ?? i,
              choice: choice
            }))
            .sort((a, b) => a.order - b.order)
            .map(item => item.index);
          
          return {
            ...t,
            answer: sortedIndices,
            options: {
              ...t.options,
              choices: updatedTranslatedChoices,
            },
          };
        } else {
          // For non-is_correct fields, update the specific field and sync answer array
          updatedTranslatedChoices[index] = {
            ...updatedTranslatedChoices[index],
            [field]: value,
          };
          
          // Sync answer array with current states for translated versions
          let syncedTranslatedAnswers;
          if (prev.type === "Ranking") {
            // For Ranking questions, answer array should reflect the current sequence
            const sortedIndices = updatedTranslatedChoices
              .map((choice, i) => ({
                index: i,
                order: choice.order ?? choice.correctRank ?? i,
                choice: choice
              }))
              .sort((a, b) => a.order - b.order)
              .map(item => item.index);
            syncedTranslatedAnswers = sortedIndices;
          } else if (prev.type === "SingleChoice" || prev.type === "TrueFalse" || prev.type === "Dropdown") {
            const correctIndex = updatedTranslatedChoices.findIndex((choice) => choice.is_correct);
            syncedTranslatedAnswers = correctIndex !== -1 ? [correctIndex] : [];
          } else {
            syncedTranslatedAnswers = updatedTranslatedChoices
              .map((choice, i) => choice.is_correct ? i : null)
              .filter((i) => i !== null);
          }
          
          return {
            ...t,
            answer: syncedTranslatedAnswers,
            options: {
              ...t.options,
              choices: updatedTranslatedChoices,
            },
          };
        }
      }) || [];

      return {
        ...prev,
        answer: updatedAnswers,
        options: {
          ...prev.options,
          choices: updatedChoices,
        },
        translated: updatedTranslated,
      };
    });
  };

  /**
   * Add a new option to the question
   * Creates empty option and updates all translated versions
   */
  const addOption = () => {
    setQuestionData((prev) => {
      const updatedChoices = [...prev.options.choices, { label: "", value: "", is_correct: false }];

      // Update answer array for Ranking questions - should reflect the sequence of all options
      let updatedAnswer = prev.answer;
      if (prev.type === "Ranking") {
        // For Ranking, answer should be array of indices in sequence [0, 1, 2, ...]
        updatedAnswer = updatedChoices.map((_, index) => index);
      }

      // Update matchValue for matching questions
      if (prev.type === "Matching") {
        if (updatedChoices.length > 0) {
          // Get all Column A and Column B choices separately
          const columnAChoices = updatedChoices.filter(c => c.column === "A").sort((a, b) => {
            // Sort by their original position in the array
            return updatedChoices.indexOf(a) - updatedChoices.indexOf(b);
          });
          const columnBChoices = updatedChoices.filter(c => c.column === "B").sort((a, b) => {
            // Sort by their original position in the array
            return updatedChoices.indexOf(a) - updatedChoices.indexOf(b);
          });
          
          // Update matchValue for each choice
          updatedChoices.forEach((choice) => {
            if (choice.column === "A") {
              // Find the position of this A choice among all A choices
              const aIndex = columnAChoices.indexOf(choice);
              // Get the corresponding B choice at the same position
              if (aIndex >= 0 && columnBChoices[aIndex]) {
                choice.matchValue = columnBChoices[aIndex].label || "";
              } else {
                // If no corresponding B choice, set empty string
                choice.matchValue = "";
              }
            } else if (choice.column === "B") {
              // Find the position of this B choice among all B choices
              const bIndex = columnBChoices.indexOf(choice);
              // Get the corresponding A choice at the same position
              if (bIndex >= 0 && columnAChoices[bIndex]) {
                choice.matchValue = columnAChoices[bIndex].label || "";
              } else {
                // If no corresponding A choice, set empty string
                choice.matchValue = "";
              }
            }
          });
        }
      }

      const newTranslated = prev.translated?.map((t) => {
        const updatedTranslatedChoices = [...t.options.choices, { is_correct: false }];
        let updatedTranslatedAnswer = t.answer;
        
        // Update answer array for Ranking questions in translated versions
        if (prev.type === "Ranking") {
          updatedTranslatedAnswer = updatedTranslatedChoices.map((_, index) => index);
        }
        
        return {
          ...t,
          answer: updatedTranslatedAnswer,
          options: {
            ...t.options,
            choices: updatedTranslatedChoices,
          },
        };
      }) || [];

      return {
        ...prev,
        answer: updatedAnswer,
        options: {
          ...prev.options,
          choices: updatedChoices,
        },
        translated: newTranslated,
      };
    });
    setIsSubmit(false);
  };

  // Add option into a specific column for Matching
  const addOptionInColumn = (column) => {
    if (questionData.type !== "Matching") {
      addOption();
      return;
    }
    setQuestionData((prev) => {
      const updatedChoices = [
        ...prev.options.choices,
        { label: "", value: "", is_correct: false, column, matchValue: "" },
      ];

      // Update matchValue for all choices after adding new option
      if (updatedChoices.length > 0) {
        // Get all Column A and Column B choices separately
        const columnAChoices = updatedChoices.filter(c => c.column === "A").sort((a, b) => {
          // Sort by their original position in the array
          return updatedChoices.indexOf(a) - updatedChoices.indexOf(b);
        });
        const columnBChoices = updatedChoices.filter(c => c.column === "B").sort((a, b) => {
          // Sort by their original position in the array
          return updatedChoices.indexOf(a) - updatedChoices.indexOf(b);
        });
        
        // Update matchValue for each choice
        updatedChoices.forEach((choice) => {
          if (choice.column === "A") {
            // Find the position of this A choice among all A choices
            const aIndex = columnAChoices.indexOf(choice);
            // Get the corresponding B choice at the same position
            if (aIndex >= 0 && columnBChoices[aIndex]) {
              choice.matchValue = columnBChoices[aIndex].label || "";
            } else {
              // If no corresponding B choice, set empty string
              choice.matchValue = "";
            }
          } else if (choice.column === "B") {
            // Find the position of this B choice among all B choices
            const bIndex = columnBChoices.indexOf(choice);
            // Get the corresponding A choice at the same position
            if (bIndex >= 0 && columnAChoices[bIndex]) {
              choice.matchValue = columnAChoices[bIndex].label || "";
            } else {
              // If no corresponding A choice, set empty string
              choice.matchValue = "";
            }
          }
        });
      }

      const newTranslated = prev.translated?.map((t) => ({
        ...t,
        options: {
          ...t.options,
          choices: [...t.options.choices, { is_correct: false, column, matchValue: "" }],
        },
      })) || [];

      return {
        ...prev,
        options: {
          ...prev.options,
          choices: updatedChoices,
        },
        translated: newTranslated,
      };
    });
    setIsSubmit(false);
  };

  /**
   * Remove an option from the question
   * Updates answer indices and all translated versions
   * @param {number} index - Index of option to remove
   */
  const getMainPreviewUrl = (mediaName) => {
   // if (questionData.media_url) {
      return `${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${mediaName}`;
   // }
  };
  const removeOption = (index) => {
    setQuestionData((prev) => {
      const updatedChoices = [...prev.options.choices];
      updatedChoices.splice(index, 1);

      // Update matchValue for matching questions after removal
      if (prev.type === "Matching") {
        if (updatedChoices.length > 0) {
          // Get all Column A and Column B choices separately
          const columnAChoices = updatedChoices.filter(c => c.column === "A").sort((a, b) => {
            // Sort by their original position in the array
            return updatedChoices.indexOf(a) - updatedChoices.indexOf(b);
          });
          const columnBChoices = updatedChoices.filter(c => c.column === "B").sort((a, b) => {
            // Sort by their original position in the array
            return updatedChoices.indexOf(a) - updatedChoices.indexOf(b);
          });
          
          // Update matchValue for each choice
          updatedChoices.forEach((choice) => {
            if (choice.column === "A") {
              // Find the position of this A choice among all A choices
              const aIndex = columnAChoices.indexOf(choice);
              // Get the corresponding B choice at the same position
              if (aIndex >= 0 && columnBChoices[aIndex]) {
                choice.matchValue = columnBChoices[aIndex].label || "";
              } else {
                // If no corresponding B choice, set empty string
                choice.matchValue = "";
              }
            } else if (choice.column === "B") {
              // Find the position of this B choice among all B choices
              const bIndex = columnBChoices.indexOf(choice);
              // Get the corresponding A choice at the same position
              if (bIndex >= 0 && columnAChoices[bIndex]) {
                choice.matchValue = columnAChoices[bIndex].label || "";
              } else {
                // If no corresponding A choice, set empty string
                choice.matchValue = "";
              }
            }
          });
        }
      }

      // Update answer indices after removal (handle arrays, array of objects, or object maps)
      let updatedAnswers;
      if (prev.type === "Matching") {
        if (Array.isArray(prev.answer)) {
          if (
            prev.answer.length > 0 &&
            typeof prev.answer[0] === "object" &&
            prev.answer[0] !== null &&
            Object.prototype.hasOwnProperty.call(prev.answer[0], "index")
          ) {
            // Array of objects: [{ index, column }]
            updatedAnswers = prev.answer
              .filter((a) => a.index !== index)
              .map((a) => ({ ...a, index: a.index > index ? a.index - 1 : a.index }));
          } else {
            // Array of indices
            updatedAnswers = prev.answer
              .filter((i) => i !== index)
              .map((i) => (i > index ? i - 1 : i));
          }
        } else if (prev.answer && typeof prev.answer === "object") {
          // Object map: { [index]: column }
          const newMap = {};
          Object.keys(prev.answer).forEach((key) => {
            const k = Number(key);
            if (k === index) return;
            const newKey = k > index ? k - 1 : k;
            newMap[newKey] = prev.answer[key];
          });
          updatedAnswers = newMap;
        } else {
          updatedAnswers = [];
        }
      } else {
        // Non-matching: expect array of indices
        updatedAnswers = Array.isArray(prev.answer)
          ? prev.answer.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i))
          : [];
      }

      const newTranslated = prev.translated?.map((t) => {
        const updatedTranslatedChoices = [...t.options.choices];
        updatedTranslatedChoices.splice(index, 1);

        // Update matchValue for matching questions after removal
        if (prev.type === "Matching") {
          if (updatedTranslatedChoices.length > 0) {
            // Get all Column A and Column B choices separately
            const columnAChoices = updatedTranslatedChoices.filter(c => c.column === "A").sort((a, b) => {
              // Sort by their original position in the array
              return updatedTranslatedChoices.indexOf(a) - updatedTranslatedChoices.indexOf(b);
            });
            const columnBChoices = updatedTranslatedChoices.filter(c => c.column === "B").sort((a, b) => {
              // Sort by their original position in the array
              return updatedTranslatedChoices.indexOf(a) - updatedTranslatedChoices.indexOf(b);
            });
            
            // Update matchValue for each choice
            updatedTranslatedChoices.forEach((choice) => {
              if (choice.column === "A") {
                // Find the position of this A choice among all A choices
                const aIndex = columnAChoices.indexOf(choice);
                // Get the corresponding B choice at the same position
                if (aIndex >= 0 && columnBChoices[aIndex]) {
                  choice.matchValue = columnBChoices[aIndex].label || "";
                } else {
                  // If no corresponding B choice, set empty string
                  choice.matchValue = "";
                }
              } else if (choice.column === "B") {
                // Find the position of this B choice among all B choices
                const bIndex = columnBChoices.indexOf(choice);
                // Get the corresponding A choice at the same position
                if (bIndex >= 0 && columnAChoices[bIndex]) {
                  choice.matchValue = columnAChoices[bIndex].label || "";
                } else {
                  // If no corresponding A choice, set empty string
                  choice.matchValue = "";
                }
              }
            });
          }
        }

        let updatedTranslatedAnswers;
        if (prev.type === "Matching") {
          if (Array.isArray(t.answer)) {
            if (
              t.answer.length > 0 &&
              typeof t.answer[0] === "object" &&
              t.answer[0] !== null &&
              Object.prototype.hasOwnProperty.call(t.answer[0], "index")
            ) {
              updatedTranslatedAnswers = t.answer
                .filter((a) => a.index !== index)
                .map((a) => ({ ...a, index: a.index > index ? a.index - 1 : a.index }));
            } else {
              updatedTranslatedAnswers = t.answer
                .filter((i) => i !== index)
                .map((i) => (i > index ? i - 1 : i));
            }
          } else if (t.answer && typeof t.answer === "object") {
            const newMapT = {};
            Object.keys(t.answer).forEach((key) => {
              const k = Number(key);
              if (k === index) return;
              const newKey = k > index ? k - 1 : k;
              newMapT[newKey] = t.answer[key];
            });
            updatedTranslatedAnswers = newMapT;
          } else {
            updatedTranslatedAnswers = [];
          }
        } else {
          updatedTranslatedAnswers = Array.isArray(t.answer)
            ? t.answer.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i))
            : [];
        }

        return {
          ...t,
          options: {
            ...t.options,
            choices: updatedTranslatedChoices,
          },
          answer: updatedTranslatedAnswers,
        };
      }) || [];

      return {
        ...prev,
        answer: updatedAnswers,
        options: {
          ...prev.options,
          choices: updatedChoices,
        },
        translated: newTranslated,
      };
    });
  };

  /**
   * Initialize question type specific configurations
   * Sets up TrueFalse and LikertScale questions with appropriate defaults
   */
  useEffect(() => {
    if (questionType === "TrueFalse" && questionData.options.choices.length !== 2) {
      setQuestionData((prev) => ({
        ...prev,
        options: {
          ...prev.options,
          choices: [
            { label: "True", value: "true", is_correct: false },
            { label: "False", value: "false", is_correct: false },
          ],
        },
      }));
    } 
    // else if (questionType === "LikertScale") {
    //   // Initialize Likert Scale with empty values
    //   setQuestionData((prev) => ({
    //     ...prev,
    //     options: {
    //       ...prev.options,
    //       max: prev.options?.max || "",
    //       labelLeft: prev.options?.labelLeft || "",
    //       labelRight: prev.options?.labelRight || "",
    //       choices: [], // Clear choices for Likert Scale
    //     },
    //   }));
    // }
  }, [questionType]);

  /**
   * Validate and refresh session before API calls
   * Enhanced with resilient session management
   * @returns {Object|null} - Valid session object or null if invalid
   */
  const validateAndRefreshSession = async () => {
    try {
      // For Workday login, use direct session check (resilientSession only works for NextAuth)
      if (isWorkday) {
        const workdaySession = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
        if (workdaySession && userInfo) {
          // Check if Workday session has access token
          if (workdaySession.accessToken || userInfo.accessToken) {
            return workdaySession;
          }
        }
        console.warn('No valid Workday session found');
        return null;
      }

      // For NextAuth login, use resilient session management
      if (resilientSession && isSessionValid) {
        return resilientSession;
      }

      // If session is expiring, try to refresh it
      if (isSessionExpiring || !isSessionValid) {
        console.log('Session is expiring or invalid, attempting refresh...');
        const refreshSuccess = await resilientRefreshSession(true);
        if (refreshSuccess && resilientSession) {
          return resilientSession;
        }
      }

      // Fallback to original validation logic for NextAuth
      const isValid = await validateSessionForOperation();
      if (!isValid) {
        return null;
      }

      // Get current session using original logic
      let currentSession = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
      
      if (!currentSession) {
        console.warn('No valid session found');
        return null;
      }

      return currentSession;
    } catch (error) {
      console.error('Session validation failed:', error);
      
      // If we have network issues, try to use stored session (only for NextAuth)
      if (!isOnline && !isWorkday && resilientSession) {
        console.log('Using stored session due to network issues');
        return resilientSession;
      }
      
      // For Workday, try to get session directly even if there's an error
      if (isWorkday) {
        const workdaySession = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
        if (workdaySession && userInfo) {
          return workdaySession;
        }
      }
      
      return null;
    }
  };

  /**
   * Handle question submission with session validation and retry
   * Validates form data and calls appropriate API
   * @param {Event} e - Form submission event
   */
  const handleSubmit = async (e) => {
    setIsSubmit(true);
    e.preventDefault();

    // Validate and refresh session before proceeding
    const validSession = await validateAndRefreshSession();
    if (!validSession) {
      setIsSubmit(false);
      setFileInputError('Your session has expired. Please refresh the page and try again.');
      return;
    }

    // Helper function to convert answer indices to option labels/values for Ranking questions
    const convertRankingAnswerToStrings = (answerArray, choices) => {
      if (!Array.isArray(answerArray) || !Array.isArray(choices)) {
        return answerArray;
      }
      // Convert indices to option labels (or values if label is empty)
      return answerArray.map((index) => {
        if (typeof index === 'number' && choices[index]) {
          return choices[index].label || choices[index].value || String(index);
        }
        return String(index);
      });
    };

    // Prepare data for submission
    const isSingle = questionData.type === "SingleChoice" ? "MultipleChoice" : questionData.type;
    const isMultiple = questionData.type === "MultipleChoice" ? true : false;
    
    // Initialize and convert answer for Ranking questions: indices to option labels/values
    let processedAnswer = questionData?.answer;
    if (questionData.type === "Ranking" && Array.isArray(questionData.options?.choices) && questionData.options.choices.length > 0) {
      // If answer is empty or not properly initialized, set it to sequence of indices
      let rankingAnswer = questionData.answer;
      if (!Array.isArray(rankingAnswer) || rankingAnswer.length === 0) {
        // Initialize as sequence of indices [0, 1, 2, ...]
        rankingAnswer = questionData.options.choices.map((_, index) => index);
      }
      // Convert indices to option labels/values
      processedAnswer = convertRankingAnswerToStrings(rankingAnswer, questionData.options.choices);
    }
    
    const submissionData = {
      ...questionData,
      type: isSingle,
      answer: processedAnswer,
      tags: questionData?.tags?.toString(),
    };


    // Helper to extract media fields from root and options
    const getMediaFields = (obj) => {
      let mediaFields = {};
    setFileInputError(""); // Clear previous error

      if (obj.media_url) mediaFields.media_url = obj.media_url;
      if (obj.media_type) mediaFields.media_type = obj.media_type;
      if (obj.options) {
        if (obj.options.media_url) mediaFields.media_url = obj.options.media_url;
        if (obj.options.media_type) mediaFields.media_type = obj.options.media_type;
      }
      return mediaFields;
    };

    const mapChoicesWithMedia = (choices) =>
      choices?.map((choice) => ({
        ...choice,
        ...(choice.media_url ? { media_url: choice.media_url } : {}),
        ...(choice.media_type ? { media_type: choice.media_type } : {}),
      })) || [];

    // Truncate reference_source if it's too long to prevent database errors
    const truncatedReferenceSource = questionData.reference_source && questionData.reference_source.length > MAX_REFERENCE_SOURCE_LENGTH 
      ? questionData.reference_source.substring(0, MAX_REFERENCE_SOURCE_LENGTH) + "..."
      : questionData.reference_source;

    // Show warning if reference_source was truncated
    if (questionData.reference_source && questionData.reference_source.length > MAX_REFERENCE_SOURCE_LENGTH) {
      console.warn(`Reference source was truncated from ${questionData.reference_source.length} to ${MAX_REFERENCE_SOURCE_LENGTH} characters to prevent database errors.`);
    }

    // Truncate media_source if it's too long to prevent database errors
    const truncatedMediaSource = questionData.media_source && questionData.media_source.length > MAX_MEDIA_SOURCE_LENGTH 
      ? questionData.media_source.substring(0, MAX_MEDIA_SOURCE_LENGTH) + "..."
      : questionData.media_source;

    // Show warning if media_source was truncated
    if (questionData.media_source && questionData.media_source.length > MAX_MEDIA_SOURCE_LENGTH) {
      console.warn(`Media source was truncated from ${questionData.media_source.length} to ${MAX_MEDIA_SOURCE_LENGTH} characters to prevent database errors.`);
    }

    // Truncate editor content if it's too long
    const truncatedEditorData = editorData && editorData.length > MAX_EDITOR_LENGTH 
      ? editorData.substring(0, MAX_EDITOR_LENGTH) + "..."
      : editorData;
    

    // Show warning if editor content was truncated
    if (editorData && editorData.length > MAX_EDITOR_LENGTH) {
      console.warn(`Editor content was truncated from ${editorData.length} to ${MAX_EDITOR_LENGTH} characters to prevent database errors.`);
    }

    const tempEnglishObj = {
      language: questionData.language,
      title: editorData,
      type: submissionData.type,
      answer: submissionData.answer,
      options: {
        ...submissionData.options,
        isMultiple: isMultiple,
        choices: mapChoicesWithMedia(submissionData.options.choices),
      },
      media: submissionData.media,
      tags: submissionData.tags,
      media_source: truncatedMediaSource,
      reference_type: questionData.reference_type,
      reference_source: truncatedReferenceSource,
      ...getMediaFields(questionData),
    };

    const newPayload = { questions: [tempEnglishObj] };

    // --- Validation Section ---
    let isValid = true;
    let validationFields = {
      title: false,
      answer: false,
      options: false,
      optionLabels: false,
      columnHeaders: false,
    };

    // Validate English/main question
    if (!tempEnglishObj.title || tempEnglishObj.title.trim().length === 0) {
      validationFields.title = true;
      isValid = false;
    }

    // Validate options - at least 3 options required for Ranking, 2 for others
    const minOptionsRequired = tempEnglishObj.type === "Ranking" ? 3 : 2;
    if (
      !tempEnglishObj.options ||
      !Array.isArray(tempEnglishObj.options.choices) ||
      tempEnglishObj.options.choices.length < minOptionsRequired
    ) {
      validationFields.options = true;
      isValid = false;
    } else {
      // For Matching questions, validate based on column types
      if (submissionData.type === "Matching") {
        const columnTypes = tempEnglishObj.options?.columnTypes || { A: "text", B: "text" };
        const invalidOptionIndex = tempEnglishObj.options.choices.findIndex((opt) => {
          const column = opt.column || "A";
          const colType = columnTypes[column] || "text";
          
          // For image columns, require media_url instead of label
          if (colType === "image") {
            return !opt.media_url || opt.media_url.trim() === "";
          }
          // For text columns, require label
          return !opt.label || opt.label.trim() === "";
        });
        
        if (invalidOptionIndex !== -1) {
          validationFields.optionLabels = true;
          isValid = false;
        }
      } else {
        // All option labels must be filled (not empty or whitespace) for non-Matching questions
        const emptyLabelIndex = tempEnglishObj.options.choices.findIndex(
          (opt) => !opt.label || opt.label.trim() === ""
        );
        if (emptyLabelIndex !== -1) {
          validationFields.optionLabels = true;
          isValid = false;
        }
      }
    }

    // Validate column headers for Matching questions
    if (submissionData.type === "Matching") {
      if (!tempEnglishObj.options?.column || tempEnglishObj.options.column.trim().length === 0) {
        validationFields.columnHeaders = true;
        isValid = false;
      }
    }

    // Validate answer only if NOT Matching or Ranking
    if (
      submissionData.type !== "Matching" &&
      submissionData.type !== "Ranking"
    ) {
      let answerArr = Array.isArray(tempEnglishObj.answer)
        ? tempEnglishObj.answer
        : (typeof tempEnglishObj.answer === "string" && tempEnglishObj.answer && tempEnglishObj.answer.length > 0
            ? tempEnglishObj.answer.split(",").filter((a) => a !== "")
            : []);
      if (!answerArr || answerArr.length === 0) {
        validationFields.answer = true;
        isValid = false;
      }
    }

    // Validate all translated questions if any
    if (questionData?.translated?.length > 0) {
      for (let i = 0; i < questionData.translated.length; i++) {
        const trans = questionData.translated[i];
        
        if (!trans.title || trans.title.trim().length === 0) {
          isValid = false;
          break;
        }
        // Validate options - at least 3 options required for Ranking, 2 for others
        const minOptionsRequiredForTrans = submissionData.type === "Ranking" ? 3 : 2;
        if (
          !trans.options ||
          !Array.isArray(trans.options.choices) ||
          trans.options.choices.length < minOptionsRequiredForTrans
        ) {
          isValid = false;
          break;
        }
        // For Matching questions, validate based on column types
        if (submissionData.type === "Matching") {
          const columnTypes = questionData.options?.columnTypes || { A: "text", B: "text" };
          const invalidOptionIndex = trans.options.choices.findIndex((opt) => {
            const column = opt.column || "A";
            const colType = columnTypes[column] || "text";
            
            // For image columns, require media_url instead of label
            if (colType === "image") {
              return !opt.media_url || opt.media_url.trim() === "";
            }
            // For text columns, require label
            return !opt.label || opt.label.trim() === "";
          });
          
          if (invalidOptionIndex !== -1) {
            isValid = false;
            break;
          }
        } else {
          // All option labels must be filled for non-Matching questions
          const emptyLabelIndex = trans.options.choices.findIndex(
            (opt) => !opt.label || opt.label.trim() === ""
          );
          if (emptyLabelIndex !== -1) {
            isValid = false;
            break;
          }
        }
        // Validate answer only if NOT Matching or Ranking
        if (
          submissionData.type !== "Matching" &&
          submissionData.type !== "Ranking"
        ) {
          let transAnswerArr = Array.isArray(trans.answer)
            ? trans.answer
            : (typeof trans.answer === "string" && trans.answer && trans.answer.length > 0
                ? trans.answer.split(",").filter((a) => a !== "")
                : []);
          if (!transAnswerArr || transAnswerArr.length === 0) {
            isValid = false;
            break;
          }
        }
      }
    }

    // Only log validation failures for debugging
    if (!isValid) {
      console.log("Validation failed:", {
        validationFields,
        translatedCount: questionData?.translated?.length || 0
      });
    }

    if (!isValid) {
      console.log("Validation failed. Showing error messages to user.");
      setValidFields(validationFields);
      setIsSubmit(true);
      
      // Show user-friendly error message
      let errorMessage = "Please fix the following issues:\n";
      
      if (validationFields.title) {
        errorMessage += "• Question text is required\n";
      }
      if (validationFields.options) {
        const minRequired = questionData.type === "Ranking" ? 3 : 2;
        errorMessage += `• At least ${minRequired} options are required${questionData.type === "Ranking" ? " for Ranking questions" : ""}\n`;
      }
      if (validationFields.optionLabels) {
        if (questionData.type === "Matching") {
          errorMessage += "• All options must be filled: image columns require media upload, text columns require labels\n";
        } else {
          errorMessage += "• All option labels must be filled\n";
        }
      }
      if (validationFields.answer) {
        errorMessage += "• At least one correct answer must be selected\n";
      }
      if (validationFields.columnHeaders) {
        errorMessage += "• Column headers are required for matching questions\n";
      }
      
      // Check translated validation issues
      if (questionData?.translated?.length > 0) {
        errorMessage += "\nTranslated questions issues:\n";
        for (let i = 0; i < questionData.translated.length; i++) {
          const trans = questionData.translated[i];
          if (!trans.title || trans.title.trim().length === 0) {
            errorMessage += `• Language ${i + 1}: Question text is required\n`;
          }
          const minRequiredForTrans = submissionData.type === "Ranking" ? 3 : 2;
          if (!trans.options || !Array.isArray(trans.options.choices) || trans.options.choices.length < minRequiredForTrans) {
            errorMessage += `• Language ${i + 1}: At least ${minRequiredForTrans} options are required${submissionData.type === "Ranking" ? " for Ranking questions" : ""}\n`;
          }
          // For Matching questions, validate based on column types
          if (submissionData.type === "Matching") {
            const columnTypes = questionData.options?.columnTypes || { A: "text", B: "text" };
            const invalidOptionIndex = trans.options?.choices?.findIndex((opt) => {
              const column = opt.column || "A";
              const colType = columnTypes[column] || "text";
              
              // For image columns, require media_url instead of label
              if (colType === "image") {
                return !opt.media_url || opt.media_url.trim() === "";
              }
              // For text columns, require label
              return !opt.label || opt.label.trim() === "";
            });
            if (invalidOptionIndex !== -1) {
              errorMessage += `• Language ${i + 1}: Option ${invalidOptionIndex + 1} is invalid (image columns require media upload, text columns require labels)\n`;
            }
          } else {
            const emptyLabelIndex = trans.options?.choices?.findIndex(opt => !opt.label || opt.label.trim() === "");
            if (emptyLabelIndex !== -1) {
              errorMessage += `• Language ${i + 1}: Option ${emptyLabelIndex + 1} label is required\n`;
            }
          }
          if (submissionData.type !== "Matching" && submissionData.type !== "Ranking") {
            let transAnswerArr = Array.isArray(trans.answer) ? trans.answer : (typeof trans.answer === "string" && trans.answer && trans.answer.length > 0 ? trans.answer.split(",").filter(a => a !== "") : []);
            if (!transAnswerArr || transAnswerArr.length === 0) {
              errorMessage += `• Language ${i + 1}: At least one correct answer must be selected\n`;
            }
          }
        }
      }
      
      // alert(errorMessage);
      return;
    }

    // Add translated versions to payload, including media fields if present
    if (questionData?.translated?.length > 0) {
      // If Matching type, get English column value
      let englishColumn = undefined;
      if (submissionData.type === "Matching") {
        englishColumn = questionData.options?.column;
      }
      questionData.translated.forEach((data) => {
        // const translatedMediaFields = getMediaFields(data);
        // For Matching type, set column from English
        let translatedOptions = { ...data.options };
        if (submissionData.type === "Matching" && englishColumn !== undefined) {
          translatedOptions = { ...translatedOptions, column: englishColumn };
        }
        // Ensure multiple is set correctly for SingleChoice questions in translated versions
        if (submissionData.type === "SingleChoice") {
          translatedOptions = { ...translatedOptions, isMultiple: false };
        } else if (submissionData.type === "MultipleChoice") {
          translatedOptions = { ...translatedOptions, isMultiple: true };
        }
        // Truncate media_source for existing translated questions
        const truncatedTranslatedMediaSource = data.media_source && data.media_source.length > MAX_MEDIA_SOURCE_LENGTH 
          ? data.media_source.substring(0, MAX_MEDIA_SOURCE_LENGTH) + "..."
          : data.media_source;

        // Truncate reference_source for existing translated questions
        const truncatedTranslatedReferenceSource = data.reference_source && data.reference_source.length > MAX_REFERENCE_SOURCE_LENGTH 
          ? data.reference_source.substring(0, MAX_REFERENCE_SOURCE_LENGTH) + "..."
          : data.reference_source;

        console.log("translatedMediaFields---- ", data)
        
        // Initialize and convert answer for Ranking questions in translated versions: indices to option labels/values
        let translatedAnswer = data.answer;
        if (submissionData.type === "Ranking" && Array.isArray(data.options?.choices) && data.options.choices.length > 0) {
          // If answer is empty or not properly initialized, set it to sequence of indices
          let rankingTranslatedAnswer = data.answer;
          if (!Array.isArray(rankingTranslatedAnswer) || rankingTranslatedAnswer.length === 0) {
            // Initialize as sequence of indices [0, 1, 2, ...]
            rankingTranslatedAnswer = data.options.choices.map((_, index) => index);
          }
          // Convert indices to option labels/values
          translatedAnswer = convertRankingAnswerToStrings(rankingTranslatedAnswer, data.options.choices);
        }
        
        newPayload.questions.push({
          ...data,
          type: submissionData.type,
          answer: translatedAnswer,
          tags: data.tags?.toString(),
          media_source: truncatedTranslatedMediaSource,
          reference_source: truncatedTranslatedReferenceSource,
          options: {
            ...translatedOptions,
            choices: mapChoicesWithMedia(data.options.choices),
          },
          // ...translatedMediaFields,
        });
      });
    }

    // Submit data
    dispatch(showLoader());
    console.log(newPayload, "newPayload");
    let msgStr = "";
    try {
      // API call with retry mechanism for session timeout issues
      const maxRetries = 2;
      let retryCount = 0;
      let success = false;

      while (retryCount <= maxRetries && !success) {
        try {
          // Validate session before each retry
          const currentValidSession = await validateAndRefreshSession();
          if (!currentValidSession) {
            throw new Error('Session expired during submission');
          }

          if (isEdit && !isDuplicate) {
            await updateQuestionApi(currentValidSession, questionData.group_id, {
              ...newPayload,
              title: truncatedEditorData,
            });
            msgStr = "Question updated successfully";
          } else {
            const payload = {
              ...newPayload,
              ...(bankId && { question_bank_id: Number(bankId) }),
              title: truncatedEditorData,
            };
            await createQuestionApi(currentValidSession, payload);
            msgStr = "New question added successfully.";
          }
          success = true;
        } catch (apiError) {
          retryCount++;
          console.error(`API call attempt ${retryCount} failed:`, apiError);
          
          // Check if it's an authentication error
          if (apiError?.response?.status === 401 || 
              apiError?.response?.data?.message?.includes('Unauthenticated') ||
              apiError?.message?.includes('Session expired')) {
            if (retryCount <= maxRetries) {
              console.log(`Authentication error detected, retrying (${retryCount}/${maxRetries})...`);
              // Force session refresh
              try {
                const { update } = await import('next-auth/react');
                await update();
                // Wait a moment for session to update
                await new Promise(resolve => setTimeout(resolve, 1000));
              } catch (refreshError) {
                console.error('Session refresh during retry failed:', refreshError);
              }
            } else {
              throw new Error('Your session has expired. Please refresh the page and try again.');
            }
          } else {
            // Non-auth error, don't retry
            throw apiError;
          }
        }
      }

      if (!success) {
        throw new Error('Failed to submit question after multiple attempts');
      }
      
      // Clear saved form state on successful submission
      try {
        sessionStorage.removeItem('questionFormState');
        console.log('Cleared saved form state after successful submission');
      } catch (error) {
        console.warn('Failed to clear saved form state:', error);
      }
      console.log('in edit mode dsjkfbdsjfhjdasfbdkjhgdja' , searchParams.get("bankDetails"))
      
      
      if(searchParams.get("bankDetails") && slugs?.length > 2 ){
        // If we have a bank slug in the URL, use it; otherwise redirect to bank list
        const bankSlug = slugs?.length > 2 ? slugs[2] : slugs?.length > 1 ? slugs[1] : null;
          router.push(`/dashboard/questions/list/${searchParams.get("bankDetails")}?msg= ${msgStr}`);
        
      }else{
        router.push(`/dashboard/questions/list?msg= ${msgStr}`);
      }

    } catch (error) {
      console.error("Error submitting question:", error);
      
      // Show user-friendly error message
      let errorMessage = "Failed to submit question. Please try again.";
      
      if (error?.message?.includes('Session expired') || 
          error?.response?.status === 401 ||
          error?.response?.data?.message?.includes('Unauthenticated')) {
        errorMessage = "Your session has expired. Please refresh the page and try again.";
      } else if (error?.response?.status >= 500) {
        errorMessage = "Server error occurred. Please try again later.";
      } else if (error?.response?.status === 400) {
        errorMessage = "Invalid data provided. Please check your inputs and try again.";
      }
      
      setFileInputError(errorMessage);
      
      // Auto-hide error message after 10 seconds
      setTimeout(() => {
        setFileInputError('');
      }, 10000);
      
    } finally {
      dispatch(hideLoader());
    }
  };

  /**
   * Handle question duplication
   * Creates a copy of the current question for editing including all translated versions
   */
  const handleDuplicate = (e) => {
    e.preventDefault();
    setIsDuplicate(true);
    setEditorData(`${questionData.title} (copy)`);
    setQuestionData({ ...questionData, title: `${questionData.title} (copy)` });
    const keysToExtract = ["title", "type", "media_type", "language", "tags", "options", "media_url", "media_source", "reference_type", "reference_source", "answer"];
    const newObject = keysToExtract.reduce((accumulator, key) => {
      if (questionData.hasOwnProperty(key)) {
        accumulator[key] = questionData[key];
      }
      return accumulator;
    }, {});
    
    // Include translated data if it exists
    if (questionData.translated && questionData.translated.length > 0) {
      newObject.translated = questionData.translated.map(trans => ({
        ...trans,
        // Remove any backend-specific fields that shouldn't be duplicated
        id: undefined,
        slug: undefined,
        group_id: undefined,
        created_at: undefined,
        updated_at: undefined,
        creator: undefined,
        updater: undefined
      }));
    }
    
    setQuestionData(newObject);
  };

  /**
   * Clear saved form state
   */
  const clearSavedState = () => {
    try {
      sessionStorage.removeItem('questionFormState');
      console.log('Cleared saved form state');
    } catch (error) {
      console.warn('Failed to clear saved form state:', error);
    }
  };

  /**
   * Handle navigation away from the form
   */
  const handleNavigateAway = () => {
    clearSavedState();
    console.log(searchParams.get("bankDetails") , 'searchParams cancel clicked')
    if(searchParams.get("bankDetails")){
      router.push(`/dashboard/questions/list/${searchParams.get("bankDetails")}`);
    }else{
      router.push(`/dashboard/questions/list`);
    }
  };

  /**
   * Handle adding a new language translation
   * Opens modal for language selection and creates translation data
   */
  const handleAddLanguage = () => {
    // Clear previous selection when opening modal
    setSelectedLanguage("");
    
    // Create a component that will re-render when state changes
    const LanguageSelectionModal = () => {
      const [localSelectedLang, setLocalSelectedLang] = useState("");
      
      return (
        <div className="">
          <div className="flex justify-center items-center p-4">
            <i className="far fa-plus-circle text-5xl" style={{ color: "#3884bc" }}></i>
          </div>
          <div className="text-center p-4">
            <div className="relative w-full">
              <label className="block mb-1 font-medium frm_label">Select Language</label>
              <CustomSelectDropdown
                options={
                  languages
                    ?.filter((opt) => opt?.name !== "English")
                    .map((opt) => ({
                      value: opt.code,
                      code: opt.code,
                      name: opt.name,
                      label: opt.name,
                    })) || []
                }
                value={localSelectedLang || selectedLanguage || ""}
                onChange={(e) => {
                  const selectedValue = e.target.value;
                  console.log("Language selected:", selectedValue);
                  setLocalSelectedLang(selectedValue);
                  setSelectedLanguage(selectedValue);
                }}
                placeholder="Select language"
                className="w-full"
              />
            </div>
          </div>
          <div className="flex justify-center space-x-4">
            <Button onClicked={closeModal} classList="button_gen_dark" id="cancelBtn" text="Cancel" tooltip="Cancel adding language translation" />
            <Button
              onClicked={() => {
                // Use local state first, then fallback to parent state, then first available language
                let finalSelectedLang = localSelectedLang || selectedLanguage;
                if (!finalSelectedLang || finalSelectedLang === "") {
                  const firstNonEnglish = languages?.find(opt => opt?.name !== "English");
                  finalSelectedLang = firstNonEnglish?.code || "";
                  setSelectedLanguage(finalSelectedLang);
                }

              // Truncate reference_source for translated questions as well
              const truncatedReferenceSourceForTranslation = questionData.reference_source && questionData.reference_source.length > MAX_REFERENCE_SOURCE_LENGTH 
                ? questionData.reference_source.substring(0, MAX_REFERENCE_SOURCE_LENGTH) + "..."
                : questionData.reference_source;

              // Truncate media_source for translated questions as well
              const truncatedMediaSourceForTranslation = questionData.media_source && questionData.media_source.length > MAX_MEDIA_SOURCE_LENGTH 
                ? questionData.media_source.substring(0, MAX_MEDIA_SOURCE_LENGTH) + "..."
                : questionData.media_source;

              // Initialize answer for Ranking questions - should be sequence of indices
              let initializedAnswer = questionData.answer;
              if (questionData.type === "Ranking" && questionData?.options?.choices) {
                if (!questionData.answer || !Array.isArray(questionData.answer) || questionData.answer.length === 0) {
                  // Initialize as sequence of indices [0, 1, 2, ...]
                  initializedAnswer = questionData.options.choices.map((_, index) => index);
                } else {
                  // Use existing answer if available
                  initializedAnswer = questionData.answer;
                }
              }

              const newLanguageData = {
                language: finalSelectedLang,
                title: "",
                answer: initializedAnswer,
                options:  {
                  choices: questionData?.options?.choices.map((choice) => ({
                    label: "", // clear label
                    value: "", // clear value
                    is_correct: choice.is_correct, // retain only correctness
                    column: choice.column, // retain column for matching questions
                    matchValue: choice.matchValue || "", // retain matchValue for matching questions
                  })),
                },
                type: questionData.type,
                tags: "",
                media_source: truncatedMediaSourceForTranslation,
                reference_type: questionData.reference_type,
                reference_source: truncatedReferenceSourceForTranslation,
              };
              
              // Create new language data

              // Use functional update to ensure we have the latest state
              setQuestionData((prev) => {
                const existing = prev.translated || [];
                const alreadyExists = existing.some((item) => item.language === finalSelectedLang);

                if (!alreadyExists) {
                  const updated = {
                    ...prev,
                    translated: [...existing, newLanguageData],
                  };
                  
                  // Immediately save the updated state
                  try {
                    const stateToSave = {
                      questionData: updated,
                      editorData,
                      timestamp: Date.now()
                    };
                    sessionStorage.setItem('questionFormState', JSON.stringify(stateToSave));
                  } catch (error) {
                    console.warn('Failed to immediately save state:', error);
                  }
                  
                  return updated;
                }
                
                return prev;
              });

                closeModal();
              }}
              classList="flex button_gen"
              id="createBtn"
              icon={<i className="fal fa-check"></i>}
              text="Confirm"
              tooltip="Confirm and add the selected language translation"
            />
          </div>
        </div>
      );
    };
    
    openModal(<LanguageSelectionModal />);
  };

  // Add reusable image modal logic
  const openImageModal = (url) => {
    // openModal(
    //   <div className="flex gap-4">
    //     <img
    //       src={url}
    //       alt="Big Preview"
    //       style={{
    //         maxWidth: "80vw",
    //         maxHeight: "80vh",
    //         borderRadius: 8,
    //       }}
    //     />
        
    //       <button
    //         className=""
    //         style={{maxHeight: "20px !important", fontSize:"1.5em", cursor:"pointer"}}
    //         onClick={closeModal}
    //       >
    //        <i class="fas fa-times"></i>
    //       </button>
    //   </div>
    // );
  };
  
  // Handler to show a quick preview of the current question in a modal
  const handlePreview = () => {
    const previewQuestion = {
      ...questionData,
      title: editorData,
    };
    
    openModal(
      <div style={{ position: "relative", width: "100%" }}>
        {/* Fixed Header Section */}
        <div
          className="bg-white border-b border-gray-200"
          style={{
            position: "sticky",
            top: "-1.5rem",
            zIndex: 1000,
            paddingTop: "1rem",
            paddingBottom: "1rem",
            marginTop: "-1.5rem",
            marginLeft: "-1.5rem",
            marginRight: "-1.5rem",
            paddingLeft: "1.5rem",
            paddingRight: "1.5rem",
          }}
        >
          <div className="relative flex items-center">
            {/* Close button aligned with title */}
            <button
              type="button"
              title="Close preview"
              className="text-2xl text-gray-600 hover:text-gray-800 focus:outline-none cursor-pointer"
              style={{
                position: "absolute",
                zIndex: 1001,
                width: "40px",
                height: "40px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                right: "0.5rem",
                top: "50%",
                transform: "translateY(-50%)",
              }}
              onClick={closeModal}
            >
              <i className="fas fa-times"></i>
            </button>
            <div className="pr-12 flex-1">
              <h2 className="text-xl font-semibold" style={{ lineHeight: "1.5" }}>Question Preview</h2>
            </div>
          </div>
        </div>

        {/* Scrollable Content - No overflow here since PopupWindow handles it */}
        <div style={{ paddingTop: "1rem", paddingBottom: "1rem" }}>
          <div style={{ minWidth: "400px", paddingRight: "0.5rem" }}>
            <QuestionPreviewRenderer question={previewQuestion} questionType={questionData.type} isInteractive={false} />
          </div>
        </div>
      </div>
    );
  };
  return (
    <div className="bg-white rounded-lg shadow-lg w-full overflow-visible">
      {/* Network Status Indicator */}
      {!isOnline && (
        <div className="mx-6 mt-4">
          <div className="bg-orange-100 border border-orange-400 text-orange-700 px-4 py-3 rounded flex items-center">
            <i className="fas fa-wifi text-orange-500 mr-2"></i>
            <span className="text-sm">You're currently offline. Your work is being saved locally and will sync when connection is restored.</span>
          </div>
        </div>
      )}
      
      {/* Session Warning Banner */}
      {sessionWarning && (
        <div className="mx-6 mt-4">
          <SessionWarningBanner 
            warning={sessionWarning}
            onRefresh={async () => {
              if (typeof window !== 'undefined') {
                if (isWorkday) {
                  // For Workday, reload the page to refresh session
                  window.location.reload();
                } else {
                  // For NextAuth, try resilient refresh first
                  const success = await resilientRefreshSession(true);
                  if (!success) {
                    window.location.reload();
                  }
                }
              }
            }}
            onClearWarning={clearSessionWarning}
            isExpiring={isWorkday ? false : isSessionExpiring}
            isExpired={isWorkday ? false : isSessionExpired}
          />
        </div>
      )}
      
      {/* Session Error Banner */}
      {sessionError && !isWorkday && (
        <div className="mx-6 mt-4">
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded flex items-center justify-between">
            <div className="flex items-center">
              <i className="fas fa-exclamation-triangle text-red-500 mr-2"></i>
              <span className="text-sm">Session Error: {sessionError}</span>
            </div>
            <button
              title="Retry session refresh"
              onClick={() => resilientRefreshSession(true)}
              className="bg-red-500 text-white px-3 py-1 rounded text-sm hover:bg-red-600 transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      )}
      
      {/* Header Section */}
      <div className="flex items-start p-4" >
        {isEdit && !isDuplicate && (
          <span
            style={{ background: "#C0E0F6" }}
            className="px-4 rounded-full text-center text-[#3685C0] mr-2 flex-shrink-0"
          >
            {questionData.custom_id}
          </span>
        )}
        <h2
          className="text-xl font-medium question-preview"
          dangerouslySetInnerHTML={{
            __html: isEdit ? isDuplicate? `${questionData.title}`: questionData.title : "Add New Question",
          }}
        />
        {questionData.available_languages && (
          <span className="ml-2 uppercase text-[#00847E] flex-shrink-0">
            {questionData.available_languages.join(", ")}
          </span>
        )}
      </div>
<div style={{ overflowY: "auto" , height: "calc(100vh - 250px)", paddingRight: "10px"}}>

      {/* Question Banks and Assessments Links */}
      {isEdit && !isDuplicate && <div className="flex">
        <div className="flex-1 items-center p-4">
          <HeaderListOfUsedgrp 
            redirectionUrl="/dashboard/questions/list" 
            label="Link to Question Bank" 
            listobject={questionData.question_banks || []} 
          />
        </div>
        <div className="flex-1 items-center p-4">
          <HeaderListOfUsedgrp 
            label="Link to Assessments" 
            listobject={questionData.assessments || []} 
          />
        </div>
      </div>}
 {/* Audit Trail Section */}


      {/* Language, Media, and Audit grid */}
      <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {/* Left column stack */}
        <div className="space-y-4">
          {/* Language */}
          <div>
            <label className="block mb-1 font-medium frm_label">Question Language</label>
            <Input
              className="text-sm text-gray-500 rounded-md border border-gray-300 bg-white w-full"
              inputText={questionData.language.toUpperCase()}
              type="text"
              disabled={true}
            />
          </div>
         
          {/* Media Upload */}
          <div>
            <label className="block mb-1 font-medium frm_label">Upload Media For Question (optional) 
             </label>
            
            <div className="border rounded-lg px-2 py-1 frm_input item-center flex">
              <div className="flex items-center gap-2 w-full min-w-0">
                <input
                  type="file"
                  id="mediainput"
                  name="media"
                  accept=".jpg,.jpeg,.png,.mp4"
                  className="flex-1 block text-sm text-gray-500 file:mr-4 file:py-2 file:px-4
                       file:rounded-md file:border-0 file:text-sm file:font-semibold
                       file:bg-gray-200 file:text-gray-700 cursor-pointer min-w-0 disabled:opacity-50 disabled:cursor-not-allowed"
                  onChange={handleFileChange}
                  disabled={isMediaUploading}
                />
                {isMediaUploading && (
                  <div className="ml-2 flex items-center text-blue-600">
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                    <span className="text-sm">Uploading...</span>
                  </div>
                )}
                {previewUrl && !isMediaUploading && (
                  <button
                    title="Delete uploaded media"
                    className="text-[#D70010] text-[21px] ml-auto flex-shrink-0"
                    onClick={deleteMedia}
                    type="button"
                  >
                    <i className="fas fa-trash"></i>
                  </button>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 mt-2"> 
              <span className="text-xs text-gray-500 break-words">JPG, PNG, MP4 can be uploaded</span>
            </div>
            
            {fileInputError && (
              <div className="text-xs text-red-600 mt-2">
                <div className="flex items-center">
                  {fileInputError}
                </div>
              </div>
            )}
            
          </div>

          {/* Reference Type - moved down when error is shown */}
          <div className={`transition-all duration-300 `}>
            <label className="block mb-1 font-medium frm_label">Reference Type</label>
            <CustomSelectDropdown
              options={REFERENCE_TYPES?.map((option) => ({
                value: option.value,
                code: option.value,
                name: option.text,
                label: option.text
              })) || []}
              value={questionData.reference_type || ""}
              onChange={handleInputChange}
              name="reference_type"
              placeholder="Select reference type"
            />
          </div>

        </div>

        {/* Right column stack */}
        <div className="space-y-4">
          {/* Tags */}
          <Input 
          type="text" 
          classList="w-full px-3 py-2 frm_input mb-4" 
          labelText="Tags (comma-separated)" 
          name="tags" 
          placeholder="Enter tags, separated by commas" 
          inputText={questionData.tags} 
          onChangeValue={handleInputChange} 
        />
          
          {/* Media Source - moved down when error is shown */}
          <div className={`transition-all duration-300 ${fileInputError ? 'mt-0' : 'mt-0'}`}>
              <label className="block mb-1 font-medium frm_label">
                Media Source
                {questionData.media_source && questionData.media_source.length > MAX_MEDIA_SOURCE_LENGTH && (
                  <span className="text-red-500 text-xs ml-2">
                    (Will be truncated to {MAX_MEDIA_SOURCE_LENGTH} characters)
                  </span>
                )}
              </label>
            <Input
              type="text"
              classList="w-full px-3 py-2 frm_input"
              name="media_source"
              charLimit={MAX_MEDIA_SOURCE_LENGTH}
              placeholder="Media Source"
              inputText={questionData.media_source}
              onChangeValue={handleInputChange}
            />
            {questionData.media_source && (
              <div className="text-xs text-gray-500 mt-1">
                {/* {questionData.media_source.length}/{MAX_MEDIA_SOURCE_LENGTH} characters */}
                {questionData.media_source.length > MAX_MEDIA_SOURCE_LENGTH && (
                  <span className="text-red-500 ml-2">(Exceeds limit)</span>
                )}
              </div>
            )}
          </div>
          
          {/* Reference Source - moved down when error is shown */}
          <div className={`transition-all duration-300 ${fileInputError ? 'mt-[90px]' : 'mt-[0px]'}`}>
            <label className="block mb-1 font-medium frm_label">
              Reference Source
              {/* {questionData.reference_source && questionData.reference_source.length > MAX_REFERENCE_SOURCE_LENGTH && (
                <span className="text-red-500 text-xs ml-2">
                  (Will be truncated to {MAX_REFERENCE_SOURCE_LENGTH} characters)
                </span>
              )} */}
            </label>
            <Input
              type="text"
              classList="w-full px-3 py-2 frm_input"
              name="reference_source"
              charLimit={250}
              placeholder="Reference Source"
              inputText={questionData.reference_source}
              onChangeValue={handleInputChange}
            />
            {questionData.reference_source && (
              <div className="text-xs text-gray-500 mt-1">
                {/* {questionData.reference_source.length}/{MAX_REFERENCE_SOURCE_LENGTH} characters */}
                {/* {questionData.reference_source.length > MAX_REFERENCE_SOURCE_LENGTH && (
                  <span className="text-red-500 ml-2">(Exceeds limit)</span>
                )} */}
              </div>
            )}
          </div>

         
        </div>
      </div>

     {/* Audit Trail - Only visible for super_admin role */}
     {isSuperAdmin && (
       <div className="w-full px-6">
         <AuditTrail
              auditEvents={(() => {
                // If we have fetched audit trail data, use it
                if (auditTrailData && auditTrailData.length > 0) {
                  return auditTrailData;
                }
                
                // Fallback: Create audit events array from created and updated data
                const auditEvents = [];
                
                // Add created event if available
                if (questionData.creator && questionData.created_at) {
                  auditEvents.push({
                    id: 1,
                    timestamp: questionData.created_at,
                    action: "Created",
                    user: questionData.creator,
                    description: "Question was initially created"
                  });
                }
                
                // Add updated event if available and different from created
                if (questionData.updated_at) {
                  const createdTs = questionData.created_at ? new Date(questionData.created_at).getTime() : null;
                  const updatedTs = new Date(questionData.updated_at).getTime();
                  const isDifferent = createdTs === null || updatedTs !== createdTs;
                  
                  if (isDifferent) {
                    auditEvents.push({
                      id: 2,
                      timestamp: questionData.updated_at,
                      action: "Updated",
                      user: questionData.updater || questionData.creator,
                      description: "Question content was modified"
                    });
                  }
                }
                
                // If API provides additional audit events, merge them
                if (questionData.audit_events && Array.isArray(questionData.audit_events)) {
                  // Add API audit events with higher IDs to avoid conflicts
                  const apiEvents = questionData.audit_events.map((event, index) => ({
                    ...event,
                    id: event.id || (1000 + index) // Use existing ID or generate one
                  }));
                  auditEvents.push(...apiEvents);
                }
                
                return auditEvents;
              })()}
            />
       </div>
     )}

      {/* Question Text and Tags */}
      <div className="px-6 py-4 mt-2">
       
        <div>
          <h1 className="text-sm font-bold mb-4">
            Question Text <span className="text-red-500">*</span> 
          </h1>
          
          <CkEditorWrapper 
            submitClick={isSubmit} 
            value={editorData} 
            onChange={setEditorData} 
            multiline={true} 
          />
          {editorData && (
            <div className="text-xs text-gray-500 mt-1">
              {/* {editorData.length}/{MAX_EDITOR_LENGTH} characters */}
              {/* {editorData.length > MAX_EDITOR_LENGTH && (
                <span className="text-red-500 ml-2">(Exceeds limit - will be truncated)</span>
              )} */}
            </div>
          )}
        </div>
        <div className="border-b border-gray-300 pb-2 p-6 space-y-4" />
      </div>

      {/* Question Type Selection */}
      <div className="p-6 space-y-4 w-1/2">
        <label className="block mb-1 font-medium frm_label">Question Type <span className="text-red-500">*</span></label>
        <CustomSelectDropdown
          options={QUESTION_TYPES?.map((option) => ({
            value: option.value,
            code: option.value,
            name: option.text,
            label: option.text
          })) || []}
          value={questionData.type || ""}
          onChange={handleInputChange}
          name="type"
          disabled={isEdit}
          placeholder="Select question type"
        />

        {/* Matching Question Column Headers */}
        {questionData.type === "Matching" && (
          <div className="flex flex-col space-y-1">
            <Input
              mandatory = "true"
              type="text"
              classList="px-3 py-2 frm_input"
              labelText="Column Headers (comma-separated, e.g. Option, Match)"
              name="columnsHeader"
              placeholder="Enter column headers, separated by commas"
              inputText={questionData.options?.column}
              onChangeValue={handleInputChange}
            />
            
            {/* Column Headers Validation Error */}
            {isSubmit && validFields.columnHeaders && (
              <p className="text-red-500 text-sm mt-1">Column headers are required for matching questions</p>
            )}
          
            <div className="grid grid-cols-2 gap-2 mt-2">
              <div>
                <label className="block mb-1 font-medium frm_label">Column A Type</label>
                <CustomSelectDropdown
                  options={[
                    { value: "text", code: "text", name: "Text", label: "Text" },
                    { value: "image", code: "image", name: "Image", label: "Image" }
                  ]}
                  value={questionData?.options?.columnTypes?.A || "text"}
                  onChange={(e) => {
                    const value = e.target.value;
                    setQuestionData((prev) => ({
                      ...prev,
                      options: {
                        ...prev.options,
                        columnTypes: {
                          ...(prev.options?.columnTypes || {}),
                          A: value,
                        },
                      },
                    }));
                  }}
                  placeholder="Select column type"
                  className="w-1/2"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium frm_label">Column B Type</label>
                <span className="mt-6 flex">Text</span>
              
              </div>
            </div>
          </div>
        )}

      </div>

      {/* Question Options Section */}
      { (
        <div className="p-6">

          {questionData.type !== "Ranking" && questionData.type !== "Matching" ? (
            <label className="block mb-1 font-medium frm_label">Add options for the question. Mark at least one option as the correct answer. <span className="text-red-500">*</span></label>
          ) : questionData.type === "Ranking" ? (
            <label className="block mb-1 font-medium frm_label">Add options for the question. Minimum 3 options required. <span className="text-red-500">*</span> The order shown below represents the correct answer sequence.</label>
          ) : (
            <label className="block mb-1 font-medium frm_label">Add options for the question. </label>
          )}
          <div className="px-6 py-2 bg-gray-100 rounded-md">
            {/* Validation Messages */}
            {isSubmit && (() => {
              const minRequired = questionData.type === "Ranking" ? 3 : 2;
              return questionData.options?.choices.length < minRequired;
            })() && (
              <p className="text-red-500 text-sm mb-2">
                ⚠️ At least {questionData.type === "Ranking" ? 3 : 2} options are required{questionData.type === "Ranking" ? " for Ranking questions" : ""} to submit
              </p>
            )}

            {isSubmit &&
             questionData.type !== "Ranking" &&
             questionData.type !== "Matching" &&
             questionData.options?.choices.length >= (questionData.type === "Ranking" ? 3 : 2) &&
             (!Array.isArray(questionData.answer) || questionData.answer.length === 0) && (
              <p className="text-red-500 text-sm mb-2">⚠️ Please select at least one correct answer</p>
            )}

            {isSubmit && 
             questionData.options?.choices.length >= (questionData.type === "Ranking" ? 3 : 2) && 
             (() => {
               if (questionData.type === "Matching") {
                 const columnTypes = questionData.options?.columnTypes || { A: "text", B: "text" };
                 const hasInvalidOption = questionData.options?.choices.some((opt) => {
                   const column = opt.column || "A";
                   const colType = columnTypes[column] || "text";
                   
                   // For image columns, require media_url instead of label
                   if (colType === "image") {
                     return !opt.media_url || opt.media_url.trim() === "";
                   }
                   // For text columns, require label
                   return !opt.label || opt.label.trim() === "";
                 });
                 return hasInvalidOption;
               } else {
                 return questionData.options?.choices.some((opt) => !opt.label || opt.label.trim() === "");
               }
             })() && (
              <p className="text-red-500 text-sm mb-2">
                ⚠️ {questionData.type === "Matching" 
                  ? "All options must be filled: image columns require media upload, text columns require labels" 
                  : "All option labels must be filled"}
              </p>
            )}

            {/* Options List */}
            {questionData.type !== "Matching" && (
              <>
                {questionData.options?.choices?.map((option, index) => (
                  <div key={`opt_${index}`}>
                    {isSubmit && 
                     (!option.label || option.label.trim() === "") && 
                     index < (questionData.type === "Ranking" ? 3 : 2) && (
                      <p className="text-red-500 text-xs mt-1">Option label is required</p>
                    )}
                    <OptionsComp 
                      id={index} 
                      option={option} 
                      qtype={questionData.type} 
                      handleOptionChange={handleOptionChange} 
                      mediaUpload={handleOptionMediaChange}
                      removeOption={removeOption} 
                      validFields={validFields} 
                      submitClicked={isSubmit} 
                      onImageClicked={ openImageModal}
                      columnTypes={questionData?.options?.columnTypes}
                      lang={"en"}
                      isUploading={uploadingOptionId === index}
                    />
                  </div>
                ))}
               
                {/* Add Option Button */}
                {questionType !== "TrueFalse"   ? (
                  <Button 
                    onClicked={addOption} 
                    classList="button_gen mt-2 flex items-center" 
                    id="addBtn" 
                    icon={<i className="far fa-plus"></i>} 
                    text="Add Option"
                    tooltip="Add a new answer option to this question"
                  />
                ) : (
                  questionData.options.choices.length < 2 && (
                    <Button 
                      onClicked={addOption} 
                      classList="button_gen mt-2 flex items-center" 
                      id="addBtn" 
                      icon={<i className="far fa-plus"></i>} 
                      text="Add Option"
                      tooltip="Add a new answer option to this question"
                    />
                  )
                )}
                 {/* <div className="text-xs text-gray-600 break-words mt-2">
                      <i className="fas fa-info-circle mr-1"></i>
                      For images: Required ratio <strong>{REQUIRED_RATIO.name}</strong> ({281}x{236}), Tolerance: ±{(0.02 * 100).toFixed(1)}%
                    </div> */}
              </>
            )}

            {questionData.type === "Matching" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
                {/* Column A */}
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-2 space-y-2 sm:space-y-0">
                    <h3 className="font-semibold">Column A</h3>
                   
                    <Button 
                      onClicked={() => addOptionInColumn("A")} 
                      classList="button_gen flex items-center text-sm" 
                      id="addBtnA" 
                      icon={<i className="far fa-plus"></i>} 
                      text="Add Option A"
                      tooltip="Add a new option to Column A"
                    />
                  </div>
                  <div className="space-y-2">
                    {questionData.options?.choices?.map((option, index) => (
                      (option?.column === "A" || !option?.column) ? (
                        <div key={`opt_A_${index}`}>
                          <OptionsComp 
                            id={index} 
                            option={option} 
                            qtype={questionData.type} 
                            handleOptionChange={handleOptionChange} 
                            mediaUpload={handleOptionMediaChange}
                            removeOption={removeOption} 
                            validFields={validFields} 
                            submitClicked={isSubmit} 
                            onImageClicked={ openImageModal}
                            columnTypes={questionData?.options?.columnTypes}
                            lang={"en"}
                            isUploading={uploadingOptionId === index}
                          />
                        </div>
                      ) : null
                    ))}
                  </div>
                </div>
                {/* Column B */}
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-2 space-y-2 sm:space-y-0">
                    <h3 className="font-semibold">Column B</h3>
                    <Button 
                      onClicked={() => addOptionInColumn("B")} 
                      classList="button_gen flex items-center text-sm" 
                      id="addBtnB" 
                      icon={<i className="far fa-plus"></i>} 
                      text="Add Option B"
                      tooltip="Add a new option to Column B"
                    />
                  </div>
                  <div className="space-y-2">
                    {questionData.options?.choices?.map((option, index) => (
                      option?.column === "B" ? (
                        <div key={`opt_B_${index}`}>
                          <OptionsComp 
                            id={index} 
                            option={option} 
                            qtype={questionData.type} 
                            handleOptionChange={handleOptionChange} 
                            mediaUpload={handleOptionMediaChange}
                            removeOption={removeOption} 
                            validFields={validFields} 
                            submitClicked={isSubmit} 
                            onImageClicked={ openImageModal}
                            columnTypes={questionData?.options?.columnTypes}
                            lang={"en"}
                            isUploading={uploadingOptionId === index}
                          />
                        </div>
                      ) : null
                    ))}
                  </div>
                </div>

              </div>
            )}
          </div>
        </div>
      )}

      {/* Language Translations Section */}
      {questionData.translated?.length > 0 &&
        questionData.translated.map((value, index) => (
          <div key={index}>
            <AddLanguageQuestion
              columnTypes={{"A": questionData?.options?.columnTypes?.['A'],"B": questionData?.options?.columnTypes?.['B']}}
              qtype={questionData.type}
              key={`${value.language}_${index}`}
              data={value}
              updatedData={(data) => handleTranslatedDataUpdate(index, data)}
              validFields={validFields}
              submitClicked={isSubmit}
              deleteLanguage={async () => {
                openModal(
                  <div className="">
                    <div className="flex justify-center items-center p-4">
                      <i className="far fa-times-circle text-red-500 text-5xl"></i>
                    </div>
                    <div className="text-center p-4">
                      <h2 className="text-2xl font-semibold mb-2">Are you Sure?</h2>
                      <p className="text-gray-500 text-sm">
                        Do you really want to delete language {value?.language} Question Translation?
                        <br />
                        This process cannot be undone.
                      </p>
                    </div>
                    <div className="flex justify-center space-x-4">
                      <Button onClicked={closeModal} classList="button_gen_dark" id="cancelBtn" text="Cancel" tooltip="Cancel deletion and keep the translation" />
                      <Button
                        onClicked={async () => {
                          if (isEdit) {
                            dispatch(showLoader());
                            // Only call delete API if question exists in backend
                            if (!value?.slug) {
                              setQuestionData({
                                ...questionData,
                                translated: questionData?.translated?.filter(
                                  (trans) => trans?.language !== value?.language
                                ),
                              });
                              closeModal();
                              return;
                            }

                            await deleteQuestionApi(apiSession, [value?.slug]);
                            await getQuestionData();
                            dispatch(hideLoader());
                            closeModal();

                            return;
                          }
                          setQuestionData({
                            ...questionData,
                            translated: questionData?.translated?.filter(
                              (trans) => trans?.language !== value?.language
                            ),
                          });
                          closeModal();
                        }}
                        classList="flex bg-red-500 gap-x-4"
                        id="createBtn"
                        icon={<i className="fas fa-trash"></i>}
                        text="Delete"
                        tooltip="Permanently delete this language translation"
                      />
                    </div>
                  </div>
                );
              }}
              fileInputId={`mediaInput_trans_${index}`}
            />
          </div>
        ))}
</div>

     

      {/* Action Buttons */}
      
      <div className="flex  gap-2 flex-wrap justify-end space-x-4 p-4">
        <Button
          onClicked={handleNavigateAway}
          classList="button_gen_dark"
          id="cancelBtn"
          text="Cancel"
          tooltip={`Cancel ${isEdit ? "editing" : "adding"} and return to question list`}
        />
        
        {isEdit && !isDuplicate && (
          <Button
            onClicked={handleDuplicate}
            classList="button_gen"
            id="duplicateBtn"
            text="Duplicate"
            tooltip="Create a copy of this question"
          />
        )}
        
        <Button
          classList="button_gen"
          id="addLanguage"
          text="Add Language"
          onClicked={handleAddLanguage}
          tooltip="Add a translation of this question in another language"
        />
        
        {/* New Preview Button */}
        <Button
          onClicked={handlePreview}
          classList="button_gen"
          id="previewBtn"
          text="Preview"
          tooltip="View how the question will appear to learners"
        />
        
        
        <Button
          onClicked={handleSubmit}
          classList="button_gen"
          id="createBtn"
          text="Submit"
          tooltip="Submit the question to question list"
        />
      </div>
    </div>
  );
}

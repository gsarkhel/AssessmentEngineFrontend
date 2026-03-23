"use client";

import React, { useEffect, useState, useCallback } from "react";
import Button from "@/components/Button";
import Input from "@/components/InputBox";
import AddOJTTaskComp from "../../components/AddOJTTaskComp";

import { useRouter, useSearchParams } from "next/navigation";
import {
  createOJTTaskApi,
  getOJTTaskApi,
  updateOJTTaskApiWithId,
  updateOJTTaskApi,
  deleteOJTTaskApi,
} from "@/modules/OJTTask/api";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";

import { useDispatch, useSelector } from "react-redux";
import {
  hideLoader,
  setBackNavigation,
  showLoader,
} from "@/store/slices/global";
import {
  setOJTFormData,
  updateOJTFormData,
  deleteOJTFormData,
  updateOJTTranslatedData,
  addOJTTranslatedLanguage,
  removeOJTTranslatedLanguage
} from "@/store/slices/task";
import {
  getMediaFileSteem,
  uploadGlobalMedia,
  deleteGlobalMedia,
} from "@/modules/global/api";

import CkEditorWrapper from "@/components/CkEditorWrapper";
import { useModal } from "@/lib/ModalProvider";
import NotificationBar from "@/components/NotificationBar";
import ToggleButton from "@/components/ToggleButton";
import { useSessionVisibilityHandler } from "@/hooks/useSessionVisibilityHandler";
import SessionWarningBanner from "@/components/SessionWarningBanner";
import CustomSelectDropdown from "@/components/CustomSelectDropdown";

// Utility to safely render HTML content with proper formatting and add target="_blank" to links
const renderHtmlContent = (html) => {
  if (!html) return "";
  
  // Clean up common CKEditor artifacts while preserving formatting including lists
  // First, preserve list structures by temporarily replacing them
  const listPlaceholders = [];
  let cleanedHtml = html
    .replace(/&nbsp;/g, " ") // Replace &nbsp; with space
    .replace(/&amp;/g, "&") // Replace &amp; with &
    .replace(/&lt;/g, "<") // Replace &lt; with <
    .replace(/&gt;/g, ">") // Replace &gt; with >
    .replace(/&quot;/g, '"') // Replace &quot; with "
    .replace(/&#39;/g, "'") // Replace &#39; with '
    .replace(/<p><br><\/p>/g, '<br>') // Clean up empty paragraphs
    .replace(/<p><\/p>/g, '') // Remove completely empty paragraphs
  
  // Preserve list structures - temporarily replace lists with placeholders
  // Process from innermost to outermost by repeatedly matching and replacing
  let maxIterations = 10; // Prevent infinite loops
  let iteration = 0;
  
  while (iteration < maxIterations) {
    const listMatch = cleanedHtml.match(/(<ul[^>]*>[\s\S]*?<\/ul>|<ol[^>]*>[\s\S]*?<\/ol>)/i);
    if (!listMatch) break;
    
    const placeholder = `__LIST_PLACEHOLDER_${listPlaceholders.length}__`;
    listPlaceholders.push(listMatch[0]);
    cleanedHtml = cleanedHtml.replace(listMatch[0], placeholder);
    iteration++;
  }
  
  // Now clean up whitespace in non-list content
  cleanedHtml = cleanedHtml.replace(/\s+/g, " ").trim();
  
  // Restore list structures
  listPlaceholders.forEach((list, index) => {
    cleanedHtml = cleanedHtml.replace(`__LIST_PLACEHOLDER_${index}__`, list);
  });

  // Ensure hyperlinks have target="_blank" and rel="noopener noreferrer"
  // Match ALL anchor tags - simple and reliable pattern
  cleanedHtml = cleanedHtml.replace(/<a\s*([^>]*)>/gi, (match, attrs) => {
    // Extract href value - handle all quote styles and formats
    const hrefMatch = attrs.match(/href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const rawHref = hrefMatch ? (hrefMatch[2] || hrefMatch[3] || hrefMatch[4] || '') : '';
    
    // Skip if no href found (anchor links without href)
    if (!rawHref) return match;

    // Normalize href starting with www.
    let normalizedHref = rawHref.trim();
    if (!/^https?:\/\//i.test(normalizedHref) && /^www\./i.test(normalizedHref)) {
      normalizedHref = `https://${normalizedHref}`;
    }

    // Start building updated attributes
    let updatedAttrs = attrs.trim();
    
    // Normalize href - replace existing href
    updatedAttrs = updatedAttrs.replace(/href\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i, `href="${normalizedHref}"`);

    // Remove any existing target attribute completely (handle all quote styles)
    updatedAttrs = updatedAttrs.replace(/\s*target\s*=\s*"[^"]*"/gi, '');
    updatedAttrs = updatedAttrs.replace(/\s*target\s*=\s*'[^']*'/gi, '');
    updatedAttrs = updatedAttrs.replace(/\s*target\s*=\s*[^\s>]+/gi, '');
    
    // Remove any existing rel attribute completely (handle all quote styles)
    updatedAttrs = updatedAttrs.replace(/\s*rel\s*=\s*"[^"]*"/gi, '');
    updatedAttrs = updatedAttrs.replace(/\s*rel\s*=\s*'[^']*'/gi, '');
    updatedAttrs = updatedAttrs.replace(/\s*rel\s*=\s*[^\s>]+/gi, '');

    // Clean up extra spaces
    updatedAttrs = updatedAttrs.replace(/\s+/g, ' ').trim();

    // ALWAYS add target="_blank" and rel="noopener noreferrer" (we already removed any existing ones)
    updatedAttrs += ' target="_blank" rel="noopener noreferrer"';

    // Ensure visual style: blue color and reduced font size
    if (/style\s*=/i.test(updatedAttrs)) {
      updatedAttrs = updatedAttrs.replace(/style\s*=\s*("([^"]*)"|'([^']*)')/i, (m, q, d1, d2) => {
        const existing = (d1 || d2 || '').trim();
        const appended = `${existing}${existing && !existing.endsWith(';') ? ';' : ''} color:#2563eb; font-size:0.9em;`;
        return `style="${appended}"`;
      });
    } else {
      updatedAttrs += ' style="color:#2563eb; font-size:0.9em;"';
    }

    return `<a ${updatedAttrs}>`;
  });

  return cleanedHtml;
};

export default function NewOJTTaskAdd({ params }) {
  const { slug: slugs } = React.use(params);
  const { openModal, closeModal } = useModal();
  const [isSubmit, setIsSubmit] = useState(false);

  const slug = slugs[0];
  const bankId = slugs?.length > 1 ? slugs[1] : null;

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
  
  
  const router = useRouter();
  const { languages } = useSelector((state) => state?.global);
  const { ojtFormData } = useSelector((state) => state?.task);
  const [isEdit, setIsEdit] = useState(false);
  const dispatch = useDispatch();
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState("");
  const [mediaName, setMediaName] = useState("");
  const [mediaFile, setMediaFile] = useState(null); // Store the actual File object
  const [fileInputError, setFileInputError] = useState("");
  const [isMediaUploading, setIsMediaUploading] = useState(false);
  const [deletedTranslatedSlugs, setDeletedTranslatedSlugs] = useState([]);
  const fileDialogOpenedRef = React.useRef(false);
  const restoreFileTimeoutRef = React.useRef(null);
  const persistentRestoreIntervalRef = React.useRef(null);
  const [OJTTaskData, setOJTTaskData] = useState(() => {
    // Use store data if available and not expired (older than 1 hour)
    if (ojtFormData.timestamp && (Date.now() - ojtFormData.timestamp) < 3600000) {
      return {
        ...ojtFormData.OJTTaskData,
        translated: ojtFormData.OJTTaskData.translated || []
      };
    }
    return {
      language: "en",
      title: "",
      tags: "",
      description: "test",
      reference_type: "Tech Doc",
      reference_source: "",
      media_source: "",
      freeTextadded: 0,
      translated: []
    };
  });
  const [editorData, setEditorData] = useState(() => {
    // Use store data if available and not expired
    if (ojtFormData.timestamp && (Date.now() - ojtFormData.timestamp) < 3600000) {
      return ojtFormData.editorData;
    }
    return "";
  });

  const [validFields, setValidFields] = useState({
    title: false,
    description: false,
    description_too_long: false, // Track if description exceeds character limit
    external_reference_link: false, // <-- add this
    external_reference_link_too_long: false, // <-- add this for length validation
    reference_source_too_long: false,
    media_source_too_long: false,
    translated: [], // array of { index, title: bool, description: bool }
  });
  
  const [isDescriptionOverLimit, setIsDescriptionOverLimit] = useState(false);

  const [notificationMsg, setNotificationMsg] = useState("");
  const [notificationShow, setNotificationShow] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);


  // Reference Type options
  const REFERENCE_TYPE_OPTIONS = [
    { value: "Tech Doc", label: "Tech Document" },
    { value: "User Manual", label: "User Manual" },
    { value: "Video Tutorial", label: "Video Tutorial" },
    { value: "Training Material", label: "Training Material" },
    { value: "Other", label: "Other" },
  ];

  // Maximum length for external_reference_link (database column limit)
  const MAX_EXTERNAL_REFERENCE_LINK_LENGTH = 1000;
  // Maximum length for reference_source (database column limit)
  const MAX_REFERENCE_SOURCE_LENGTH = 1000;
  const MAX_MEDIA_SOURCE_LENGTH = 1000;

  // Function to navigate away
  const navigateAway = () => {
    // Clear store data when canceling
    dispatch(deleteOJTFormData());
    
    let idNumber = null;
    if (bankId && bankId.endsWith("-add")) {
      idNumber = bankId.slice(0, -4); // strips "-add"
      idNumber = Number(idNumber);
    }
    if (idNumber) {
      router.push("/dashboard/OJTTask/list/" + idNumber);
    } else {
      router.push("/dashboard/OJTTask/list");
    }
  };

  // Memoized callback for updating translated data
  const handleTranslatedDataUpdate = useCallback((index, data) => {
    console.log("data", data);
    setOJTTaskData((prev) => {
      const updated = prev.translated?.map((item, i) =>
        i === index ? data : item
      );
      console.log("updated", updated);
      return { ...prev, translated: updated };
    });
    
    // Update store
    dispatch(updateOJTTranslatedData({ index, data }));
  }, [dispatch]);

  const handleRemoveTranslatedLanguage = useCallback(
    (language, indexToRemove, slug) => {
      if (isEdit && slug) {
        setDeletedTranslatedSlugs((prev) => {
          if (prev.includes(slug)) return prev;
          return [...prev, slug];
        });
      }

      setOJTTaskData((prev) => {
        const updatedTranslations =
          prev.translated?.filter((trans) => trans?.language !== language) || [];
        return { ...prev, translated: updatedTranslations };
      });

      dispatch(removeOJTTranslatedLanguage({ language }));

      setValidFields((prev) => {
        const updatedTranslated =
          (prev.translated || [])
            .filter((_, idx) => idx !== indexToRemove)
            .map((item, idx) => ({ ...item, index: idx }));
        return { ...prev, translated: updatedTranslated };
      });
    },
    [dispatch, isEdit]
  );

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

  // Update apiSession whenever authentication data changes
  useEffect(() => {
    const session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo]);

  useEffect(() => {
    dispatch(setBackNavigation({ label: "Back", isBackEnable: true }));
    setDeletedTranslatedSlugs([]);

    if (slug === "create") setIsEdit(false);
    else {
      setIsEdit(true);
      if (apiSession) getOJTTaskData();
    }
  }, [isAuthenticated, apiSession, slug]);
  
  // Sync local state with store data when store changes - only on initialization
  useEffect(() => {
    if (!isInitialized) {
      setIsInitialized(true);
      return;
    }
    
    // Only sync from store to local state on component mount, not on every store change
    // This prevents the circular dependency that causes infinite loops
  }, [isInitialized]);
  
  // Effect to save data on unmount
  useEffect(() => {
    const saveData = () => {
      if (OJTTaskData && Object.keys(OJTTaskData).length > 0) {
        dispatch(setOJTFormData({
          OJTTaskData,
          editorData,
          timestamp: Date.now(),
          isDirty: true
        }));
      }
    };

    // Save data when component unmounts
    return () => {
      saveData();
    };
  }, []); // Empty dependency array - only run on mount/unmount

  // Debounced effect to save data when OJTTaskData or editorData changes
  useEffect(() => {
    // Only save after initialization to prevent initial save
    if (!isInitialized) return;
    
    if (OJTTaskData && Object.keys(OJTTaskData).length > 0) {
      // Debounce the save operation to prevent too frequent updates
      const timeoutId = setTimeout(() => {
        dispatch(setOJTFormData({
          OJTTaskData,
          editorData,
          timestamp: Date.now(),
          isDirty: true
        }));
      }, 500); // 500ms debounce

      return () => clearTimeout(timeoutId);
    }
  }, [OJTTaskData, editorData, dispatch, isInitialized]); // Only depend on the actual data, not store data
  
  useEffect(() => {
    if (notificationShow) {
      console.log("Setting up timer for notification")
      const timer = setTimeout(() => {
        console.log("Timer expired, hiding notification")
        setNotificationShow(false);
      }, 5000);
      
      // Cleanup timer on unmount or when notificationShow changes
      return () => {
        console.log("Cleaning up timer")
        clearTimeout(timer);
      }
    }
  }, [notificationShow]);
  const getMediaFile = async (media_url) => {
    const blob = await getMediaFileSteem(apiSession, media_url);

    // 👇 Create File from blob
    const file = new File([blob], media_url.split("/").pop(), {
      type: blob.type || "application/octet-stream",
      lastModified: Date.now(),
    });

    // Store file and name for restoration
    setMediaFile(file);
    setMediaName(file.name);

    // 👇 Assign to file input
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
    }
  };

  const getOJTTaskData = async () => {
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      return;
    }
    
    dispatch(showLoader());
    try {
      const res = await getOJTTaskApi(apiSession, slug);
      let qData = { ...res.data };
      
      // Only set data if we don't have store data or if store data is expired
      if (!ojtFormData.timestamp || (Date.now() - ojtFormData.timestamp) >= 3600000) {
        setEditorData(qData.description);
        setOJTTaskData(qData);
      }
      setDeletedTranslatedSlugs([]);
      setMediaName(qData.media_url);
      if (qData.media_url) {
        await getMediaFile(qData.media_url);
      }
    } catch (error) {
      setNotificationMsg(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to fetch OJT Task. Please try again."
      );
      setNotificationShow(true);
    } finally {
      dispatch(hideLoader());
    }
  };

  const handleInputChange = (e) => {
    setIsSubmit(false);
    const { name, value } = e.target;
    const updatedData = {
      ...OJTTaskData,
      [name]: value,
    };
    setOJTTaskData(updatedData);
    
    // Real-time validation for external_reference_link length
    if (name === 'external_reference_link') {
      setValidFields((prev) => ({
        ...prev,
        external_reference_link_too_long: value && value.trim().length > MAX_EXTERNAL_REFERENCE_LINK_LENGTH,
        // Clear format error if user is typing
        external_reference_link: prev.external_reference_link && value && /^https?:\/\//i.test(value.trim()) ? false : prev.external_reference_link,
      }));
    }

    // Real-time validation for reference_source length
    if (name === 'reference_source') {
      const normalizedLength = value ? value.trim().length : 0;
      setValidFields((prev) => ({
        ...prev,
        reference_source_too_long: normalizedLength > MAX_REFERENCE_SOURCE_LENGTH,
      }));
    }
    if (name === 'media_source') {
      const normalizedLength = value ? value.trim().length : 0;
      setValidFields((prev) => ({
        ...prev,
        media_source_too_long: normalizedLength > MAX_MEDIA_SOURCE_LENGTH,
      }));
    }
    
    // Save to store
    dispatch(updateOJTFormData({
      field: 'OJTTaskData',
      value: { [name]: value }
    }));
  };


  /**
   * Handle upload of media file
   * @param {File} file - Media file to upload
   */
  const handleMediaUpload = async (file) => {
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
        
        const updatedData = {
          ...OJTTaskData,
          media_type: detectedMediaType,
          media_url: uploadedMedia.filename,
        };
        setOJTTaskData(updatedData);
        
        // Save to store
        dispatch(updateOJTFormData({
          field: 'OJTTaskData',
          value: {
            media_type: detectedMediaType,
            media_url: uploadedMedia.filename,
          }
        }));
        
        // Show success notification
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
      const fileInput = document.getElementById('mediainput');
      if (fileInput) {
        fileInput.value = '';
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

  const handleFileChange = async (e) => {
    setFileInputError(""); // Clear previous error
    fileDialogOpenedRef.current = false; // Reset dialog state since change event fired
    
    // Clear any restore timeout and persistent restore interval since file was selected
    // if (restoreFileTimeoutRef.current) {
    //   clearTimeout(restoreFileTimeoutRef.current);
    //   restoreFileTimeoutRef.current = null;
    // }
    // if (persistentRestoreIntervalRef.current) {
    //   clearInterval(persistentRestoreIntervalRef.current);
    //   persistentRestoreIntervalRef.current = null;
    // }
    console.log("------ e", e, mediaFile);
    if (!e || !e.target) return;
    
    const file = e.target.files && e.target.files[0];
    if(file == undefined && mediaFile != null && mediaFile instanceof File){
      // setMediaFile(file);
    setMediaName(mediaFile.name);

    // 👇 Assign to file input
    const fileInput = document.querySelector("#mediainput");
console.log(fileInput, "------ fileInput");
    if (fileInput) {
      /*
       * Some browsers (notably Firefox and a number of mobile engines) do not
       * expose the DataTransfer constructor or disallow programmatic
       * assignment to <input type="file">.  We feature-detect first and fall
       * back silently when it is not supported so the rest of the page keeps
       * working.
       */
      try {
        // if (typeof window !== "undefined" && "DataTransfer" in window) {
        //   const dataTransfer = new DataTransfer();
        //   dataTransfer.items.add(mediaFile);
        //   fileInput.files = dataTransfer.files;
        // }
      } catch (err) {
        // Ignore – browser blocked programmatic assignment.  The user can
        // still upload a new file manually, and we already have the
        // original media_url in state if no change is needed.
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
    
    const allowedTypes = ["image/jpeg", "image/png", "video/mp4"];

    // Type check
    if (!allowedTypes.includes(file.type)) {
      const errorMsg = "Only JPEG, PNG, or MP4 files are allowed.";
      setFileInputError(errorMsg);
      
      // Clear file input on validation error
      const fileInput = document.getElementById('mediainput');
      if (fileInput) {
        fileInput.value = '';
      }
      
      // Auto-hide error message after 5 seconds
      setTimeout(() => {
        setFileInputError("");
      }, 5000);
      return;
    }

    // Store the file object for restoration if user cancels later
    setMediaFile(file);
    
    // Upload the file directly without dimension/ratio checks
    // This will replace any existing media
    await handleMediaUpload(file);
  };

  // Helper function to restore file to input
  const restoreFileToInput = (file, fileInput) => {
    try {
      // if (typeof window !== "undefined" && "DataTransfer" in window) {
      //   const dataTransfer = new DataTransfer();
      //   dataTransfer.items.add(file);
      //   fileInput.files = dataTransfer.files;
      //   return true;
      // }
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
      
      const fileInput = document.getElementById('mediainput');
      if (!fileInput) {
        if (checkCount >= maxChecks) {
          clearInterval(persistentRestoreIntervalRef.current);
          persistentRestoreIntervalRef.current = null;
        }
        return;
      }
      
      const hasNoFile = !fileInput.files || fileInput.files.length === 0;
      const hasExistingMedia = !!(OJTTaskData?.media_url || mediaName || mediaFile);
      
      // If file is missing but we have media, restore it
      if (hasNoFile && hasExistingMedia) {
        // Priority 1: Use stored file object
        if (mediaFile && mediaFile instanceof File) {
          restoreFileToInput(mediaFile, fileInput);
        } 
        // Priority 2: Use media_url
        else if (OJTTaskData?.media_url) {
          getMediaFile(OJTTaskData.media_url);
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
  }, [OJTTaskData, mediaName, mediaFile]);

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
      
      const fileInput = document.getElementById('mediainput');
      if (fileInput) {
        const hasNoFile = !fileInput.files || fileInput.files.length === 0;
        const hasExistingMedia = !!(OJTTaskData?.media_url || mediaName || mediaFile);
        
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
          // Priority 2: Use media_url
          else if (OJTTaskData?.media_url) {
            getMediaFile(OJTTaskData.media_url).then(() => {
              // Start persistent restore to keep it restored
              startPersistentRestore();
            }).catch(() => {
              // Retry
              setTimeout(() => {
                if (OJTTaskData?.media_url) {
                  getMediaFile(OJTTaskData.media_url);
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
  }, [OJTTaskData, mediaName, mediaFile, startPersistentRestore]);

  // Function to restore file input if canceled
  const restoreFileInputIfCanceled = useCallback(async () => {
    if (!fileDialogOpenedRef.current) return;
    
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
    const hasExistingMedia = !!(OJTTaskData?.media_url || mediaName || mediaFile);
    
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
      
      // Priority 2: Use media_url to fetch file (for edit mode with existing media)
      if (!restored && OJTTaskData?.media_url) {
        try {
          await getMediaFile(OJTTaskData.media_url);
          // Start persistent monitoring to keep restoring if it gets cleared
          startPersistentRestore();
          fileDialogOpenedRef.current = false;
        } catch (error) {
          console.error('Error restoring file from URL:', error);
          // Retry once
          setTimeout(() => {
            if (OJTTaskData?.media_url) {
              getMediaFile(OJTTaskData.media_url);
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
  }, [OJTTaskData, mediaName, mediaFile, startPersistentRestore]);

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


  // fetchFile();
  const deleteMedia = async () => {
    const updatedMedia = "";
    const updatedData = {
      ...OJTTaskData,
      media_url: updatedMedia,
      media_type: "",
    };
    setOJTTaskData(updatedData);
    
    // Clear stored file and media name
    setMediaFile(null);
    setMediaName("");
    
    // Save to store
    dispatch(updateOJTFormData({
      field: 'OJTTaskData',
      value: { 
        media_url: updatedMedia,
        media_type: ""
      }
    }));
    if (OJTTaskData.media_url) {
      try {
        await deleteGlobalMedia(apiSession, OJTTaskData.media_url);
        // Clear file input value
        const fileInput = document.getElementById('mediainput');
        if (fileInput) fileInput.value = '';
      } catch (error) {
        setNotificationMsg(
          error?.response?.data?.message ||
            error?.message ||
            "Failed to delete media. Please try again."
        );
        setNotificationShow(true);
      }
    }
  };
  // Removed problematic useEffect that was causing infinite loops
  // The data saving is now handled by the debounced effect below

  useEffect(() => {
    setOJTTaskData((prev) => ({
      ...prev,
      description: editorData,
    }));
    
    // Removed store update from here to prevent circular dependency
    // Store updates are handled by the debounced effect below
  }, [editorData]);


  // Handler to show a quick preview of the current OJT task in a modal
  const handlePreview = () => {
    const previewTask = {
      ...OJTTaskData,
      description: editorData,
    };

    openModal(
      <div style={{ position: "relative", minWidth: 800, maxWidth: "90vw" }}>
        <style>{`
          .preview-content ul,
          .preview-content ol {
            list-style-position: outside;
            margin-left: 1.5rem;
            margin-top: 0.5rem;
            margin-bottom: 0.5rem;
            padding-left: 1.5rem;
          }
          .preview-content ul {
            list-style-type: disc;
          }
          .preview-content ol {
            list-style-type: decimal;
          }
          .preview-content li {
            margin-top: 0.25rem;
            margin-bottom: 0.25rem;
          }
        `}</style>

        {/* Fixed Close icon */}
        <button
          type="button"
          className="absolute top-4 right-4 z-50 text-2xl text-gray-600 hover:text-gray-800 focus:outline-none cursor-pointer"
          style={{
            position: "absolute",
            zIndex: 50,
            width: "40px",
            height: "40px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            right: "-11px",
            top: "-25px",
          }}
          onClick={closeModal}
          title="Close preview"
        >
          <i className="fas fa-times"></i>
        </button>

        <div
          className="relative w-full"
          style={{ paddingTop: 0 }}
        >
          {/* Combine English and translated tasks */}
          {[previewTask, ...(OJTTaskData.translated || [])].map((task, idx) => {
            const isArabic = task.language?.toLowerCase().startsWith("ar");
            
            return (
              <div
                key={`pv_${idx}`}
                dir={isArabic ? "rtl" : "ltr"}
                className={`mb-8 ${isArabic ? "text-right" : ""}`}
              >
                {/* Header Section - ID Badge, Language Code, and Title */}
                <div className="mb-6 flex items-center gap-3 flex-wrap">
                  {isEdit && !isDuplicate && OJTTaskData.id && (
                    <span className="bg-[#C0E0F6] text-[#3685C0] px-4 py-1 rounded-full text-sm font-medium">
                      {OJTTaskData.id}
                    </span>
                  )}
                  {task.language && (
                    <span className="bg-[#00847E] text-white px-3 py-1 rounded-full text-xs font-medium uppercase">
                      {task.language?.toUpperCase()}
                    </span>
                  )}
                  <h2 className="text-2xl font-semibold text-gray-800">{task.title}</h2>
                </div>

                {/* Two separate cards side by side */}
                <div className="flex flex-col lg:flex-row gap-6 h-full">
                  {/* Left Card - Text Content */}
                  <div className="flex-1 bg-white rounded-lg shadow-lg p-8">
                    <div className="h-full flex flex-col justify-between">
                      <div>
                        {/* Description */}
                        {task.description && (
                          <div
                            className="prose max-w-none mb-4 text-gray-700 leading-relaxed preview-content"
                            dangerouslySetInnerHTML={{ 
                              __html: renderHtmlContent(task.description) 
                            }}
                          />
                        )}

                        {/* External Reference Link */}
                        {task.external_reference_link && (
                          <div className="mt-4">
                            <a
                              href={task.external_reference_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 underline break-all text-sm hover:text-blue-800"
                            >
                              {task.external_reference_link}
                            </a>
                          </div>
                        )}

                        {/* Reference Information - Only show if no external link or other fields exist */}
                        {!task.external_reference_link && task.reference_type && (
                          <div className="mb-4">
                            <div className="text-sm text-gray-600 mb-2">
                              <span className="font-medium">Reference Type:</span> {task.reference_type}
                            </div>
                            {task.reference_source && (
                              <div className="text-sm text-gray-600 mb-2">
                                <span className="font-medium">Reference Source:</span> {task.reference_source}
                              </div>
                            )}
                            {task.media_source && (
                              <div className="text-sm text-gray-600">
                                <span className="font-medium">Media Source:</span> {task.media_source}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Tags */}
                        {task.tags && (
                          <div className="text-sm text-gray-600 mb-4">
                            <span className="font-medium">Tags:</span> {task.tags}
                          </div>
                        )}

                        {/* Free Text Box Status */}
                        <div className="text-sm text-gray-600 mb-4">
                          <span className="font-medium">Free Text Box:</span> 
                          <span className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${
                            OJTTaskData.freeTextadded === 1 
                              ? 'bg-green-100 text-green-800' 
                              : 'bg-gray-100 text-gray-600'
                          }`}>
                            {OJTTaskData.freeTextadded === 1 ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>

                        {/* Free Text Input Box - Show only when enabled */}
                        {OJTTaskData.freeTextadded === 1 && (
                          <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Your Response
                            </label>
                            <textarea
                              disabled
                              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                              rows={4}
                              placeholder="Enter your response here..."
                              style={{
                                fontFamily: 'inherit',
                                fontSize: '14px',
                                lineHeight: '1.5'
                              }}
                            />
                            <div className="text-xs text-gray-500 mt-1">
                              Please provide your detailed response in the text area above.
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Card - Media Content */}
                  <div className="flex-1 flex items-center justify-center">
                    {task.media_url ? (
                      <div className="w-full max-w-md h-64 flex items-center justify-center border-2 border-gray-300 rounded-lg shadow-lg bg-white p-4">
                        {task.media_type === "image" ? (
                          <img
                            src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${task.media_url}`}
                            alt="Preview"
                            className="w-full h-full object-contain rounded-md"
                          />
                        ) : (
                          <video
                            src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${task.media_url}`}
                            controls
                            className="w-full h-full object-contain rounded-md"
                          />
                        )}
                      </div>
                    ) : (
                      <div className="w-full max-w-md h-64 flex items-center justify-center border-2 border-gray-300 rounded-lg shadow-lg bg-white p-4">
                        <div className="text-gray-400 text-sm">No media available</div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };
  return (
    <div className="bg-white rounded-lg shadow-lg w-full  overflow-hidden">
      {/* Session Warning Banner */}
      {sessionWarning && (
        <div className="mx-6 mt-4">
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
      <div className=" " style={{ overflowY: "auto" , height: "calc(100vh - 250px)", paddingRight: "10px"}}>
      <div className="flex items-center justify-center w-full p-4"></div>
      {/* <!-- Modal Header --> */}
      <div className="flex items-center p-4">
        {isEdit && !isDuplicate && (
          <span className="bg-[#C0E0F6] text-[#3685C0] px-4 py-1 mr-2 rounded-full text-sm font-medium">
            {OJTTaskData.id}
          </span>
        )}
        <h2
          className="text-xl font-medium"
          dangerouslySetInnerHTML={{
            __html: isEdit ? OJTTaskData.title : "Create New OJT Task",
          }}
        ></h2>
        {OJTTaskData.available_languages && (
          <span className="ml-2 text-[#00847E] uppercase">
            {OJTTaskData.available_languages.join(", ")}
          </span>
        )}
      </div>


      {/* {OJTTaskData.task_lists && (
        <div className="flex items-center p-4 ">
          <div className="flex-1">
            <HeaderListOfUsedgrp
              label={"Link to OJT Task List"}
              redirectionUrl="/dashboard/OJTTask/list"
              listobject={OJTTaskData.task_lists}
            ></HeaderListOfUsedgrp>
          </div>
        </div>
      )} */}
      {/* <!-- Modal Body --> */}
      <div className="p-6 space-y-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* <!-- OJTTask Language --> */}
        <div>
          <label className="block mb-1 font-medium frm_label">
            OJT Task Language
          </label>
          <Input
            className="text-sm text-gray-500 
                       file:mr-4 file:py-2 file:px-4
                       file:rounded-l-md file:border-0
                       file:text-sm file:font-semibold
                       file:bg-gray-200 file:text-gray-700
                       rounded-md border border-gray-300 bg-white mx-auto"
            inputText={OJTTaskData.language.toUpperCase()}
            type={"text"}
            disabled={true}
          ></Input>
        </div>
        {/* <!-- OJTTask Text --> */}
        <div>
          <Input
            type="text"
            classList={`w-full px-3 py-2 frm_input ${validFields.title ? "border-red-500" : ""}`}
            labelText={"Title"}
            name={"title"}
            mandatory = "true"
            placeholder={
              OJTTaskData.title ? OJTTaskData.title : "Enter OJT Task Title"
            }
            inputText={OJTTaskData.title}
            onChangeValue={handleInputChange}
          ></Input>
          {validFields.title && (
            <p className="text-red-500 text-xs mt-1">Title is required</p>
          )}
        </div>
        <div className="flex flex-col md:flex-row justify-between gap-6 md:col-span-2">
          <div className="w-full md:w-1/2">
            <label className="block mb-1 font-medium frm_label flex">
              Reference Type
            </label>
            <CustomSelectDropdown
              name="reference_type"
              value={OJTTaskData.reference_type || ""}
              onChange={handleInputChange}
              options={REFERENCE_TYPE_OPTIONS}
              placeholder="Select Reference Type"
              className="w-full"
            />
          </div>
          <div className="w-full md:w-1/2">
            <label className="block mb-1 font-medium frm_label">
              Reference Source
              {validFields.reference_source_too_long && (
                <span className="text-red-500 text-xs ml-2">
                  (exceeds {MAX_REFERENCE_SOURCE_LENGTH} characters limit reduce the length)
                </span>
              )}
            </label>
            <Input
              type="text"
              classList={`w-full px-3 py-2 frm_input ${validFields.reference_source_too_long ? "border-red-500" : ""}`}
              name={"reference_source"}
              placeholder="Reference Source"
              inputText={OJTTaskData.reference_source}
              onChangeValue={handleInputChange}
            />
            {validFields.reference_source_too_long && (
              <p className="text-red-500 text-xs mt-1">
                Reference source cannot exceed {MAX_REFERENCE_SOURCE_LENGTH} characters. Please shorten the text before saving.
              </p>
            )}
            {OJTTaskData.reference_source && (
              <div className="text-xs text-gray-500 mt-1">
                {OJTTaskData.reference_source.length}/{MAX_REFERENCE_SOURCE_LENGTH} characters
                {validFields.reference_source_too_long && (
                  <span className="text-red-500 ml-2">(Exceeds limit)</span>
                )}
              </div>
            )}
          </div>
        </div>
        <div>
          <Input
            type="text"
            classList={`w-full px-3 py-2 frm_input ${validFields.external_reference_link || validFields.external_reference_link_too_long ? "border-red-500" : ""}`}
            labelText={"External Reference Link"}
            name={"external_reference_link"}
            placeholder="https://"
            inputText={OJTTaskData.external_reference_link}
            onChangeValue={handleInputChange}
          ></Input>
          {validFields.external_reference_link && (
            <p className="text-red-500 text-xs mt-1">Link must start with http:// or https://</p>
          )}
          {validFields.external_reference_link_too_long && (
            <p className="text-red-500 text-xs mt-1">
              URL is too long (max {MAX_EXTERNAL_REFERENCE_LINK_LENGTH} characters). Please use a shorter URL.
            </p>
          )}
          {OJTTaskData.external_reference_link && !validFields.external_reference_link_too_long && (
            <div className="text-xs text-gray-500 mt-1">
              {OJTTaskData.external_reference_link.length}/{MAX_EXTERNAL_REFERENCE_LINK_LENGTH} characters
              {OJTTaskData.external_reference_link.length > MAX_EXTERNAL_REFERENCE_LINK_LENGTH && (
                <span className="text-red-500 ml-2">(Exceeds limit)</span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col space-y-1">
          <label className="text-sm font-semibold text-gray-700">
            Media (Image/Video)
          </label>
          <div className="flex items-center border rounded-lg px-2 py-1 frm_input relative">
            <input
              type="file"
              id={"mediainput"}
              name="media"
              accept=".jpg,.jpeg,.png,.mp4"
              className="block text-sm text-gray-500 file:mr-4 file:py-2 file:px-4
                     file:rounded-md file:border-0 file:text-sm file:font-semibold
                     file:bg-gray-200 file:text-gray-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
            {mediaName && !isMediaUploading && (
              <button
                type="button"
                onClick={deleteMedia}
                className="ml-auto text-red-600 hover:text-red-800"
                aria-label="Delete media"
                title="Delete media file"
              >
                <i className="fas fa-trash text-[#D70010]" />
              </button>
            )}
          </div>
          {fileInputError && (
            <p className="text-red-500 text-xs mt-1">{fileInputError}</p>
          )}
          <span className="text-xs text-gray-500">
            JPEG, PNG, MP4 can be uploaded
          </span>
        </div>
        <div>
          <Input
            type="text"
            classList={`w-full px-3 py-2 frm_input ${validFields.media_source_too_long ? "border-red-500" : ""}`}
            labelText={"Media Source"}
            name={"media_source"}
            placeholder="Media Source"
            inputText={OJTTaskData.media_source}
            onChangeValue={handleInputChange}
          ></Input>
          {validFields.media_source_too_long && (
            <p className="text-red-500 text-xs mt-1">
              Media source cannot exceed {MAX_MEDIA_SOURCE_LENGTH} characters. Please shorten the text before saving.
            </p>
          )}
          {OJTTaskData.media_source && (
            <div className="text-xs text-gray-500 mt-1">
              {OJTTaskData.media_source.length}/{MAX_MEDIA_SOURCE_LENGTH} characters
              {validFields.media_source_too_long && (
                <span className="text-red-500 ml-2">(Exceeds limit)</span>
              )}
            </div>
          )}
        </div>
        
        {/* Free Text Box Toggle */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-gray-50 rounded-lg w-full md:col-span-2">
          <div className="flex flex-col w-full sm:w-auto mb-3 sm:mb-0">
            <label className="text-sm font-semibold text-gray-700 mb-1">
              Free Text Box
            </label>
            <span className="text-xs text-gray-500">
              Allow learners to enter free text responses
            </span>
          </div>
          <div className="flex items-center w-full sm:w-auto">
            <ToggleButton
              id="freeTextToggle"
              text=""
              onToggle={(value) => {
                const newValue = value ? 1 : 0;
                const updatedData = {
                  ...OJTTaskData,
                  freeTextadded: newValue,
                };
                setOJTTaskData(updatedData);
                
                // Save to store
                dispatch(updateOJTFormData({
                  field: 'OJTTaskData',
                  value: { freeTextadded: newValue }
                }));
              }}
              toggleState={OJTTaskData.freeTextadded === 1}
              tooltip={OJTTaskData.freeTextadded === 1 ? "Disable free text box for learners" : "Enable free text box for learners"}
            />
            <span className="ml-3 text-sm text-gray-600">
              {OJTTaskData.freeTextadded === 1 ? 'Enabled' : 'Disabled'}
            </span>
          </div>
        </div>
      </div>
      {/* <div className=" pb-2 p-6 space-y-4 "></div> */}
      {/* <!-- OJTTask Type --> */}
      <div className="px-6 py-2 space-y-4 w-full">
        {/* <!-- Tags --> */}

        <Input
          type="text"
          classList="w-full px-3 py-2 frm_input"
          labelText={"Tags (comma-separated)"}
          name={"tags"}
          placeholder={"Enter tags, separated by commas"}
          inputText={OJTTaskData.tags}
          onChangeValue={handleInputChange}
        ></Input>
      </div>

      <main style={{ padding: "2rem" }}>
        <h1 className="margin-bottom: 1rem; font-weight: bold;">
          Task Description <span className="text-red-500">*</span>
        </h1>

        <CkEditorWrapper
        maxLength={1000}
          value={editorData}
          onChange={setEditorData}
          submitClick={isSubmit}
          onOverLimitChange={(isOverLimit) => {
            setIsDescriptionOverLimit(isOverLimit);
            setValidFields((prev) => ({
              ...prev,
              description_too_long: isOverLimit
            }));
          }}
        />
        {/* {editorData && (
          <div className="text-xs text-gray-500 mt-1">
            {editorData.length}/250 characters
            {editorData.length > 250 && (
              <span className="text-red-500 ml-2">(Exceeds limit - will be truncated)</span>
            )}
          </div>
        )} */}
        {/* <RichTextEditor  /> */}
      </main>
      {/* add language form as per selected language  */}
      {OJTTaskData.translated?.length > 0 &&
        OJTTaskData.translated?.map((value, index) => (
          <div key={index}>
            <AddOJTTaskComp
              key={`${value.language}_${index}`}
              id={`${value.language}_${index}`}
              data={value}
              submitClick={isSubmit}
              updatedData={(data) => handleTranslatedDataUpdate(index, data)}
              deleteLanguage={async () => {
                openModal(
                  <div className="">
                    <div className="flex justify-center items-center p-4">
                      <i className="far fa-times-circle text-red-500 text-5xl"></i>
                    </div>
                    <div className="text-center p-4">
                      <h2 className="text-2xl font-semibold mb-2">
                        Are you Sure?
                      </h2>
                      <p className="text-gray-500 text-sm">
                        Do you really want to delete these Tasks?
                        <br />
                        This process cannot be undone.
                      </p>
                    </div>
                    <div className="flex justify-center space-x-4">
                      <Button
                        onClicked={closeModal}
                        classList="button_gen_dark"
                        id="cancelBtn"
                        text={"Cancel"}
                        tooltip="Cancel deletion"
                      ></Button>
                      <Button
                        onClicked={async () => {
                          if (isEdit) {
                            // try {
                            //   dispatch(showLoader());
                            //   await deleteOJTTaskApi(apiSession, [value?.slug]);
                            //   await getOJTTaskData();
                            // } catch (e) {
                              setNotificationMsg(
                                "Task removed successfully"
                              );
                              setNotificationShow(true);
                            // } finally {
                            //   dispatch(hideLoader());
                            // }
                          }
                          handleRemoveTranslatedLanguage(value?.language, index, value?.slug);
                          closeModal();
                        }}
                        classList="flex  bg-red-500 gap-x-4"
                        id="createBtn"
                        icon={<i className="fas fa-trash"></i>}
                        text={"Delete"}
                        tooltip="Confirm deletion of translated language"
                      ></Button>
                    </div>
                  </div>
                );
              }}
              hasTitleError={validFields.translated?.[index]?.title}
              hasDescriptionError={validFields.translated?.[index]?.description}
              hasExternalLinkError={validFields.translated?.[index]?.external_reference_link}
              hasExternalLinkTooLongError={validFields.translated?.[index]?.external_reference_link_too_long}
              hasMediaSourceTooLongError={validFields.translated?.[index]?.media_source_too_long}
            />
          </div>
        ))}
</div>
      <div className="flex justify-end space-x-4 p-4 flex-wrap gap-2">
        <Button
          onClicked={() => {
            navigateAway();
          }}
          classList="button_gen_dark"
          id="cancelBtn"
          text={"Cancel"}
          tooltip="Cancel and discard unsaved changes"
        ></Button>
        {isEdit && !isDuplicate && (
          <Button
            onClicked={async (e) => {
              e.preventDefault();
              setIsDuplicate(true);

              const keysToExtract = [
                "title",
                "description",
                "language",
                "tags",
                "media_url",
                "media_type",
                "external_reference_link",
                "reference_type",
                "reference_source",
                "media_source",
                "freeTextadded",
                "translated",
              ];

              const newObject = keysToExtract.reduce((accumulator, key) => {
                if (OJTTaskData.hasOwnProperty(key)) {
                  accumulator[key] = OJTTaskData[key];
                }
                return accumulator;
              }, {});
              
              // Append " (copy)" to the title if it doesn't already end with it
              if (newObject.title && !newObject.title.trim().endsWith(" (copy)")) {
                newObject.title = newObject.title.trim() + " (copy)";
              }
              
              // Also append " (copy)" to translated titles
              if (newObject.translated && Array.isArray(newObject.translated)) {
                newObject.translated = newObject.translated.map((trans) => {
                  if (trans.title && !trans.title.trim().endsWith(" (copy)")) {
                    return { ...trans, title: trans.title.trim() + " (copy)" };
                  }
                  return trans;
                });
              }
              
              console.log("newObject q Data:", newObject);

              setOJTTaskData(newObject);
            }}
            classList="button_gen"
            id="duplicateBtn"
            text={"Duplicate"}
            tooltip="Create a duplicate copy of this OJT Task"
          ></Button>
        )}
        <Button
          classList="button_gen"
          id="addLangauge"
          text={"Add Language"}
          tooltip="Add a translated version of this OJT Task"
          onClicked={() => {
            // Reset selected language when opening modal
            setSelectedLanguage("");
            
            // Create a component that will re-render when state changes
            const LanguageSelectionModal = () => {
              const [localSelectedLang, setLocalSelectedLang] = useState("");
              
              return (
                <div className="">
                  <div className="flex justify-center items-center p-4">
                    <i
                      className="far fa-plus-circle text-5xl "
                      style={{ color: "#3884bc" }}
                    ></i>
                  </div>
                  <div className="text-center p-4">
                    <div>
                      {/* <label className="block mb-1 font-medium frm_label">
                        Select Language
                      </label> */}
                      <CustomSelectDropdown
                        name="language"
                        value={localSelectedLang || selectedLanguage || ""}
                        onChange={(e) => {
                          const selectedValue = e.target.value;
                          console.log("Language selected:", selectedValue);
                          setLocalSelectedLang(selectedValue);
                          setSelectedLanguage(selectedValue);
                        }}
                        options={languages?.filter(opt => opt?.name !== "English").map(opt => ({
                          value: opt.code,
                          code: opt.code,
                          name: opt.name,
                          label: opt.name
                        })) || []}
                        placeholder="Select Language"
                        className="w-full"
                      />
                    </div>
                  </div>
                  <div className="flex justify-center space-x-4">
                    <Button
                      onClicked={closeModal}
                      classList="button_gen_dark"
                      id="cancelBtn"
                      text={"Cancel"}
                      tooltip="Cancel adding language"
                    ></Button>
                    <Button
                      onClicked={() => {
                        // Use local state first, then fallback to parent state, then first available language
                        let langToUse = localSelectedLang || selectedLanguage;
                        if (!langToUse || langToUse === "") {
                          const nonEnglishLangs = languages?.filter(opt => opt?.name !== "English") || [];
                          if (nonEnglishLangs.length > 0) {
                            langToUse = nonEnglishLangs[0].code;
                            setSelectedLanguage(langToUse);
                          }
                        }
                        
                        if (!langToUse) {
                          setNotificationMsg("Please select a language");
                          setNotificationShow(true);
                          return;
                        }

                        const newLanguageData = {
                          language: langToUse,
                          title: "",
                          description: "",
                          media: "",
                          tags: "",
                        };

                        const existing = OJTTaskData.translated || [];
                        const alreadyExists = existing.some(
                          (item) => item.language === langToUse
                        );

                        if (!alreadyExists) {
                          setOJTTaskData((prev) => ({
                            ...prev,
                            translated: [...existing, newLanguageData],
                          }));
                          
                          // Add to store
                          dispatch(addOJTTranslatedLanguage(newLanguageData));
                        } else {
                          setNotificationMsg("This language has already been added");
                          setNotificationShow(true);
                        }

                        closeModal();
                      }}
                      classList="flex button_gen"
                      id="createBtn"
                      icon={<i className="fal fa-check"></i>}
                      text={"Confirm"}
                      tooltip="Confirm and add selected language"
                    />
                  </div>
                </div>
              );
            };
            
            openModal(<LanguageSelectionModal />);
          }}
        ></Button>
        {/* Preview Button */}
        <Button
          onClicked={handlePreview}
          classList="button_gen"
          id="previewBtn"
          text={"Preview"}
          tooltip="Preview OJT Task before submitting"
        ></Button>
        <Button
          onClicked={async (e) => {
            setIsSubmit(true);
            e.preventDefault();

            // Create a copy of tags to avoid modifying read-only property
            const tagsValue = OJTTaskData.tags ? OJTTaskData.tags.toString() : "";

            const MAX_EDITOR_LENGTH = 1000; // Maximum length for editor content (plain text)
            
            // Check if description exceeds limit - use both state tracking and actual content check
            // First check the state we're tracking via onOverLimitChange callback
            if (isDescriptionOverLimit) {
              setValidFields((prev) => ({
                ...prev,
                description_too_long: true
              }));
              
              // Scroll to description field
              setTimeout(() => {
                const descriptionField = document.querySelector('.border-red-500');
                if (descriptionField) {
                  descriptionField.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }, 100);
              
              setNotificationMsg(`Description cannot exceed ${MAX_EDITOR_LENGTH} characters. Please reduce the content.`);
              setNotificationShow(true);
              return; // Prevent submission
            }
            
            // Also double-check by calculating plain text length from editorData
            // This catches cases where state might not be updated
            const descriptionPlainText = editorData ? editorData.replace(/<[^>]*>/g, "").trim() : "";
            const isDescriptionTooLong = descriptionPlainText.length > MAX_EDITOR_LENGTH;
            
            // Don't truncate - prevent submission instead
            if (isDescriptionTooLong) {
              setValidFields((prev) => ({
                ...prev,
                description_too_long: true
              }));
              setIsDescriptionOverLimit(true);
              
              // Scroll to description field
              setTimeout(() => {
                const descriptionField = document.querySelector('.border-red-500');
                if (descriptionField) {
                  descriptionField.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }, 100);
              
              setNotificationMsg(`Description cannot exceed ${MAX_EDITOR_LENGTH} characters. Please reduce the content.`);
              setNotificationShow(true);
              return; // Prevent submission
            }

            let tempEnglishObj = {
              language: OJTTaskData.language,
              title: OJTTaskData.title,
              description: editorData, // Use original editorData (validation already passed)
              media_url: OJTTaskData.media_url,
              media_type: OJTTaskData.media_type,
              tags: tagsValue,
              external_reference_link: OJTTaskData.external_reference_link,
              reference_type: OJTTaskData.reference_type,
              reference_source: OJTTaskData.reference_source,
              media_source: OJTTaskData.media_source,
              freeTextadded: OJTTaskData.freeTextadded,
            };
            let newPayload = { tasks: [tempEnglishObj] };
            
            // Use store data for translated content to ensure deleted data is not included
            const translatedData = Array.isArray(OJTTaskData.translated)
              ? OJTTaskData.translated
              : ojtFormData.OJTTaskData?.translated || [];
            translatedData.length > 0 &&
              translatedData.map((data) => {
                const newData = {
                  ...data,
                };
                newPayload.tasks.push(newData);
              });

            let groupId = OJTTaskData.group_id;
            console.log(OJTTaskData.translated, "tempEnglishObj", tempEnglishObj);
            let hasError = false;
            let newValidFields = { title: false, description: false, description_too_long: false, external_reference_link: false, external_reference_link_too_long: false, reference_source_too_long: false, media_source_too_long: false, translated: [] };

            if (!tempEnglishObj.title.trim()) {
              newValidFields.title = true;
              hasError = true;
            }
            if (!tempEnglishObj.description.trim()) {
              newValidFields.description = true;
              hasError = true;
            }
            // Description length validation (already checked above, but include in validation state)
            if (isDescriptionTooLong) {
              newValidFields.description_too_long = true;
              hasError = true;
            }
            // External link validation - format check
            if (
              tempEnglishObj.external_reference_link &&
              !/^https?:\/\//i.test(tempEnglishObj.external_reference_link.trim())
            ) {
              newValidFields.external_reference_link = true;
              hasError = true;
            }
            // External link validation - length check
            if (
              tempEnglishObj.external_reference_link &&
              tempEnglishObj.external_reference_link.trim().length > MAX_EXTERNAL_REFERENCE_LINK_LENGTH
            ) {
              newValidFields.external_reference_link_too_long = true;
              hasError = true;
            }
            // Reference source validation - length check
            if (
              tempEnglishObj.reference_source &&
              tempEnglishObj.reference_source.trim().length > MAX_REFERENCE_SOURCE_LENGTH
            ) {
              newValidFields.reference_source_too_long = true;
              hasError = true;
            }
            if (
              tempEnglishObj.media_source &&
              tempEnglishObj.media_source.trim().length > MAX_MEDIA_SOURCE_LENGTH
            ) {
              newValidFields.media_source_too_long = true;
              hasError = true;
            }

            if (translatedData.length > 0) {
              translatedData.forEach((data, idx) => {
                let transError = { index: idx, title: false, description: false, description_too_long: false, external_reference_link: false, external_reference_link_too_long: false, reference_source_too_long: false, media_source_too_long: false };
                if (!data.title.trim()) {
                  transError.title = true;
                  hasError = true;
                }
                if (!data.description.trim()) {
                  transError.description = true;
                  hasError = true;
                }
                // Description length validation for translated
                if (data.description) {
                  const transDescriptionPlainText = data.description.replace(/<[^>]*>/g, "").trim();
                  if (transDescriptionPlainText.length > MAX_EDITOR_LENGTH) {
                    transError.description_too_long = true;
                    hasError = true;
                  }
                }
                // External link validation - format check for translated
                if (
                  data.external_reference_link &&
                  !/^https?:\/\//i.test(data.external_reference_link.trim())
                ) {
                  transError.external_reference_link = true;
                  hasError = true;
                }
                // External link validation - length check for translated
                if (
                  data.external_reference_link &&
                  data.external_reference_link.trim().length > MAX_EXTERNAL_REFERENCE_LINK_LENGTH
                ) {
                  transError.external_reference_link_too_long = true;
                  hasError = true;
                }
                // Reference source validation - length check for translated
                if (
                  data.reference_source &&
                  data.reference_source.trim().length > MAX_REFERENCE_SOURCE_LENGTH
                ) {
                  transError.reference_source_too_long = true;
                  hasError = true;
                }
                if (
                  data.media_source &&
                  data.media_source.trim().length > MAX_MEDIA_SOURCE_LENGTH
                ) {
                  transError.media_source_too_long = true;
                  hasError = true;
                }
                newValidFields.translated.push(transError);
              });
            }

            setValidFields(newValidFields);
            if (hasError) {
              // Scroll to the first error field
              setTimeout(() => {
                const firstErrorField = document.querySelector('.border-red-500');
                if (firstErrorField) {
                  firstErrorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  firstErrorField.focus();
                }
              }, 100);
              
              // Show notification about validation errors
              if (newValidFields.description_too_long ||
                  newValidFields.translated.some(t => t.description_too_long)) {
                setNotificationMsg(
                  `Description cannot exceed ${MAX_EDITOR_LENGTH} characters. Please reduce the content.`
                );
                setNotificationShow(true);
              } else if (newValidFields.reference_source_too_long ||
                  newValidFields.translated.some(t => t.reference_source_too_long)) {
                setNotificationMsg(
                  `Reference source cannot exceed ${MAX_REFERENCE_SOURCE_LENGTH} characters. Please shorten the text before saving.`
                );
                setNotificationShow(true);
                  } else if (newValidFields.external_reference_link_too_long || 
                  newValidFields.translated.some(t => t.external_reference_link_too_long)) {
                setNotificationMsg(
                  `External reference link URL is too long (max ${MAX_EXTERNAL_REFERENCE_LINK_LENGTH} characters). Please use a shorter URL before saving.`
                );
                setNotificationShow(true);
                  } else if (newValidFields.media_source_too_long ||
                      newValidFields.translated.some(t => t.media_source_too_long)) {
                    setNotificationMsg(
                      `Media source cannot exceed ${MAX_MEDIA_SOURCE_LENGTH} characters. Please shorten the text before saving.`
                    );
                    setNotificationShow(true);
              }
              return;
            }

            // Final validation check before API call - use current state values
            let validationError = false;
            let errorMessage = "";
            
            // Check English version using current state
            const currentEnglishLink = tempEnglishObj?.external_reference_link || OJTTaskData?.external_reference_link;
            const currentEnglishReferenceSource = tempEnglishObj?.reference_source || OJTTaskData?.reference_source;
            const currentEnglishMediaSource = tempEnglishObj?.media_source || OJTTaskData?.media_source;
            if (currentEnglishLink && 
                currentEnglishLink.trim().length > MAX_EXTERNAL_REFERENCE_LINK_LENGTH) {
              validationError = true;
              errorMessage = `External reference link URL is too long (max ${MAX_EXTERNAL_REFERENCE_LINK_LENGTH} characters). Please use a shorter URL.`;
            }
            
            if (!validationError && currentEnglishReferenceSource &&
                currentEnglishReferenceSource.trim().length > MAX_REFERENCE_SOURCE_LENGTH) {
              validationError = true;
              errorMessage = `Reference source cannot exceed ${MAX_REFERENCE_SOURCE_LENGTH} characters. Please shorten the text before saving.`;
            }
            
            if (!validationError && currentEnglishMediaSource &&
                currentEnglishMediaSource.trim().length > MAX_MEDIA_SOURCE_LENGTH) {
              validationError = true;
              errorMessage = `Media source cannot exceed ${MAX_MEDIA_SOURCE_LENGTH} characters. Please shorten the text before saving.`;
            }
            
            // Check translated versions using current state
            const currentTranslatedData = translatedData || OJTTaskData?.translated || [];
            if (!validationError && currentTranslatedData.length > 0) {
              for (const data of currentTranslatedData) {
                if (data.external_reference_link && 
                    data.external_reference_link.trim().length > MAX_EXTERNAL_REFERENCE_LINK_LENGTH) {
                  validationError = true;
                  errorMessage = `External reference link URL is too long in translated version (max ${MAX_EXTERNAL_REFERENCE_LINK_LENGTH} characters). Please use a shorter URL.`;
                  break;
                }
                if (data.reference_source &&
                    data.reference_source.trim().length > MAX_REFERENCE_SOURCE_LENGTH) {
                  validationError = true;
                  errorMessage = `Reference source cannot exceed ${MAX_REFERENCE_SOURCE_LENGTH} characters in translated version(s). Please shorten the text before saving.`;
                  break;
                }
                if (data.media_source &&
                    data.media_source.trim().length > MAX_MEDIA_SOURCE_LENGTH) {
                  validationError = true;
                  errorMessage = `Media source cannot exceed ${MAX_MEDIA_SOURCE_LENGTH} characters in translated version(s). Please shorten the text before saving.`;
                  break;
                }
              }
            }
            
            if (validationError) {
              // Update validation state
              setValidFields((prev) => {
                const updated = { ...prev };
                if (currentEnglishLink && 
                    currentEnglishLink.trim().length > MAX_EXTERNAL_REFERENCE_LINK_LENGTH) {
                  updated.external_reference_link_too_long = true;
                }
                if (currentEnglishReferenceSource &&
                    currentEnglishReferenceSource.trim().length > MAX_REFERENCE_SOURCE_LENGTH) {
                  updated.reference_source_too_long = true;
                }
                if (currentEnglishMediaSource &&
                    currentEnglishMediaSource.trim().length > MAX_MEDIA_SOURCE_LENGTH) {
                  updated.media_source_too_long = true;
                }
                if (currentTranslatedData.length > 0) {
                  updated.translated = currentTranslatedData.map((data, idx) => ({
                    ...(prev.translated[idx] || { index: idx, title: false, description: false, external_reference_link: false, external_reference_link_too_long: false, reference_source_too_long: false }),
                    external_reference_link_too_long: data.external_reference_link && 
                      data.external_reference_link.trim().length > MAX_EXTERNAL_REFERENCE_LINK_LENGTH,
                    reference_source_too_long: data.reference_source &&
                      data.reference_source.trim().length > MAX_REFERENCE_SOURCE_LENGTH,
                    media_source_too_long: data.media_source &&
                      data.media_source.trim().length > MAX_MEDIA_SOURCE_LENGTH
                  }));
                }
                return updated;
              });
              
              setNotificationMsg(errorMessage);
              setNotificationShow(true);
              
              // Scroll to error field
              setTimeout(() => {
                const firstErrorField = document.querySelector('.border-red-500');
                if (firstErrorField) {
                  firstErrorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  firstErrorField.focus();
                }
              }, 100);
              
              return; // Prevent API call
            }
            
            dispatch(showLoader());

            let idNumber = null;

            if (bankId && bankId.endsWith("-add")) {
              idNumber = bankId.slice(0, -4); // strips "-add"
              idNumber = Number(idNumber);
            }
            let msgStr = "";

            console.log(OJTTaskData, "isEdit ", isEdit, newPayload);
            try {
              if (isEdit && !isDuplicate) {
                if (!apiSession) {
                  console.error('❌ No valid session available for API calls');
                  return;
                }
                const uniqueSlugs = Array.from(new Set(deletedTranslatedSlugs.filter(Boolean)));

                if (uniqueSlugs.length > 0) {
                  await deleteOJTTaskApi(apiSession, uniqueSlugs);
                }

                await updateOJTTaskApi(apiSession, OJTTaskData.group_id, newPayload);
                // await updateOJTTaskApiWithId(apiSession, OJTTaskData?.id, OJTTaskData);
                msgStr = "OJT Task  update successfully";
                
                // Delete OJT data from store after successful update
                dispatch(deleteOJTFormData());
              } else {
                const payload = {
                  ...newPayload,
                  ...(idNumber && { ojt_tasklist_id: idNumber }),
                };
                if (!apiSession) {
                  console.error('❌ No valid session available for API calls');
                  return;
                }
                await createOJTTaskApi(apiSession, payload);
                msgStr = "OJT Task Created successfully";
                console.log("payload", payload);
              }
              
              // Delete OJT data from store after successful save
              dispatch(deleteOJTFormData());
              setDeletedTranslatedSlugs([]);
              
              router.push(`/dashboard/OJTTask/list/${idNumber}?msg= ${msgStr}`);
            } catch (error) {
              const errorMessage = error?.response?.data?.message ||
                error?.message ||
                "Failed to submit OJT Task. Please try again.";
              
              // Check if error is related to external_reference_link being too long
              const isUrlTooLongError = errorMessage.toLowerCase().includes('external_reference_link') && 
                                        (errorMessage.toLowerCase().includes('too long') || 
                                         errorMessage.toLowerCase().includes('data too long') ||
                                         errorMessage.toLowerCase().includes('truncated'));
              const isReferenceSourceTooLongError = errorMessage.toLowerCase().includes('reference_source') &&
                                          (errorMessage.toLowerCase().includes('too long') ||
                                           errorMessage.toLowerCase().includes('data too long') ||
                                           errorMessage.toLowerCase().includes('truncated'));
              const isMediaSourceTooLongError = errorMessage.toLowerCase().includes('media_source') &&
                                          (errorMessage.toLowerCase().includes('too long') ||
                                           errorMessage.toLowerCase().includes('data too long') ||
                                           errorMessage.toLowerCase().includes('truncated'));
              
              if (isReferenceSourceTooLongError) {
                setValidFields((prev) => {
                  const updatedTranslated = (prev.translated || []).map((trans, idx) => {
                    const transData = translatedData[idx];
                    return {
                      ...trans,
                      reference_source_too_long: transData?.reference_source && 
                        transData.reference_source.trim().length > MAX_REFERENCE_SOURCE_LENGTH
                    };
                  });
                  
                  return {
                    ...prev,
                    reference_source_too_long: true,
                    translated: updatedTranslated,
                  };
                });
                
                setNotificationMsg(
                  `Reference source cannot exceed ${MAX_REFERENCE_SOURCE_LENGTH} characters. Please shorten the text before saving.`
                );
              } else if (isMediaSourceTooLongError) {
                setValidFields((prev) => {
                  const updatedTranslated = (prev.translated || []).map((trans, idx) => {
                    const transData = translatedData[idx];
                    return {
                      ...trans,
                      media_source_too_long: transData?.media_source && 
                        transData.media_source.trim().length > MAX_MEDIA_SOURCE_LENGTH
                    };
                  });
                  
                  return {
                    ...prev,
                    media_source_too_long: true,
                    translated: updatedTranslated,
                  };
                });
                
                setNotificationMsg(
                  `Media source cannot exceed ${MAX_MEDIA_SOURCE_LENGTH} characters. Please shorten the text before saving.`
                );
              } else if (isUrlTooLongError) {
                // Set validation error to show in UI
                setValidFields((prev) => {
                  // Also check translated versions
                  const updatedTranslated = (prev.translated || []).map((trans, idx) => {
                    const transData = translatedData[idx];
                    return {
                      ...trans,
                      external_reference_link_too_long: transData?.external_reference_link && 
                        transData.external_reference_link.trim().length > MAX_EXTERNAL_REFERENCE_LINK_LENGTH
                    };
                  });
                  
                  return {
                    ...prev,
                    external_reference_link_too_long: true,
                    translated: updatedTranslated,
                  };
                });
                
                setNotificationMsg(
                  `External reference link URL is too long (max ${MAX_EXTERNAL_REFERENCE_LINK_LENGTH} characters). Please use a shorter URL.`
                );
              } else {
                setNotificationMsg(errorMessage);
              }
              setNotificationShow(true);
            } finally {
              dispatch(hideLoader());
            }
          }}
          classList="button_gen"
          id="createBtn"
          text={"Submit"}
          tooltip={isEdit && !isDuplicate ? "Update OJT Task" : "Create new OJT Task"}
        ></Button>
      </div>
     
      
      
    </div>
  );
}

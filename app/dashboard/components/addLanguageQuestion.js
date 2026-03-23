import Button from "@/components/Button";
import Input from "@/components/InputBox";
import CkEditorWrapper from "@/components/CkEditorWrapper";
import { useSession } from "next-auth/react";
import OptionsComp from "@/components/OptionsComp";
import { uploadGlobalMedia, deleteGlobalMedia } from "@/modules/global/api";
import Link from "next/link";
import { useEffect, useState, useRef, useCallback } from "react";
import NotificationBar from "@/components/NotificationBar";
import { useSessionVisibilityHandler } from "@/hooks/useSessionVisibilityHandler";
import SessionWarningBanner from "@/components/SessionWarningBanner";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";

export default function AddLanguageQuestion({ data, updatedData, deleteLanguage, qtype, fileInputId = "mediainput", columnTypes = {}, validFields = {}, submitClicked = false }) {
  const { data: session, status } = useSession();
  const { isWorkday, isNextAuth, userInfo } = useAuthMethod();
  const [editorData, setEditorData] = useState(data?.title || "");
  const [questionData, setQuestionData] = useState(data);
  const [mediaName, setMediaName] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [fileInputError, setFileInputError] = useState("");
  const [isMediaUploading, setIsMediaUploading] = useState(false);
  const [uploadingOptionId, setUploadingOptionId] = useState(null); // Track which option is uploading
  const lastUpdateRef = useRef({});
  const updateTimeoutRef = useRef(null);
  const hasInitialSyncRef = useRef(false);
  const isUpdatingFromParentRef = useRef(false);
  
  
  // Get the correct API session for both NextAuth and Workday
  const apiSession = getApiSession({ isNextAuth, isWorkday, session, userInfo });
  
  // Use the reusable session visibility handler (only for NextAuth - Workday has its own refresh)
  const {
    sessionWarning: nextAuthSessionWarning,
    sessionStatus,
    isSessionValid,
    isSessionExpiring,
    isSessionExpired,
    validateSessionForOperation,
    clearWarning
  } = useSessionVisibilityHandler({
    refreshThreshold: 30, // Refresh when < 30 minutes left - longer sessions for form completion
    warningThreshold: 60, // Warn when < 60 minutes left - give users plenty of time
    showWarnings: !isWorkday, // Only show warnings for NextAuth (Workday has global refresh)
    enableLogging: true
  });
  
  // For Workday, don't show session warnings (global refresh handles it)
  const sessionWarning = isWorkday ? '' : nextAuthSessionWarning;

  // Function to detect if language is Arabic
  const isArabic = (language) => {
    return language?.toLowerCase().startsWith("ar");
  };


  // Get RTL styles for Arabic language
  const getRTLStyles = () => {
    return isArabic(questionData.language) ? {
      direction: "rtl",
      textAlign: "right"
    } : {};
  };

  // Memoized function to update parent with current data
  const updateParentData = useCallback((currentData) => {
    // Skip update if we're currently receiving an update from parent
    if (isUpdatingFromParentRef.current) {
      return;
    }
    
    // Check if data has actually changed from last update
    const currentDataString = JSON.stringify(currentData);
    const lastUpdateString = JSON.stringify(lastUpdateRef.current);
    
    if (currentDataString === lastUpdateString) {
      // No changes, skip update
      return;
    }
    
    // Store current update
    lastUpdateRef.current = currentData;
    
    // Clear any existing timeout
    if (updateTimeoutRef.current) {
      clearTimeout(updateTimeoutRef.current);
    }
    
    // Defer parent update to avoid React render cycle issues
    updateTimeoutRef.current = setTimeout(() => {
      updatedData(currentData);
    }, 0);
  }, [updatedData]);

  // Only update state when data prop actually changes and is different from current state
  useEffect(() => {
    // Skip if we're currently updating from a parent change to prevent loops
    if (isUpdatingFromParentRef.current) {
      return;
    }
    
    const currentDataString = JSON.stringify(questionData);
    const newDataString = JSON.stringify(data);
    
    if (newDataString !== currentDataString && data && Object.keys(data).length > 0) {
      console.log('AddLanguageQuestion: Updating local state from prop data');
      isUpdatingFromParentRef.current = true;
      setQuestionData(data);
      // Only update editor data if it's actually different to prevent flickering
      const newTitle = data.title || "";
      if (newTitle !== editorData) {
        setEditorData(newTitle);
      }
      // Reset flag after state update
      setTimeout(() => {
        isUpdatingFromParentRef.current = false;
      }, 0);
    }
  }, [data]); // Remove questionData from dependencies to prevent circular updates

  // Sync with parent on mount to ensure consistency - but only once
  useEffect(() => {
    if (!hasInitialSyncRef.current && questionData && Object.keys(questionData).length > 0) {
      console.log('AddLanguageQuestion: Initial sync with parent');
      hasInitialSyncRef.current = true;
      // Use setTimeout to defer the update until after render cycle
      setTimeout(() => {
        // Only sync if data hasn't changed from parent
        const currentDataString = JSON.stringify(questionData);
        const propDataString = JSON.stringify(data);
        if (currentDataString === propDataString) {
          updateParentData(questionData);
        }
      }, 100);
    }
  }, []); // Only run on mount

  // Initialize editor data on mount
  useEffect(() => {
    if (data?.title && data.title !== editorData) {
      setEditorData(data.title);
    }
  }, []); // Only run on mount

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (updateTimeoutRef.current) {
        clearTimeout(updateTimeoutRef.current);
      }
    };
  }, []);


  const handleInputChange = (e) => {
    if (!e || !e.target) {
      console.warn('handleInputChange called without valid event object');
      return;
    }

    const { name, value } = e.target;

    if (name === "scaleMax" || name === "scaleLabelLeft" || name === "scaleLabelRight") {
      // Handle Likert Scale specific inputs
      const scaleProperty = name === "scaleMax" ? "max" : name === "scaleLabelLeft" ? "labelLeft" : "labelRight";
      setQuestionData((prev) => {
        const updated = {
          ...prev,
          options: {
            ...prev.options,
            [scaleProperty]: name === "scaleMax" ? parseInt(value) || 5 : value,
          },
        };
        updateParentData(updated);
        return updated;
      });
    } else {
      // Handle other form inputs
      if (qtype === "Matching" && name === "columnsHeader") {
        setQuestionData((prev) => {
          const updated = {
            ...prev,
            [name]: value,
            options: {
              ...prev.options,
              column: value,
            },
          };
          updateParentData(updated);
          return updated;
        });
      } else {
        setQuestionData((prev) => {
          const updated = {
            ...prev,
            [name]: value,
          };
          updateParentData(updated);
          return updated;
        });
      }
    }
  };

  const handleEditorChange = (value) => {
    // Only update if the value has actually changed to prevent unnecessary re-renders
    if (value !== editorData) {
      setEditorData(value);
      setQuestionData((prev) => {
        const updated = {
          ...prev,
          title: value,
        };
        // Debounce parent updates to reduce flickering
        updateParentData(updated);
        return updated;
      });
    }
  };
  
  const getMainPreviewUrl = (mediaName) => {
    return `${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${mediaName}`;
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
      // Get current API session
      const currentApiSession = getApiSession({ isNextAuth, isWorkday, session, userInfo });
      
      if (!currentApiSession) {
        throw new Error('Your session has expired. Please refresh the page and try again.');
      }
      
      // For NextAuth, validate session before upload
      if (isNextAuth) {
        const isValidSession = await validateSessionForOperation();
        if (!isValidSession) {
          throw new Error('Your session has expired. Please refresh the page and try again.');
        }
      }
      // For Workday, check if session exists (token is handled by axios interceptor)
      else if (isWorkday) {
        // Check if we have a Workday session
        try {
          const sessionResponse = await fetch('/api/workday/session', {
            credentials: 'include',
          });
          if (!sessionResponse.ok) {
            // No session, try to refresh
            const refreshResponse = await fetch('/api/workday/refresh', {
              method: 'POST',
              credentials: 'include',
            });
            if (!refreshResponse.ok) {
              throw new Error('Your session has expired. Please refresh the page and try again.');
            }
          }
          // Session exists or was refreshed - axios interceptor will handle token
        } catch (sessionError) {
          console.warn('Session check failed:', sessionError);
          throw new Error('Your session has expired. Please refresh the page and try again.');
        }
      }

      const formData = new FormData();
      formData.append("media", file);
      const uploadedMedia = await uploadGlobalMedia(currentApiSession, formData);
      if (uploadedMedia.success) {
        setMediaName(file.name);
        // Determine media type from file type (fallback to API response if needed)
        const detectedMediaType = isImage ? "image" : isVideo ? "video" : uploadedMedia.mediaType || "image";
        
        setQuestionData((prev) => {
          const updated = {
            ...prev,
            media_type: detectedMediaType,
            media_url: uploadedMedia.filename,
          };
          updateParentData(updated);
          return updated;
        });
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
      const fileInput = document.getElementById(fileInputId);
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

  useEffect(() => {
    // Set preview if media_url exists
    if (questionData.media_url) {
      setPreviewUrl(getMainPreviewUrl(questionData.media_url));
    } else {
      setPreviewUrl("");
    }
  }, [questionData.media_url]);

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
        setQuestionData((prev) => {
          const updated = {
            ...prev,
            media_url: "",
            media_type: "",
          };
          updateParentData(updated);
          return updated;
        });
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
        const fileInput = document.getElementById(fileInputId);
        if (fileInput) {
          fileInput.value = '';
        }
        
        // Auto-hide error message after 5 seconds
        setTimeout(() => {
          setFileInputError("");
        }, 5000);
        return;
      }
      
      // Get current API session
      const currentApiSession = getApiSession({ isNextAuth, isWorkday, session, userInfo });
      
      if (!currentApiSession) {
        setFileInputError('Your session has expired. Please refresh the page and try again.');
        const fileInput = document.getElementById(fileInputId);
        if (fileInput) {
          fileInput.value = '';
        }
        setTimeout(() => {
          setFileInputError("");
        }, 5000);
        return;
      }
      
      // For NextAuth, validate session before file processing
      if (isNextAuth) {
        const isValidSession = await validateSessionForOperation();
        if (!isValidSession) {
          setFileInputError('Your session has expired. Please refresh the page and try again.');
          const fileInput = document.getElementById(fileInputId);
          if (fileInput) {
            fileInput.value = '';
          }
          setTimeout(() => {
            setFileInputError("");
          }, 5000);
          return;
        }
      }
      // For Workday, check if session exists (token is handled by axios interceptor)
      else if (isWorkday) {
        // Check if we have a Workday session
        try {
          const sessionResponse = await fetch('/api/workday/session', {
            credentials: 'include',
          });
          if (!sessionResponse.ok) {
            // No session, try to refresh
            const refreshResponse = await fetch('/api/workday/refresh', {
              method: 'POST',
              credentials: 'include',
            });
            if (!refreshResponse.ok) {
              setFileInputError('Your session has expired. Please refresh the page and try again.');
              const fileInput = document.getElementById(fileInputId);
              if (fileInput) {
                fileInput.value = '';
              }
              setTimeout(() => {
                setFileInputError("");
              }, 5000);
              return;
            }
          }
          // Session exists or was refreshed - axios interceptor will handle token
        } catch (sessionError) {
          console.warn('Session check failed:', sessionError);
          setFileInputError('Your session has expired. Please refresh the page and try again.');
          const fileInput = document.getElementById(fileInputId);
          if (fileInput) {
            fileInput.value = '';
          }
          setTimeout(() => {
            setFileInputError("");
          }, 5000);
          return;
        }
      }
      
      setIsMediaUploading(true);
      
      // For images, upload directly without validation
      if (isImage) {
        await handleImageUpload(file);
        return;
      }
      
      // For video (mp4), let API handle size validation and show error if too large
      if (isVideo) {
        try {
          const formData = new FormData();
          formData.append("media", file);
          const uploadedMedia = await uploadGlobalMedia(currentApiSession, formData);
          if (uploadedMedia.success) {
            setMediaName(file.name);
            // Determine media type from file type (fallback to API response if needed)
            const detectedMediaType = isImage ? "image" : isVideo ? "video" : uploadedMedia.mediaType || "video";
            
            setQuestionData((prev) => {
              const updated = {
                ...prev,
                media_type: detectedMediaType,
                media_url: uploadedMedia.filename,
              };
              updateParentData(updated);
              return updated;
            });
            setPreviewUrl(getMainPreviewUrl(uploadedMedia.filename));
          } else {
            throw new Error(uploadedMedia.error || "Upload failed");
          }
        } catch (error) {
          const errorMessage = error?.response?.data?.message ||
            error?.response?.data?.error ||
            error?.message ||
            "Media upload failed. Please try again.";
          
          setFileInputError(errorMessage);
          setPreviewUrl("");
          setMediaName("");
          
          // Clear file input on error
          const fileInput = document.getElementById(fileInputId);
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
  const handleOptionChange = (index, field, value) => {
    setQuestionData((prev) => {
      const updatedChoices = [...prev.options.choices];
      updatedChoices[index] = {
        ...updatedChoices[index],
        [field]: value,
      };

      let updatedAnswers = Array.isArray(prev.answer) ? [...prev.answer] : [];

      if (field === "is_correct") {
        if (value) {
          if (!updatedAnswers.includes(index)) {
            updatedAnswers.push(index);
          }
        } else {
          updatedAnswers = updatedAnswers.filter((i) => i !== index);
        }
      }
      
      const updated = {
        ...prev,
        answer: updatedAnswers,
        options: {
          ...prev.options,
          choices: updatedChoices,
        },
      };
      updateParentData(updated);
      return updated;
    });
  };
  const deleteMedia = async () => {
    if (questionData.media_url) {
      try {
        const currentApiSession = getApiSession({ isNextAuth, isWorkday, session, userInfo });
        if (!currentApiSession) {
          setFileInputError('Your session has expired. Please refresh the page and try again.');
          return;
        }
        await deleteGlobalMedia(currentApiSession, questionData.media_url);
      } catch (error) {
        setFileInputError(
          error?.response?.data?.message ||
            error?.message ||
            "Failed to delete media. Please try again."
        );
      }
    }
    setQuestionData((prev) => {
      const updated = {
        ...prev,
        media_url: "",
        media_type: "",
      };
      updateParentData(updated);
      return updated;
    });
    setMediaName("");
    setPreviewUrl("");
  };
  // Add mediaUpload handler for option media
  const handleOptionMediaUpload = async (id, field, file, setOptionFileError, setOptionPreviewUrl) => {
    setOptionFileError("");
    if (!file) return;
    const allowedTypes = ["image/jpeg", "image/png", "video/mp4"];
    const isImage = file.type === "image/jpeg" || file.type === "image/png";
    const isVideo = file.type === "video/mp4";
    
    if (!allowedTypes.includes(file.type)) {
      setOptionFileError("Only JPG, PNG, or MP4 files are allowed.");
      return;
    }
    
    // Set uploading state for this option
    setUploadingOptionId(id);
    
    // For images, upload directly without validation
    if (isImage) {
      try {
        const currentApiSession = getApiSession({ isNextAuth, isWorkday, session, userInfo });
        if (!currentApiSession) {
          setOptionFileError('Your session has expired. Please refresh the page and try again.');
          setUploadingOptionId(null);
          return;
        }
        const formData = new FormData();
        formData.append("media", file);
        const uploadedMedia = await uploadGlobalMedia(currentApiSession, formData);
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
            const updated = {
              ...prev,
              options: {
                ...prev.options,
                choices: updatedChoices,
              },
            };
            updateParentData(updated);
            return updated;
          });
          setOptionPreviewUrl(getMainPreviewUrl(uploadedMedia.filename));
        } else {
          // Use the error message from uploadGlobalMedia
          setOptionFileError(uploadedMedia.error || "Media upload failed. Please try again.");
        }
      } catch (error) {
        // Handle unexpected errors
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
        const currentApiSession = getApiSession({ isNextAuth, isWorkday, session, userInfo });
        if (!currentApiSession) {
          setOptionFileError('Your session has expired. Please refresh the page and try again.');
          setUploadingOptionId(null);
          return;
        }
        const formData = new FormData();
        formData.append("media", file);
        const uploadedMedia = await uploadGlobalMedia(currentApiSession, formData);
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
            const updated = {
              ...prev,
              options: {
                ...prev.options,
                choices: updatedChoices,
              },
            };
            updateParentData(updated);
            return updated;
          });
          setOptionPreviewUrl(getMainPreviewUrl(uploadedMedia.filename));
        } else {
          // Use the error message from uploadGlobalMedia
          setOptionFileError(uploadedMedia.error || "Media upload failed. Please try again.");
        }
      } catch (error) {
        // Handle unexpected errors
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
  return (
    <div 
      className="bg-white rounded-lg shadow-lg overflow-hidden"
      style={getRTLStyles()}
    >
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
            isRTL={isArabic(questionData.language)}
          />
        </div>
      )}
      {/* <!-- Modal Body --> */}
      <div className="border-b-2 border-[#3685C0] pb-2 p-6 space-y-4 mx-6"></div>
      
      
      <div
        onClick={() => {
          deleteLanguage();
        }}
        className={`mt-2 mx-6 p-2 text-xl cursor-pointer ${isArabic(questionData.language) ? "text-left" : "text-right"}`}
      >
        <i className="fas fa-trash text-[#D70010]" />
      </div>
      <div className="p-6 space-y-4">
        {/* <!-- Question Language and Tags Row --> */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={`block mb-1 font-medium frm_label ${isArabic(questionData.language) ? "text-right" : ""}`}>Question Language</label>
            <Input
              className="text-sm text-gray-500 
                  file:mr-4 file:py-2 file:px-4
                  file:rounded-l-md file:border-0
                  file:text-sm file:font-semibold
                  file:bg-gray-200 file:text-gray-700
                  rounded-md border border-gray-300 bg-white mx-auto"
              inputText={questionData.language.toUpperCase()}
              type={"text"}
              disabled={true}
              isRTL={isArabic(questionData.language)}
            ></Input>
          </div>
          {/* <!-- Tags --> */}
          <Input 
            type="text" 
            classList="w-full px-3 py-2 frm_input mb-4" 
            labelText={"Tags (comma-separated)"} 
            name={"tags"} 
            placeholder={"Enter tags, separated by commas"} 
            inputText={questionData.tags} 
            onChangeValue={handleInputChange}
            isRTL={isArabic(questionData.language)}
          />
        </div>

        {/* <!-- Media Upload and Media Source Row --> */}
        <div className="grid grid-cols-2 gap-4">
          {/* Media Upload Section */}
          <div>
            <label className={`block mb-1 font-medium frm_label ${isArabic(questionData.language) ? "text-right" : ""}`}>
              Upload Media For Question (optional)
            </label>
            <div className="border rounded-lg px-2 py-1 frm_input item-center flex">
              <div className="flex items-center gap-2 w-full min-w-0">
                <input
                  type="file"
                  id={fileInputId}
                  name="media"
                  accept=".jpg,.jpeg,.png,.mp4"
                  className="flex-1 block text-sm text-gray-500 file:mr-4 file:py-2 file:px-4
                       file:rounded-md file:border-0 file:text-sm file:font-semibold
                       file:bg-gray-200 file:text-gray-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  onChange={handleFileChange}
                  disabled={isMediaUploading}
                />
                {isMediaUploading && (
                  <div className={`flex items-center text-blue-600 ${isArabic(questionData.language) ? "mr-2" : "ml-2"}`}>
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                    <span className="text-sm">Uploading...</span>
                  </div>
                )}
                {previewUrl && !isMediaUploading && (
                  <button
                    title="Delete uploaded media"
                    className={`text-[#D70010] text-[21px] flex-shrink-0 ${isArabic(questionData.language) ? "mr-auto" : "ml-auto"}`}
                    onClick={deleteMedia}
                    type="button"
                  >
                    <i className="fas fa-trash"></i>
                  </button>
                )}
              </div>
            </div>
            
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs text-gray-500">JPG, PNG, MP4 can be uploaded</span>
            {fileInputError && (
              <div className="text-xs text-red-600 mt-2">
                <div className="flex items-center">
                  {fileInputError}
                </div>
              </div>
            )}
            </div>
            
          </div>

          {/* Media Source Section */}
          <div className="mt-4 py-1">
            <label className={`block mb-1 font-medium frm_label ${isArabic(questionData.language) ? "text-right" : ""}`}>
              Media Source
            </label>
            <Input
              type="text"
              classList="w-full px-3 py-2 frm_input"
              name="media_source"
              placeholder="Media Source"
              inputText={questionData.media_source}
              onChangeValue={handleInputChange}
              isRTL={isArabic(questionData.language)}
            />
          </div>
        </div>
        {/* <!-- Question Text --> */}
      </div>
      <div className="px-6 py-2">
       
        <div>
          <h1
            style={{
              fontSize: "14px",
              marginBottom: "1rem",
              fontWeight: "bold",
              ...(isArabic(questionData.language) && { textAlign: "right" })
            }}
          >
            Question Text <span className="text-red-500">*</span>
          </h1>
          <CkEditorWrapper 
            value={editorData} 
            onChange={handleEditorChange}
            isRTL={isArabic(questionData.language)}
          />
          {submitClicked && (!editorData || editorData.trim().length === 0) && (
            <p className="text-red-500 text-sm mt-1">Question text is required</p>
          )}
        </div>
      </div>
      <div className="border-b border-gray-300 pb-2 p-6 space-y-4 ">
        
      </div>
      <div className="p-6 space-y-4 w-1/2">

             {/* Matching Question Column Headers */}
        {qtype === "Matching" && (
          <div className="flex flex-col space-y-1">
            <Input
              type="text"
              classList="px-3 py-2 frm_input"
              labelText="Column Headers (comma-separated, e.g. Option, Match)"
              name="columnsHeader"
              placeholder="Enter column headers, separated by commas"
              inputText={questionData.options?.column}
              onChangeValue={handleInputChange}
              isRTL={isArabic(questionData.language)}
            />
          </div>
        )}

        {/* Likert Scale Configuration */}
        {/* {qtype === "LikertScale" && (
          <div className="flex flex-col space-y-3">
            <Input
              type="number"
              classList="px-3 py-2 frm_input text-right"
              labelText="Maximum Scale Value (e.g., 5) "
              name="scaleMax"
              mandatory = "true"

              placeholder="Enter maximum scale value"
              inputText={questionData.options?.max || ""}
              maxValue={5}
              onChangeValue={handleInputChange}
            />
            <Input
              type="text"
              classList="px-3 py-2 frm_input"
              labelText="Left Label (e.g., Very Dissatisfied)"
              name="scaleLabelLeft"
              mandatory = "true"

              placeholder="Enter left label"
              inputText={questionData.options?.labelLeft || ""}
              onChangeValue={handleInputChange}
            />
            <Input
              type="text"
              classList="px-3 py-2 frm_input"
              labelText="Right Label (e.g., Very Satisfied)"
              name="scaleLabelRight"
              mandatory = "true"
              placeholder="Enter right label"
              inputText={questionData.options?.labelRight || ""}
              onChangeValue={handleInputChange}
            />
          </div>
        )} */}
        </div>
      {/* <div className="space-y-4 bg-gray-50 p-4 rounded"> */}
      <div className="p-6 ">
        <div className="px-6 py-2 bg-gray-100 rounded-md">
          {/* Validation Messages for Options */}
          {submitClicked && questionData.options?.choices.length < 2 && (
            <p className="text-red-500 text-sm mb-2">⚠️ At least 2 options are required to submit</p>
          )}

          {submitClicked && 
           qtype !== "Ranking" && 
           qtype !== "Matching" && 
           questionData.options?.choices.length >= 2 && 
           questionData.answer?.length === 0 && (
            <p className="text-red-500 text-sm mb-2">⚠️ Please select at least one correct answer</p>
          )}

          {submitClicked && 
           questionData.options?.choices.length >= 2 && 
           questionData.options?.choices.some((opt) => !opt.label || opt.label.trim() === "") && (
            <p className="text-red-500 text-sm mb-2">⚠️ All option labels must be filled</p>
          )}

          {qtype === "Matching" ? (
            <div className="grid grid-cols-2 gap-4">
              {/* Column A */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold">Column A</h3>
                </div>
                <div className="space-y-2">
                  {questionData.options?.choices?.map((option, index) => (
                    (option?.column === "A" || !option?.column) ? (
                      <div key={`opt_A_${index}`}>
                        <OptionsComp
                            columnTypes={ columnTypes}
                            column={option?.column}
                            fromAddLanguageQuestion={true}
                          key={"opt_" + index}
                          id={index}
                          option={option}
                          qtype={qtype}
                          handleOptionChange={handleOptionChange}
                          removeOption={() => {}}
                          tickmarks={true}
                          mediaUpload={handleOptionMediaUpload}
                          isRTL={isArabic(questionData.language)}
                          lang={questionData.language}
                          validFields={validFields}
                          submitClicked={submitClicked}
                          isUploading={uploadingOptionId === index}
                        />
                      </div>
                    ) : null
                  ))}
                </div>
              </div>
              {/* Column B */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold">Column B</h3>
                </div>
                <div className="space-y-2">
                  {questionData.options?.choices?.map((option, index) => (
                    option?.column === "B" ? (
                      <div key={`opt_B_${index}`}>
                        <OptionsComp
                          column={option?.column}
                          key={"opt_" + index}
                          columnTypes={columnTypes}
                          fromAddLanguageQuestion={true}
                          id={index}
                          option={option}
                          qtype={qtype}
                          handleOptionChange={handleOptionChange}
                          removeOption={() => {}}
                          tickmarks={true}
                          mediaUpload={handleOptionMediaUpload}
                          isRTL={isArabic(questionData.language)}
                          lang={questionData.language}
                          validFields={validFields}
                          submitClicked={submitClicked}
                          isUploading={uploadingOptionId === index}
                        />
                      </div>
                    ) : null
                  ))}
                </div>
              </div>
            </div>
          ) : (
            questionData.options?.choices?.map((option, index) => (
              <OptionsComp
                key={"opt_" + index}
                fromAddLanguageQuestion={true}
                id={index}
                option={option}
                qtype={qtype}
                handleOptionChange={handleOptionChange}
                removeOption={() => {}}
                tickmarks={true}
                mediaUpload={handleOptionMediaUpload}
                isRTL={isArabic(questionData.language)}
                columnTypes={columnTypes}
                lang={questionData.language}
                validFields={validFields}
                submitClicked={submitClicked}
                isUploading={uploadingOptionId === index}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

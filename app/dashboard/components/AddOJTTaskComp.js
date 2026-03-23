import Button from "@/components/Button";
import Input from "@/components/InputBox";
import CkEditorWrapper from "@/components/CkEditorWrapper";
import {
  getMediaFileSteem,
  uploadGlobalMedia,
  deleteGlobalMedia,
} from "@/modules/global/api";
import { useEffect, useState, useRef, useCallback } from "react";
import { useSession } from "next-auth/react";
import NotificationBar from "@/components/NotificationBar";

export default function AddOJTTaskComp({
  data,
  id,
  updatedData,
  submitClick,
  deleteLanguage,
  hasTitleError,
  hasDescriptionError,
  hasExternalLinkError,
  hasExternalLinkTooLongError,
  hasMediaSourceTooLongError,
}) {
  const { data: session } = useSession();
  const [editorData, setEditorData] = useState(data.description);
  const [OJTTaskData, setOJTTaskData] = useState(data);
  const [mediaName, setMediaName] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [mediaFile, setMediaFile] = useState(null); // Store the actual File object

  const [fileInputError, setFileInputError] = useState("");
  const [isMediaUploading, setIsMediaUploading] = useState(false);
  const isInitialMount = useRef(true);
  const isSyncingFromProps = useRef(false);
  const prevDataRef = useRef(data);
  const fileDialogOpenedRef = useRef(false);
  const restoreFileTimeoutRef = useRef(null);
  const persistentRestoreIntervalRef = useRef(null);

  const [validFields, setValidFields] = useState({
    title: false,
    language: false,
    description: false,
    external_reference_link: false,
    external_reference_link_too_long: false,
    media_source_too_long: false,
  });

  // Maximum length for external_reference_link (database column limit)
  const MAX_EXTERNAL_REFERENCE_LINK_LENGTH = 1000;
  const MAX_MEDIA_SOURCE_LENGTH = 1000;

  // Function to detect if language is Arabic
  const isArabic = (language) => {
    return language?.toLowerCase().startsWith("ar");
  };

  // Get RTL styles for Arabic language
  const getRTLStyles = () => {
    return isArabic(OJTTaskData.language) ? {
      direction: "rtl",
      textAlign: "right"
    } : {};
  };

  // Only update state when data prop actually changes
  useEffect(() => {
    // Compare using JSON.stringify to check if content actually changed
    const dataChanged = JSON.stringify(data) !== JSON.stringify(prevDataRef.current);
    
    if (dataChanged) {
      isSyncingFromProps.current = true;
      prevDataRef.current = data;
      setOJTTaskData(data);
      setEditorData(data.description || "");
    }
    
    if (data.media_url && dataChanged) {
      getMediaFile(data.media_url);
    }
  }, [data]);

  // Handle data updates to parent component
  useEffect(() => {
    // Skip the initial mount to prevent calling updatedData on component mount
    if (isInitialMount.current) {
      isInitialMount.current = false;
      prevDataRef.current = data;
      return;
    }
    
    // If we're syncing from props, reset the flag and don't call updatedData
    if (isSyncingFromProps.current) {
      isSyncingFromProps.current = false;
      return;
    }
    
    // Only call updatedData if OJTTaskData differs from the current data prop
    // This means the change came from user interaction, not from prop sync
    if (JSON.stringify(OJTTaskData) !== JSON.stringify(data)) {
      updatedData(OJTTaskData);
    }
  }, [OJTTaskData, data, updatedData]);
  
  const getMediaFile = async (media_url) => {
    try {
      const blob = await getMediaFileSteem(session, media_url);
      setMediaName(media_url.split("/").pop());

      // 👇 Create File from blob
      const file = new File([blob], media_url.split("/").pop(), {
        type: blob.type || "application/octet-stream",
        lastModified: Date.now(),
      });

      // Store file and name for restoration
      setMediaFile(file);

      // 👇 Assign to file input
      const fileInput = document.querySelector("#mediainput_"+ id);
      if (fileInput) {
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);
        fileInput.files = dataTransfer.files;
      }
      setPreviewUrl(getMainPreviewUrl(media_url));
    } catch (error) {
      console.error("Error fetching media file:", error);
      setMediaName("");
      setPreviewUrl("");
    }
  };

  const getMainPreviewUrl = (mediaName) => {
    return `${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${mediaName}`;
  };

  useEffect(() => {
    // Set preview if media_url exists
    if (OJTTaskData.media_url) {
      setPreviewUrl(getMainPreviewUrl(OJTTaskData.media_url));
    } else {
      setPreviewUrl("");
    }
  }, [OJTTaskData.media_url]);

  useEffect(() => {
    if (submitClick) {
      setValidFields((prev) => {
        let newValidFields = { ...prev };
        newValidFields.external_reference_link = false;
        newValidFields.external_reference_link_too_long = false;
        if (
          OJTTaskData.external_reference_link &&
          !/^https?:\/\//i.test(OJTTaskData.external_reference_link.trim())
        ) {
          newValidFields.external_reference_link = true;
        }
        // Check length
        if (
          OJTTaskData.external_reference_link &&
          OJTTaskData.external_reference_link.trim().length > MAX_EXTERNAL_REFERENCE_LINK_LENGTH
        ) {
          newValidFields.external_reference_link_too_long = true;
        }
        if (
          OJTTaskData.media_source &&
          OJTTaskData.media_source.trim().length > MAX_MEDIA_SOURCE_LENGTH
        ) {
          newValidFields.media_source_too_long = true;
        } else {
          newValidFields.media_source_too_long = false;
        }
        return newValidFields;
      });
    }
  }, [submitClick, OJTTaskData.external_reference_link, OJTTaskData.media_source]);

  // Update validation state from parent props
  useEffect(() => {
    if (hasExternalLinkError !== undefined) {
      setValidFields((prev) => ({
        ...prev,
        external_reference_link: hasExternalLinkError,
      }));
    }
    if (hasExternalLinkTooLongError !== undefined) {
      setValidFields((prev) => ({
        ...prev,
        external_reference_link_too_long: hasExternalLinkTooLongError,
      }));
    }
    if (hasMediaSourceTooLongError !== undefined) {
      setValidFields((prev) => ({
        ...prev,
        media_source_too_long: hasMediaSourceTooLongError,
      }));
    }
  }, [hasExternalLinkError, hasExternalLinkTooLongError, hasMediaSourceTooLongError]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setOJTTaskData((prev) => ({
      ...prev,
      [name]: value
    }));
    if (name === "media_source") {
      const normalizedLength = value ? value.trim().length : 0;
      setValidFields((prev) => ({
        ...prev,
        media_source_too_long: normalizedLength > MAX_MEDIA_SOURCE_LENGTH,
      }));
    }
  };

  const handleEditorChange = (value) => {
    setEditorData(value);
    setOJTTaskData((prev) => ({
      ...prev,
      description: value
    }));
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
      
      const fileInput = document.getElementById("mediainput_" + id);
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
  }, [OJTTaskData, mediaName, mediaFile, id]);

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
      
      const fileInput = document.getElementById("mediainput_" + id);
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
  }, [OJTTaskData, mediaName, mediaFile, id, startPersistentRestore]);

  // Function to restore file input if canceled
  const restoreFileInputIfCanceled = useCallback(async () => {
    if (!fileDialogOpenedRef.current) return;
    
    const fileInput = document.getElementById("mediainput_" + id);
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
  }, [OJTTaskData, mediaName, mediaFile, id, startPersistentRestore]);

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
    if(file == undefined && mediaFile != null && mediaFile instanceof File){
      // setMediaFile(file);
    setMediaName(mediaFile.name);

    // 👇 Assign to file input
    const fileInput = document.getElementById("mediainput_" + id);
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
        if (typeof window !== "undefined" && "DataTransfer" in window) {
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(mediaFile);
          fileInput.files = dataTransfer.files;
        }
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
    const isImage = file.type === "image/jpeg" || file.type === "image/png";
    const isVideo = file.type === "video/mp4";

    setPreviewUrl("");

    // Type check
    if (!allowedTypes.includes(file.type)) {
      const errorMsg = "Only JPG, PNG, or MP4 files are allowed.";
      setFileInputError(errorMsg);
      
      // Clear file input on validation error
      const fileInput = document.getElementById("mediainput_" + id);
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
    
    setIsMediaUploading(true);
    
    // Upload image directly without dimension checks
    if (isImage) {
      try {
        const formData = new FormData();
        formData.append("media", file);
        const uploadedMedia = await uploadGlobalMedia(session, formData);
        if (uploadedMedia.success) {
          setMediaName(file.name);
          // Determine media type from file type (fallback to API response if needed)
          const detectedMediaType = isImage ? "image" : isVideo ? "video" : uploadedMedia.mediaType || "image";
          const updatedDataObj = {
            ...OJTTaskData,
            media_type: detectedMediaType,
            media_url: uploadedMedia.filename,
          };
          setOJTTaskData(updatedDataObj);
          setPreviewUrl(getMainPreviewUrl(uploadedMedia.filename));
          // Update parent component
          updatedData(updatedDataObj);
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
        setMediaFile(null);
        
        // Clear file input on error
        const fileInput = document.getElementById("mediainput_" + id);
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
      return;
    }
    
    // For video (mp4), skip dimension check
    if (isVideo) {
      try {
        const formData = new FormData();
        formData.append("media", file);
        const uploadedMedia = await uploadGlobalMedia(session, formData);
        if (uploadedMedia.success) {
          setMediaName(file.name);
          // Determine media type from file type (fallback to API response if needed)
          const detectedMediaType = isImage ? "image" : isVideo ? "video" : uploadedMedia.mediaType || "image";
          const updatedDataObj = {
            ...OJTTaskData,
            media_type: detectedMediaType,
            media_url: uploadedMedia.filename,
          };
          setOJTTaskData(updatedDataObj);
          setPreviewUrl(getMainPreviewUrl(uploadedMedia.filename));
          // Update parent component
          updatedData(updatedDataObj);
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
        setMediaFile(null);
        
        // Clear file input on error
        const fileInput = document.getElementById("mediainput_" + id);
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
  };

  const deleteMedia = async () => {
    if (OJTTaskData.media_url) {
      try {
        await deleteGlobalMedia(session, OJTTaskData.media_url);
      } catch (error) {
        setFileInputError(
          error?.response?.data?.message ||
            error?.message ||
            "Failed to delete media. Please try again."
        );
      }
    }
    const updatedDataObj = {
      ...OJTTaskData,
      media_url: "",
      media_type: ""
    };
    setOJTTaskData(updatedDataObj);
    setMediaName("");
    setPreviewUrl("");
    setMediaFile(null);
    
    // Clear file input value
    const fileInput = document.getElementById("mediainput_" + id);
    if (fileInput) {
      fileInput.value = '';
    }
    
    // Update parent component
    updatedData(updatedDataObj);
  };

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
    
    const fileInput = document.getElementById("mediainput_" + id);
    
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
  }, [restoreFileInputIfCanceled, id]);

  return (
    <div 
      className="bg-white rounded-lg shadow-lg w-full overflow-hidden"
      style={getRTLStyles()}
    >
      <div className="border-b border-gray-300 pb-2 p-6 space-y-4 "></div>
      {/* <!-- Modal Body --> */}
      <div
        onClick={() => {
          deleteLanguage();
        }}
        className={`mt-2 mx-6 p-2 text-xl cursor-pointer ${isArabic(OJTTaskData.language) ? "text-left" : "text-right"}`}
      >
        <i className="fas fa-trash text-[#D70010]" />
      </div>
      <div className="p-6 space-y-4 grid grid-cols-2 gap-4  pb-2">
        {/* <!-- OJTTask Language --> */}
        <div>
          <label className={`block mb-1 font-medium frm_label ${isArabic(OJTTaskData.language) ? "text-right" : ""}`}>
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
            isRTL={isArabic(OJTTaskData.language)}
          ></Input>
        </div>
        {/* <!-- OJTTask Text --> */}
        <div>
          <Input
            type="text"
            classList="w-full px-3 py-2 frm_input"
            labelText={"Title"}
            name={"title"}
            mandatory = "true"
            placeholder={OJTTaskData.title ? OJTTaskData.title : "OJT Task Title"}
            inputText={OJTTaskData.title}
            onChangeValue={handleInputChange}
            isRTL={isArabic(OJTTaskData.language)}
          ></Input>
          {submitClick && OJTTaskData.title.trim() === "" && (
            <p className={`text-red-500 text-xs mt-1 ${isArabic(OJTTaskData.language) ? "text-right" : ""}`}>title is required</p>
          )}
        </div>

        <div className="flex flex-col space-y-1">
          <label className={`text-sm font-semibold text-gray-700 ${isArabic(OJTTaskData.language) ? "text-right" : ""}`}>
            Media (Image/Video)
          </label>
          <div className="flex flex-col border rounded-lg px-2 py-2 frm_input">
            <div className="flex items-center gap-2">
              <input
                id={"mediainput_"+ id}
                type="file"
                name="media"
                accept=".jpg,.jpeg,.png,.mp4"
                className="block text-sm text-gray-500 file:mr-4 file:py-2 file:px-4
                       file:rounded-md file:border-0 file:text-sm file:font-semibold
                       file:bg-gray-200 file:text-gray-700 cursor-pointer flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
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
                <div className={`flex items-center text-blue-600 ${isArabic(OJTTaskData.language) ? "mr-2" : "ml-2"}`}>
                  <i className="fas fa-spinner fa-spin mr-2"></i>
                  <span className="text-sm">Uploading...</span>
                </div>
              )}
              {previewUrl && !isMediaUploading && (
                <button
                  title="Delete"
                  className={`text-[#D70010] text-[21px] ${isArabic(OJTTaskData.language) ? "mr-auto" : "ml-auto"} flex-shrink-0`}
                  onClick={deleteMedia}
                  type="button"
                  style={{ display: "inline-block" }}
                >
                  <i className="fas fa-trash"></i>
                </button>
              )}
            </div>
            <div className="flex flex-col mt-3">  
              <span className="text-xs text-gray-500">JPEG, PNG, MP4 can be uploaded</span>
              {fileInputError && (
                <span className="text-xs text-red-600 mt-1">{fileInputError}</span>
              )}
            </div>
          </div>
          {/* <span className="text-xs text-gray-500">JPG, PNG, MP4 can be uploaded</span> */}
        </div>
        <div>
          <label className="block mb-1 font-medium frm_label">
            Media Source
            {validFields.media_source_too_long && (
              <span className="text-red-500 text-xs ml-2">
                (exceeds {MAX_MEDIA_SOURCE_LENGTH} characters limit reduce the length)
              </span>
            )}
          </label>
          <Input
            type="text"
            classList={`w-full px-3 py-2 frm_input ${validFields.media_source_too_long ? "border-red-500" : ""}`}
            name="media_source"
            placeholder="Media Source"
            inputText={OJTTaskData.media_source}
            onChangeValue={handleInputChange}
          />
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
      </div>
      
      {/* <div className=" pb-2 p-6 space-y-4 "></div> */}
      {/* <!-- OJTTask Type --> */}
      <div className="p-6 space-y-4 w-full gap-4">
        
      <div>
          <Input
            type="text"
            classList={`w-full px-3 py-2 frm_input ${validFields.external_reference_link || validFields.external_reference_link_too_long ? "border-red-500" : ""}`}
            labelText={"External reference link"}
            name={"external_reference_link"}
            placeholder={
              OJTTaskData.refLink
                ? OJTTaskData.refLink
                : "External reference link"
            }
            inputText={OJTTaskData.external_reference_link}
            onChangeValue={handleInputChange}
            isRTL={isArabic(OJTTaskData.language)}
          ></Input>
          {submitClick && OJTTaskData.external_reference_link && validFields.external_reference_link && (
            <p className={`text-red-500 text-xs mt-1 ${isArabic(OJTTaskData.language) ? "text-right" : ""}`}>Link must start with http:// or https://</p>
          )}
          {submitClick && OJTTaskData.external_reference_link && validFields.external_reference_link_too_long && (
            <p className={`text-red-500 text-xs mt-1 ${isArabic(OJTTaskData.language) ? "text-right" : ""}`}>
              URL is too long (max {MAX_EXTERNAL_REFERENCE_LINK_LENGTH} characters). Please use a shorter URL.
            </p>
          )}
          {OJTTaskData.external_reference_link && !validFields.external_reference_link_too_long && (
            <div className={`text-xs text-gray-500 mt-1 ${isArabic(OJTTaskData.language) ? "text-right" : ""}`}>
              {OJTTaskData.external_reference_link.length}/{MAX_EXTERNAL_REFERENCE_LINK_LENGTH} characters
              {OJTTaskData.external_reference_link.length > MAX_EXTERNAL_REFERENCE_LINK_LENGTH && (
                <span className="text-red-500 ml-2">(Exceeds limit)</span>
              )}
            </div>
          )}
        </div>
        {/* <!-- Tags --> */}

        <Input
          type="text"
          classList="w-full px-3 py-2 frm_input"
          labelText={"Tags (comma-separated)"}
          name={"tags"}
          placeholder={"Enter tags, separated by commas"}
          inputText={OJTTaskData.tags}
          onChangeValue={handleInputChange}
          isRTL={isArabic(OJTTaskData.language)}
        ></Input>
      </div>

      <main className="p-6">
        <h1 
          style={{ 
            marginBottom: "1rem",
            ...(isArabic(OJTTaskData.language) && { textAlign: "right" })
          }}
        >
          Task Description <span className="text-red-500">*</span>
        </h1>
        <CkEditorWrapper
          value={editorData}
          onChange={handleEditorChange}
          submitClick={submitClick}
          maxLength={1000}
          isRTL={isArabic(OJTTaskData.language)}
        />
        {/* <RichTextEditor  /> */}
      </main>
    </div>
  );
}

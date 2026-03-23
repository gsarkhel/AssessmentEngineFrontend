"use client";

import InputBox from "@/components/InputBox";
import React, { useEffect, useState, useCallback, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useRouter, useSearchParams } from "next/navigation";
import Button from "@/components/Button";
import NotificationBar from "@/components/NotificationBar";
import { importOJTTemplateApi, previewImportOJTTemplateApi, confirmImportOJTTemplateApi } from "@/modules/OJTTask_List/api";
import { exportOJTClientTemplateApi } from "@/modules/OJTTask/api";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";
import { showLoader, hideLoader } from "@/store/slices/global";
import OJTImportPreviewModal from "@/components/OJTImportPreviewModal";

export default function ImportOJT() {
  const [selectedLanguage, setSelectedLanguage] = useState("");
  const [file, setFile] = useState(null);
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [importResult, setImportResult] = useState(null);
  const [error, setError] = useState(null);
  const [errorList, setErrorList] = useState([]);
  const [notificationMsg, setnotificationMsg] = useState("");
  const [notificationShow, setNotificationShow] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewTasks, setPreviewTasks] = useState([]);
  const [previewData, setPreviewData] = useState(null);
  const [previewId, setPreviewId] = useState(null);
  const [tasksToImport, setTasksToImport] = useState([]);
  const [canSubmit, setCanSubmit] = useState(false);
  const { languages } = useSelector((state) => state?.global);
  const dispatch = useDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tasklist_id = searchParams.get('tasklist_id');
  
  // Refs for file cancellation handling
  const fileDialogOpenedRef = useRef(false);
  const restoreFileTimeoutRef = useRef(null);
  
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

  // Update apiSession whenever authentication data changes
  useEffect(() => {
    const session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo]);

  // Transform API task data to match OJTTaskPreview format
  // Returns all tasks as separate items (no grouping by task_id)
  const transformTaskData = (apiTasks) => {
    if (!apiTasks || !Array.isArray(apiTasks)) return [];
    
    // Helper function to infer media type from file extension
    const inferMediaType = (mediaUrl, existingType) => {
      if (existingType) return existingType;
      if (!mediaUrl) return null;
      
      const url = mediaUrl.toLowerCase();
      if (url.match(/\.(jpg|jpeg|png|gif|webp)$/)) return "image";
      if (url.match(/\.(mp4|webm|ogg|mov|avi)$/)) return "video";
      return null;
    };
    
    // Transform each task as a separate item (no grouping)
    return apiTasks.map((task) => {
      const taskId = task.task_id || task.id;
      const mediaUrl = task.media_url || null;
      const inferredMediaType = inferMediaType(mediaUrl, task.media_type);
      
      return {
        id: `${taskId}_${task.language_code || task.language || 'en'}`,
        title: task.title || task.task_title || '',
        description: task.task || task.description || task.task_description || '',
        language: task.language_code || task.language || 'en',
        media_url: mediaUrl,
        media_type: inferredMediaType,
        reference_type: task.reference_type || null,
        reference_source: task.reference_source || null,
        link_url: task.link_url || null,
        external_reference_link: task.external_reference_link || task.link_url || null,
        media_source: task.media_source || null,
        tags: task.tags || null,
        freeTextadded: task.free_text_added || task.freeTextadded || 0,
        translated: [], // No translations in import preview - show all as separate items
        status: task.status || 'valid',
        exists: task.exists || false,
        existing_id: task.existing_id || null,
        task_id: taskId, // Keep original task_id for reference
      };
    });
  };

  const handleImport = async () => {
    if (!file) {
      setError("Please upload a file before importing.");
      setnotificationMsg("Please upload a file before importing.");
      setNotificationShow(true);
      return;
    }

    if (!apiSession) {
      setError("Please log in to import OJT tasks.");
      setnotificationMsg("Please log in to import OJT tasks.");
      setNotificationShow(true);
      return;
    }

    if (!tasklist_id) {
      setError("Task List ID is required for import. Please navigate from the OJT Task List page.");
      setnotificationMsg("Task List ID is required for import.");
      setNotificationShow(true);
      return;
    }

    setIsImporting(true);
    setProgress(0);
    setError(null);
    setErrorList([]);
    setImportResult(null);
    setnotificationMsg("");
    setNotificationShow(false);
    setCanSubmit(false);

    try {
      // Create FormData for file upload
      const formData = new FormData();
      formData.append('file', file);
      if (selectedLanguage) {
        formData.append('language', selectedLanguage);
      }

      // Simulate progress during upload
      const progressInterval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return prev;
          }
          return prev + 10;
        });
      }, 200);

      // Call the preview import API
      const result = await previewImportOJTTemplateApi(apiSession, formData, tasklist_id);
      
      clearInterval(progressInterval);
      setProgress(100);
      
      // Check if the API response contains errors
      const hasErrors = result && Array.isArray(result.errors) && result.errors.length > 0;
      if (hasErrors) {
        setError(result.errors.join(', '));
        setErrorList(result.errors);
        setImportResult(null);
        setCanSubmit(false);
        return;
      }
      
      // Check for any error messages in the response
      if (result && result.message && (result.message.toLowerCase().includes('error') || result.message.toLowerCase().includes('failed'))) {
        setError(result.message);
        setImportResult(null);
        setCanSubmit(false);
        return;
      }
      
      // Check for validation errors or import issues
      if (result && (result.validationErrors || result.importErrors || (Array.isArray(result.errors) && result.errors.length > 0))) {
        const errorMessages = [];
        if (result.validationErrors) errorMessages.push(...result.validationErrors);
        if (result.importErrors) errorMessages.push(...result.importErrors);
        if (result.errors) errorMessages.push(...result.errors);
        
        setError(errorMessages.join(', '));
        setErrorList(errorMessages);
        setImportResult(null);
        setCanSubmit(false);
        return;
      }
      
      // Check for invalid tasks in preview data
      const tasksToCheck = result.tasks_to_import || result.tasks || [];
      const hasInvalidTasks = tasksToCheck.some(task => task.status === 'invalid' || task.status === 'error');
      
      // Only set success result if no errors detected and no invalid tasks
      if (hasInvalidTasks) {
        setError("Some tasks have validation errors. Please review and fix them before importing.");
        setErrorList(["One or more tasks have validation errors"]);
        setImportResult(null);
        setCanSubmit(false);
        return;
      }
      
      setImportResult(result);
      setError(null);
      setErrorList([]);
      setPreviewData(result);
      setPreviewId(result.preview_id);
      setTasksToImport(tasksToCheck);
      setCanSubmit(true);
    } catch (error) {
      console.error('Import error:', error);
      const errorData = error.response?.data;
      if (errorData && Array.isArray(errorData.errors) && errorData.errors.length > 0) {
        setError(errorData.message || "Import failed due to errors");
        setErrorList(errorData.errors);
      } else {
        setError(errorData?.message || error.message || 'Import failed');
        setErrorList([]);
      }
      setImportResult(null);
      setCanSubmit(false);
    } finally {
      setIsImporting(false);
    }
  };

  const handleLanguageChange = (e) => {
    setSelectedLanguage(e.target.value);
  };
  
  const deleteMedia = () => {
    setFile(null);
    setCanSubmit(false);
    setError(null);
    setErrorList([]);
    setImportResult(null);
    setPreviewData(null);
    setPreviewId(null);
    setTasksToImport([]);
  };
  
  // Helper function to restore file to input
  const restoreFileToInput = useCallback((fileToRestore, fileInput) => {
    try {
      if (typeof window !== "undefined" && "DataTransfer" in window && fileToRestore) {
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(fileToRestore);
        fileInput.files = dataTransfer.files;
        return true;
      }
    } catch (err) {
      console.info("Unable to restore file input:", err);
    }
    return false;
  }, []);
  
  // Function to restore file input if canceled
  const restoreFileInputIfCanceled = useCallback(() => {
    if (!fileDialogOpenedRef.current) return;
    
    const fileInput = document.querySelector('input[type="file"][name="media"]');
    if (!fileInput) {
      // Retry after short delay
      restoreFileTimeoutRef.current = setTimeout(() => {
        restoreFileInputIfCanceled();
      }, 50);
      return;
    }
    
    // Check if file input is empty (user canceled)
    const hasNoFile = !fileInput.files || fileInput.files.length === 0;
    const hasExistingFile = !!file;
    
    // If input is empty but we have existing file, restore it
    if (hasNoFile && hasExistingFile) {
      const restored = restoreFileToInput(file, fileInput);
      if (restored) {
        fileDialogOpenedRef.current = false;
        return;
      }
    } else if (!hasNoFile) {
      // File was selected (not canceled), just reset flag
      fileDialogOpenedRef.current = false;
    } else {
      // No file and no existing file, just reset flag
      fileDialogOpenedRef.current = false;
    }
  }, [file, restoreFileToInput]);
  
  const handleFileChange = async (e) => {
    fileDialogOpenedRef.current = false; // Reset dialog state since change event fired
    
    if (!e || !e.target) return;
    
    const fileTemp = e.target.files && e.target.files[0];
    
    // Only process if a file was actually selected
    // If user cancels, onChange typically doesn't fire, but if it does with no file,
    // we don't want to clear existing file - user should use delete button for that
    if (!fileTemp) {
      // If no file selected but we have an existing file, restore it
      if (file) {
        const fileInput = e.target;
        restoreFileToInput(file, fileInput);
      }
      return;
    }
    
    // File was selected, update state
    setFile(fileTemp);
    setCanSubmit(false);
    setError(null);
    setErrorList([]);
    setImportResult(null);
    setPreviewData(null);
    setPreviewId(null);
    setTasksToImport([]);
  };
  
  // Restore file input after cancel if we have existing file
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

    const handleFileInputClick = () => {
      // Track that dialog is opening
      fileDialogOpenedRef.current = true;
      
      // Clear any existing restore timeout
      if (restoreFileTimeoutRef.current) {
        clearTimeout(restoreFileTimeoutRef.current);
        restoreFileTimeoutRef.current = null;
      }
    };

    // Use a function to get the file input to ensure we always get the current one
    const getFileInput = () => document.querySelector('input[type="file"][name="media"]');
    
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    
    const fileInput = getFileInput();
    
    window.addEventListener('focus', handleWindowFocus);
    if (fileInput) {
      fileInput.addEventListener('blur', handleFileInputBlur);
      fileInput.addEventListener('click', handleFileInputClick);
    }
    
    return () => {
      window.removeEventListener('focus', handleWindowFocus);
      // Query again in cleanup to ensure we remove listeners from the correct element
      const currentFileInput = getFileInput();
      if (currentFileInput) {
        currentFileInput.removeEventListener('blur', handleFileInputBlur);
        currentFileInput.removeEventListener('click', handleFileInputClick);
      }
      if (restoreFileTimeoutRef.current) {
        clearTimeout(restoreFileTimeoutRef.current);
      }
    };
  }, [restoreFileInputIfCanceled]);

  // Auto-import when file is uploaded
  useEffect(() => {
    if (file && !isImporting) {
      console.log("File uploaded, starting import...");
      handleImport();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const handlePreview = async () => {
    if (!file) {
      setError("Please upload a file before previewing.");
      setnotificationMsg("Please upload a file before previewing.");
      setNotificationShow(true);
      return;
    }

    if (!apiSession) {
      setError("Please log in to preview OJT tasks.");
      setnotificationMsg("Please log in to preview OJT tasks.");
      setNotificationShow(true);
      return;
    }

      
    // Transform and set preview data and tasks
    const transformedTasks = transformTaskData(previewData.tasks_to_import || previewData.tasks || []);
    
    setPreviewTasks(transformedTasks);
    setPreviewId(previewData.preview_id);
    setTasksToImport(previewData.tasks_to_import || previewData.tasks || []);
    setShowPreview(true);
    setError(null);
  };

  const handleClosePreview = () => {
    setShowPreview(false);
  };

  const handleConfirmImport = async () => {
    console.log("confirm import - previewId:", previewId);
    console.log("confirm import - apiSession:", !!apiSession);
    
    if (!previewId) {
      console.error("No preview ID available");
      setError("No preview data available for import.");
      setnotificationMsg("No preview data available for import.");
      setNotificationShow(true);
      return;
    }

    if (!apiSession) {
      setError("Please log in to import OJT tasks.");
      setnotificationMsg("Please log in to import OJT tasks.");
      setNotificationShow(true);
      return;
    }

    if (!tasklist_id) {
      setError("Task List ID is required for import.");
      setnotificationMsg("Task List ID is required for import.");
      setNotificationShow(true);
      return;
    }

    setIsImporting(true);
    setError(null);
    setErrorList([]);
    setImportResult(null);
    setnotificationMsg("");
    setNotificationShow(false);

    try {
      console.log("Calling confirmImportOJTTemplateApi with previewId:", previewId);
      // Call the confirm import API
      const result = await confirmImportOJTTemplateApi(apiSession, {
        preview_id: previewId
        
      }, tasklist_id);
      console.log("Confirm import API result:", result);
      
      // Check if the API response contains errors array
      if (result && Array.isArray(result.errors) && result.errors.length > 0) {
        setError(result.message || "Import failed due to errors");
        setErrorList(result.errors);
        setImportResult(null);
        return;
      }
      
      // Check if the API response contains error (single error)
      if (result && result.error) {
        setError(result.error);
        setErrorList([]);
        setImportResult(null);
        return;
      }
      
      // Check for any error messages in the response
      if (result && result.message && (result.message.toLowerCase().includes('error') || result.message.toLowerCase().includes('failed'))) {
        setError(result.message);
        setErrorList(Array.isArray(result.errors) ? result.errors : []);
        setImportResult(null);
        return;
      }
      
      // Set success result
      setImportResult(result);
      setError(null);
      setErrorList([]);
      setShowPreview(false);
      
      // Redirect to OJT task list page on successful import
      setTimeout(() => {
        router.push(`/dashboard/OJTTask/list/${tasklist_id}?type=success&count=0&msg=Import completed successfully!`);
      }, 500);
      
    } catch (error) {
      console.error('Confirm import error:', error);
      const errorData = error.response?.data;
      if (errorData && Array.isArray(errorData.errors) && errorData.errors.length > 0) {
        setError(errorData.message || "Import failed due to errors");
        setErrorList(errorData.errors);
      } else {
        setError(errorData?.message || error.message || 'Import failed');
        setErrorList([]);
      }
    } finally {
      setIsImporting(false);
    }
  };

  // Show loading while checking authentication
  if (authLoading) {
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
  if (!isAuthenticated || (!apiSession && !userInfo)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Authentication Required</h1>
          <p className="text-gray-600 mb-4">Please log in to access this page.</p>
          <button 
            onClick={() => window.location.href = '/login'}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            title="Navigate to the login page"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {notificationShow && (
        <NotificationBar
          text={notificationMsg}
          onclicked={() => {
            console.log("notification - close clicked");
            setNotificationShow(false);
          }}
        ></NotificationBar>
      )}
      <div className="w-full p-6 space-y-4  " style={{ overflowY: "auto" , height: "calc(100vh - 50px)", paddingRight: "20%", paddingLeft: "20%"}}>
        <h2 className="text-xl font-semibold">Import OJT Tasks from File</h2>
   

      <InputBox
        type="file"
        name="media"
        classList="text-sm text-gray-500 
          file:mr-4 file:py-2 file:px-4
          file:rounded-l-md file:border-0
          file:text-sm file:font-semibold
          file:bg-gray-200 file:text-gray-700
          rounded-md border border-gray-300 bg-white mx-auto"
        placeholder=""
        labelText="Upload File"
        onChangeValue={handleFileChange}
        deleteMedia={deleteMedia}
      />
      <span className="text-xs text-gray-500">Only Excel format (XLS, XLSX) can be uploaded</span>
      
      {isImporting && (
        <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
          <div className="bg-blue-600 h-full transition-all duration-300 ease-in-out" style={{ width: `${progress}%` }} />
        </div>
      )}
      
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          <strong>Error:</strong> {error}
          {errorList && errorList.length > 0 && (
            <div className="mt-3">
              <strong className="block mb-2">Error Details:</strong>
              <ul className="list-disc list-inside space-y-1">
                {errorList.map((errorMsg, index) => (
                  <li key={index} className="text-sm">{errorMsg}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      
      {importResult && !error && (
        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded">
          <strong>Success:</strong> Import completed successfully!
          {importResult.importedCount && <div className="mt-2">Imported {importResult.importedCount} tasks</div>}
        </div>
      )}
       <button
                    onClick={async () => {
                      if (!apiSession) {
                        console.error('❌ No valid session available for template download');
                        setnotificationMsg('Authentication required for template download');
                        setNotificationShow(true);
                        return;
                      }

                      try {
                        console.log('🔄 Downloading OJT client template');
                        dispatch(showLoader());
                        
                        const response = await exportOJTClientTemplateApi(apiSession);
                        
                        console.log('✅ Template download successful');
                        
                        // Create blob URL and trigger download
                        if (typeof window === 'undefined' || typeof document === 'undefined') {
                          throw new Error('Browser APIs are not available. This function must be called from the client side.');
                        }
                        
                        const blob = response instanceof Blob ? response : new Blob([response], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
                        const url = window.URL.createObjectURL(blob);
                        
                        const link = document.createElement('a');
                        link.href = url;
                        link.download = 'ojt_task_import_template.xlsx';
                        document.body.appendChild(link);
                        link.click();
                        
                        // Cleanup
                        window.URL.revokeObjectURL(url);
                        document.body.removeChild(link);
                        
                        setnotificationMsg('Template downloaded successfully');
                        setNotificationShow(true);
                      } catch (error) {
                        console.error('❌ Template download failed:', error);
                        setnotificationMsg(`Template download failed: ${error.message || 'Unknown error'}`);
                        setNotificationShow(true);
                      } finally {
                        dispatch(hideLoader());
                      }
                    }}
                    className="ml-2 underline text-blue-600 bg-transparent border-none p-0 cursor-pointer whitespace-nowrap  lg:text-base"
                    id="openModalBtn"
                    title="Download the Excel template file for importing OJT tasks"
                  >
                    <i className="fas fa-download mr-1"></i>
                    Download Template
                  </button>
                  <div className="text-sm text-gray-500 mt-2">
                    <p className="font-bold">Note:</p>
                    <ul className="list-disc list-inside text-xs text-gray-500">
                      <li className="mb-2">Download the template and fill in the OJT tasks in the correct format.</li>
                      <li className="mb-2">The template is in Excel format (XLS, XLSX).</li>
                      <li className="mb-2">The <strong>Title</strong> field is required - tasks without a title cannot be imported.</li>
                      <li className="mb-2">The <strong>Task</strong> (description) field is required - tasks without a description cannot be imported.</li>
                      <li className="mb-2">If the Task ID already exists, the existing task will be updated.</li>
                      <li className="mb-2">The Task ID field is required - tasks without an ID cannot be imported.</li>
                      <li className="mb-2">Please ensure all Task IDs are valid before clicking on import button.</li>
                      <li className="mb-2">For new tasks, use IDs in the format TM0001, TM0002, and so on. For existing tasks, retain their current Task ID.</li>
                   <li className="mb-2">For new tasks, use IDs in the format TM0001, TM0002, and so on. For existing tasks, retain their current Task ID. If local language versions are added for already existing tasks, the user must use the Task ID as provided in the export file.</li>
                    </ul>
                  </div>
      <div className="flex justify-end space-x-4 p-4">
        <Button
          disabled={isImporting}
          onClicked={() => {
            router.back();
          }}
          classList="button_gen_dark cursor-pointer"
          id="cancelBtn"
          text={"Cancel"}
          tooltip="Cancel and go back to the previous page"
        ></Button>
        <Button
          onClicked={handlePreview}
          disabled={!previewId}
          classList={!previewId ? "button_gen_dark cursor-not-allowed" : "button_gen cursor-pointer"} 
          id="previewBtn"
          icon={<i className="fas fa-eye"></i>}
          text="Preview"
          tooltip={!previewId ? "Upload and process a file first to preview tasks" : "Preview the imported OJT tasks before submitting"}
        ></Button>
        <Button
          onClicked={handleConfirmImport}
          classList={!canSubmit || error ? "button_gen_dark cursor-not-allowed" : "button_gen cursor-pointer"} 
          disabled={!canSubmit || !!error}
          id="confirmImportBtn"
          text={isImporting ? "Importing..." : "Submit"}
          icon={<i className="fas fa-check"></i>}
          tooltip={!canSubmit || error ? "Fix errors and process the file first before submitting" : "Confirm and import the OJT tasks"}
        ></Button>
      </div>
      
      {/* Preview Modal */}
      <OJTImportPreviewModal
        isOpen={showPreview}
        onClose={handleClosePreview}
        onConfirmImport={handleConfirmImport}
        tasks={previewTasks}
        isImporting={isImporting}
        previewData={previewData}
      />
      </div>
    </>
  );
}

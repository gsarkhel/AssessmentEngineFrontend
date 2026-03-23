"use client";

import InputBox from "@/components/InputBox";
import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useRouter, useSearchParams } from "next/navigation";
import Button from "@/components/Button";
import { importClientTemplateApi, exportClientTemplateApi, previewImportClientTemplateApi, confirmImportClientTemplateApi } from "@/modules/question/api";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";
import { showLoader, hideLoader } from "@/store/slices/global";
import QuestionImportPreviewModal from "@/components/QuestionImportPreviewModal";
import { useModal } from "@/lib/ModalProvider";

export default function ImportQuestion() {
  const [selectedLanguage, setSelectedLanguage] = useState("");
  const [file, setFile] = useState(null);
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [importResult, setImportResult] = useState(null);
  const [error, setError] = useState(null);
  const [errorList, setErrorList] = useState([]);
  const [notificationMsg, setNotificationMsg] = useState("");
  const [notificationShow, setNotificationShow] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewQuestions, setPreviewQuestions] = useState([]);
  const [previewData, setPreviewData] = useState(null);
  const [previewId, setPreviewId] = useState(null);
  const { openModal, closeModal } = useModal();
  const { languages } = useSelector((state) => state?.global);
  const router = useRouter();
  const searchParams = useSearchParams();
  const bankIdFromQuery = searchParams?.get("bankId");
  const [bankIdFromUrl, bankSlugFromUrl] = useMemo(() => {
    if (!bankIdFromQuery) return [null, null];
    const [id, ...slugParts] = bankIdFromQuery.split("-");
    return [id || null, slugParts.length ? slugParts.join("-") : null];
  }, [bankIdFromQuery]);
  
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
  
  const [questionsToImport, setQuestionsToImport] = useState([]);
  const [canSubmit, setCanSubmit] = useState(false);
  const dispatch = useDispatch();
  const fileDialogOpenedRef = useRef(false);
  const restoreFileTimeoutRef = useRef(null);

  // Transform API question data to match QuestionPreviewRenderer format
  const transformQuestionData = (apiQuestions) => {
    return apiQuestions.map((question, index) => ({
      id: question.question_id,
      slug: `${question.question_id}-${question.language_code}`,
      group_id: question.question_id,
      title: question.question_text,
      type: mapQuestionType(question.question_type),
      options: transformOptions(question.options, question.question_type),
      media_type: null,
      media_url: null,
      reference_type: null,
      reference_source: null,
      media_source: null,
      language: question.language_code,
      tags: question.tags ? question.tags.split(',').map(tag => tag.trim()) : [],
      answer: transformAnswer(question.answer, question.question_type),
      creator: {
        id: 1,
        name: "Import User",
        email: "import@example.com"
      },
      question_banks: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null,
      available_languages: [question.language_code],
      translated: [],
      status: question.status
    }));
  };

  // Map API question types to component question types
  const mapQuestionType = (apiType) => {
    const typeMap = {
      'mc': 'MultipleChoice',
      'matching': 'Matching',
      'sequencing': 'Ranking',
      'tf': 'TrueFalse',
      'text': 'TextInput'
    };
    return typeMap[apiType] || 'MultipleChoice';
  };

  useEffect(() => {
    console.log("questionsToImport", questionsToImport);
  }, [questionsToImport, isImporting]);
  // Transform options based on question type
  const transformOptions = (options, questionType) => {
    if (!options) return {};

    const baseOptions = {
      required: options.required || false,
      multiple: options.multiple || false
    };

    if (questionType === 'mc' && options.choices) {
      return {
        ...baseOptions,
        choices: options.choices.map(choice => ({
          label: choice.label,
          value: choice.value,
          is_correct: choice.is_correct || false
        }))
      };
    }

    if (questionType === 'matching' && options.choices) {
      // For matching questions, we need to create two separate columns
      const colA = [];
      const colB = [];
      
      options.choices.forEach(choice => {
        // Add to column A (left side)
        colA.push({
          label: choice.label,
          value: choice.value,
          column: 'A'
        });
        
        // Add to column B (right side) if there's a match
        if (choice.match) {
          colB.push({
            label: choice.match,
            value: choice.match,
            column: 'B'
          });
        }
      });
      
      return {
        ...baseOptions,
        choices: [...colA, ...colB],
        columnTypes: {
          "A": "text",
          "B": "text"
        }
      };
    }

    if (questionType === 'sequencing' && options.choices) {
      return {
        ...baseOptions,
        choices: options.choices.map(choice => ({
          label: choice.label,
          value: choice.value,
          order: choice.order
        }))
      };
    }

    return baseOptions;
  };

  // Transform answer based on question type
  const transformAnswer = (answer, questionType) => {
    if (!answer) return [];

    if (questionType === 'matching') {
      return answer.map(item => ({
        left: item.part_a,
        right: item.part_b
      }));
    }

    if (questionType === 'sequencing') {
      return answer;
    }

    return answer;
  };

  // Auto-import when file is uploaded
  useEffect(() => {
    if (file && !isImporting) {
      console.log("File uploaded, starting import...");
      handleImport();
    }
  }, [file]);
  const handleImport = async () => {
    if (!file) {
      setError("Please upload a file before importing.");
      setNotificationMsg("Please upload a file before importing.");
      setNotificationShow(true);
      return;
    }

    if (!apiSession || (!apiSession.accessToken && !userInfo?.accessToken)) {
      setError("Please log in to import questions.");
      setNotificationMsg("Please log in to import questions.");
      setNotificationShow(true);
      return;
    }

    setIsImporting(true);
    setProgress(0);
    setError(null);
    setErrorList([]);
    setImportResult(null);
    setNotificationMsg("");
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

      // Call the import API
      const result = await importClientTemplateApi(apiSession, {
        file: file,
        preview: true
      });
      
      clearInterval(progressInterval);
      setProgress(100);
      
      // Check if the API response contains errors
      const hasErrors = result && Array.isArray(result.errors) && result.errors.length > 0;
      if (hasErrors) {
        setError(result.errors.join(', '));
        setImportResult(null);
        setCanSubmit(false);
        return;
      }
      
      // Check for any error messages in the response
      if (result && result.message && (result.message.toLowerCase().includes('error') || result.message.toLowerCase().includes('failed'))) {
        // setError(result.message);
        setImportResult(null);
        return;
      }
      
      // Check for validation errors or import issues
      if (result && (result.validationErrors || result.importErrors || (Array.isArray(result.errors) && result.errors.length > 0))) {
        const errorMessages = [];
        if (result.validationErrors) errorMessages.push(...result.validationErrors);
        if (result.importErrors) errorMessages.push(...result.importErrors);
        if (result.errors) errorMessages.push(...result.errors);
        
        setError(errorMessages.join(', '));
        setImportResult(null);
        setCanSubmit(false);
        return;
      }
      
      // Only set success result if no errors detected
      setImportResult(result);
      setError(null);
      // setProgress(0);
      setPreviewData(result);
      setPreviewId(result.preview_id);
      setQuestionsToImport(result.questions_to_import);
      setCanSubmit(true);
      // Only redirect on successful import
      // setTimeout(() => {
      //   router.back();
      // }, 2000);
    } catch (error) {
      console.error('Import error:', error);
      // setError(error.response?.data?.message || error.message || 'Import failed');
      //alert(`Import failed: ${error.response?.data?.message || error.message || 'Unknown error'}`);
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
    setQuestionsToImport([]);
  };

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

  const restoreFileInputIfCanceled = useCallback(() => {
    if (!fileDialogOpenedRef.current) return;

    const fileInput = document.querySelector('input[type="file"][name="media"]');
    if (!fileInput) {
      restoreFileTimeoutRef.current = setTimeout(() => {
        restoreFileInputIfCanceled();
      }, 50);
      return;
    }

    const hasNoFile = !fileInput.files || fileInput.files.length === 0;
    const hasExistingFile = !!file;

    if (hasNoFile && hasExistingFile) {
      const restored = restoreFileToInput(file, fileInput);
      if (restored) {
        fileDialogOpenedRef.current = false;
        return;
      }
    } else if (!hasNoFile) {
      fileDialogOpenedRef.current = false;
    } else {
      fileDialogOpenedRef.current = false;
    }
  }, [file, restoreFileToInput]);
  
  const handleFileChange = async (e) => {
    fileDialogOpenedRef.current = false;

    if (!e || !e.target) return;

    const fileTemp = e.target.files && e.target.files[0];

    if (!fileTemp) {
      if (file) {
        const fileInput = e.target;
        restoreFileToInput(file, fileInput);
      }
      return;
    }

    setFile(fileTemp);
    setCanSubmit(false);
    setError(null);
    setErrorList([]);
    setImportResult(null);
    setPreviewData(null);
    setPreviewId(null);
    setQuestionsToImport([]);
  };

  useEffect(() => {
    const handleWindowFocus = () => {
      if (fileDialogOpenedRef.current) {
        restoreFileInputIfCanceled();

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
      if (fileDialogOpenedRef.current) {
        setTimeout(() => {
          restoreFileInputIfCanceled();
        }, 100);
      }
    };

    const handleFileInputClick = () => {
      fileDialogOpenedRef.current = true;

      if (restoreFileTimeoutRef.current) {
        clearTimeout(restoreFileTimeoutRef.current);
        restoreFileTimeoutRef.current = null;
      }
    };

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

  const handlePreview = async () => {
    if (!file) {
      setError("Please upload a file before previewing.");
      setNotificationMsg("Please upload a file before previewing.");
      setNotificationShow(true);
      return;
    }

    if (!apiSession || (!apiSession.accessToken && !userInfo?.accessToken)) {
      setError("Please log in to preview questions.");
      setNotificationMsg("Please log in to preview questions.");
      setNotificationShow(true);
      return;
    }

      
      // Transform and set preview data and questions
      const transformedQuestions = transformQuestionData(previewData.questions_to_import || []);
     
      setPreviewQuestions(transformedQuestions);
      setPreviewId(previewData.preview_id);
      setQuestionsToImport(previewData.questions_to_import);
      setShowPreview(true);
      setError(null);
      
    
  };

  const handleClosePreview = () => {
    setShowPreview(false);
    // setPreviewQuestions([]);
    // setPreviewData(null);
    // setPreviewId(null);
  };

  const handleConfirmImport = async () => {
    console.log("confirm import - previewId:", previewId);
    console.log("confirm import - session:", !!apiSession);
    
    if (!previewId) {
      console.error("No preview ID available");
      setError("No preview data available for import.");
      setNotificationMsg("No preview data available for import.");
      setNotificationShow(true);
      return;
    }

    if (!apiSession || (!apiSession.accessToken && !userInfo?.accessToken)) {
      setError("Please log in to import questions.");
      setNotificationMsg("Please log in to import questions.");
      setNotificationShow(true);
      return;
    }

    setIsImporting(true);
    setError(null);
    setErrorList([]);
    setImportResult(null);
    setNotificationMsg("");
    setNotificationShow(false);

    try {
      console.log("Calling confirmImportClientTemplateApi with previewId:", previewId);
      // Call the confirm import API
      const payload = {
        preview_id: previewId
      };

      if (bankIdFromUrl) {
        payload.bank_id = bankIdFromUrl;
      }

      if (bankSlugFromUrl) {
        payload.slug = bankSlugFromUrl;
      }

      const result = await confirmImportClientTemplateApi(apiSession, payload);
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
      
      // Redirect to question list page on successful import
      setTimeout(() => {
        if(bankIdFromUrl){
          router.push("/dashboard/questions/list/" + bankIdFromUrl + "/" + bankSlugFromUrl + "?type=success&count=0&msg=Import successfully completed!");
        } else {
          router.push("/dashboard/questions/list/?type=success&count=0&msg=Import successfully completed!");
        }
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
  return (
    <div className="max- mx-auto p-6 space-y-4" style={{ overflowY: "auto" , height: "calc(100vh - 250px)", paddingRight: "10px"}}  >
      <h2 className="text-xl font-semibold">Import Question List from File</h2>
     
      {/* <div>
        <label className="block mb-1 font-medium">Question Language</label>
        <select className="w-full px-3 py-2 border border-gray-300 rounded-md" onChange={handleLanguageChange} value={selectedLanguage}>
          <option value="">Select Language</option>
          {languages?.map((option, index) => (
            <option key={index} value={option.code}>
              {option.name}
            </option>
          ))}
        </select>
      </div> */}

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
          <strong>Success:</strong> Import successfully completed!
          {/* {importResult.message && <div className="mt-2">{importResult.message}</div>} */}
          {importResult.importedCount && <div className="mt-2">Imported {importResult.importedCount} questions</div>}
        </div>
      )}

      {/* {notificationShow && notificationMsg && (
        <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded">
          <strong>Notice:</strong> {notificationMsg}
        </div>
      )} */}
       <button
                    onClick={async () => {
                      if (!apiSession || (!apiSession.accessToken && !userInfo?.accessToken)) {
                        console.error('❌ No valid session available for template download');
                        setNotificationMsg('Authentication required for template download');
                        setNotificationShow(true);
                        return;
                      }

                      try {
                        console.log('🔄 Downloading client template');
                        dispatch(showLoader());
                        
                        const response = await exportClientTemplateApi(apiSession);
                        
                        console.log('✅ Template download successful');
                        
                        // Create blob URL and trigger download
                        if (typeof window === 'undefined' || typeof document === 'undefined') {
                          throw new Error('Browser APIs are not available. This function must be called from the client side.');
                        }
                        
                        const blob = response instanceof Blob ? response : new Blob([response], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
                        const url = window.URL.createObjectURL(blob);
                        
                        const link = document.createElement('a');
                        link.href = url;
                        link.download = 'question_import_template.xlsx';
                        document.body.appendChild(link);
                        link.click();
                        
                        // Cleanup
                        window.URL.revokeObjectURL(url);
                        document.body.removeChild(link);
                        
                        setNotificationMsg('Template downloaded successfully');
                        setNotificationShow(true);
                      } catch (error) {
                        console.error('❌ Template download failed:', error);
                        setNotificationMsg(`Template download failed: ${error.message || 'Unknown error'}`);
                        setNotificationShow(true);
                      } finally {
                        dispatch(hideLoader());
                      }
                    }}
                    className="ml-2 underline text-blue-600 bg-transparent border-none p-0 cursor-pointer whitespace-nowrap  lg:text-base"
                    id="openModalBtn"
                    title="Download Excel template file for importing questions"
                  >
                    <i className="fas fa-download mr-1"></i>
                    Download Template
                  </button>
                  <div className="text-sm text-gray-500 mt-2">
<p className="font-bold">Note:</p>
                    <ul className="list-disc list-outside text-xs text-gray-500 pl-5">
                      <li className="mb-2">Download the template and fill in the questions in the correct format.</li>
                      <li className="mb-2">The template is in Excel format (XLS, XLSX).</li>
                      <li className="mb-2">For MC questions, options can either have a single correct answer (Single Choice) or multiple correct answers (Multiple Choice)</li>
                      <li className="mb-2">If the Question ID already exists, the existing question will be updated.</li>
                      <li className="mb-2">The Question ID field is required - questions without an ID cannot be imported.</li>
                      <li className="mb-2">Please ensure all Question IDs are valid before click on import button.</li>
                      <li className="mb-2">For new questions, use IDs in the format TM0001, TM0002, and so on. For existing questions, retain their current Question ID. If local language versions are added for already existing questions, the user must use the Question ID as provided in the export file.</li>
                  
                    </ul>
                  
                  </div>
      <div className="flex justify-end space-x-4 p-4">
        <Button
          disabled={isImporting}
          onClicked={() => {
            router.push("/dashboard/questions/list");
          }}
          classList="button_gen_dark cursor-pointer"
          id="cancelBtn"
          text={"Cancel"}
          tooltip="Cancel import and return to question list"
        ></Button>
        <Button
          onClicked={handlePreview}
          disabled={!previewId}
          classList={!previewId ? "button_gen_dark cursor-not-allowed" : "button_gen cursor-pointer"} 
          id="previewBtn"
          icon={<i className="fas fa-eye"></i>}
          text="Preview"
          tooltip={!previewId ? "Upload a file first to preview questions" : "Preview questions before importing"}
        ></Button>
        <Button
              onClicked={handleConfirmImport}
          classList={!canSubmit ? "button_gen_dark cursor-not-allowed" : "button_gen cursor-pointer"} 
          // className="button_gen rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
            disabled={!canSubmit}
            id="confirmImportBtn"
            text={"Submit"}
            icon={<i className="fas fa-check"></i>}
            tooltip={!canSubmit ? "Upload and preview a file first to enable import" : "Confirm and import questions from the uploaded file"}
          ></Button>
            
      </div>
      
      {/* Preview Modal */}
      <QuestionImportPreviewModal
        isOpen={showPreview}
        onClose={handleClosePreview}
        onConfirmImport={handleConfirmImport}
        questions={previewQuestions}
        isImporting={isImporting}
        previewData={previewData}
      />
    </div>
  );
}

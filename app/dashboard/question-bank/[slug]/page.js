"use client";
import { stripTags } from "@/app/utils/utils";
import Button from "@/components/Button";
import DropdownWithTags from "@/components/DropdownWithTags";
import InputBox from "@/components/InputBox";
import { getLanguages } from "@/modules/global/api";
import { createQuestionBankApi, getQuestionBankBySlugApi, updateQuestionBankBySlugApi } from "@/modules/question-bank/api";
import { getAllQuestionsApi } from "@/modules/question/api";
import { hideLoader, setBackNavigation, showLoader } from "@/store/slices/global";
import { resetQuestionsInStoreForbank, setQuestionsInStoreForbank } from "@/store/slices/question";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";
import { useRouter, useSearchParams } from "next/navigation";
import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import NotificationBar from "@/components/NotificationBar";
import { useModal } from "@/lib/ModalProvider";
import QuestionPreviewRenderer from "@/components/QuestionPreviewRenderer";
import QuestionBankPreviewModal from "@/components/QuestionBankPreviewModal";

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
  
  // Update apiSession whenever authentication data changes
  useEffect(() => {
    const session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo]);
  const searchParams = useSearchParams();
  const { slug } = React.use(params);
  const [isEdit, setIsEdit] = useState(false);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [bank, setBank] = useState(null);
  const { selectedQuestionsForBank } = useSelector((state) => state?.question);
  const [exBank, setexBank] = useState(null);
  const router = useRouter();
  const dispatch = useDispatch();
  const [notificationShow, setNotificationShow] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState("");
  const [validationErrors, setValidationErrors] = useState({});
  const { openModal, closeModal } = useModal();
useEffect(() => {
  console.log("selectedQuestionsForBank", selectedQuestionsForBank);
}, [selectedQuestionsForBank]);
useEffect(() => {
  console.log("bank", bank);
}, [isDuplicate]);
    // Validation function
  const validateFields = () => {
    const errors = {};
    
    if (!bank?.name?.trim()) {
      errors.name = "Question Bank Name is mandatory";
    }
    
    if (!bank?.description?.trim()) {
      errors.description = "Question Bank Description is mandatory";
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // All useEffect hooks must be declared before any conditional returns
  useEffect(() => {
    dispatch(setBackNavigation({ isBackEnable: true, label: "Back" }));
    if (slug === "create") {
      setIsEdit(false);
      
      // Load bank data from URL if coming back from question selection
      if (searchParams.has("_data")) {
        try {
          const bankData = JSON.parse(atob(searchParams.get("_data")));
          setBank(bankData);
          console.log("✅ Loaded bank data from URL:", bankData);
        } catch (e) {
          console.error("❌ Failed to parse bank data from URL:", e);
        }
      } else {
        // Clear any old data when creating new bank
        setBank({
          name: "",
          description: "",
          tags: "",
          id: null
        });
        // Only clear selected questions when creating new bank AND not coming back from question selection
        if (selectedQuestionsForBank.length === 0) {
          dispatch(resetQuestionsInStoreForbank());
        }
      }
    } else {
      if (apiSession) {
        setIsEdit(true);
        // Only call getBankDetails if we don't have URL data (coming back from question list)
        if (!searchParams.has("_data")) {
          getBankDetails();
        }
      }
      if (searchParams.has("_data")) {
        try {
          const bankData = JSON.parse(atob(searchParams.get("_data")));
          console.log("🔍 URL Data Analysis:");
          console.log("- Raw URL data:", searchParams.get("_data"));
          console.log("- Parsed bankData:", bankData);
          console.log("- bankData.name:", bankData.name);
          console.log("- bankData.id:", bankData.id);
          setBank(bankData);
          console.log("✅ Loaded bank data from URL:", bankData);
          
          // If URL data is incomplete, fetch complete data from API
          if (!bankData.name || !bankData.id) {
            console.log("⚠️ URL data incomplete, fetching from API");
            getBankDetails();
          }
        } catch (e) {
          console.error("❌ Failed to parse URL data:", e);
          // If URL parsing fails, fetch from API
          getBankDetails();
        }
      } else {
        dispatch(resetQuestionsInStoreForbank());
      }
    }
  }, [isAuthenticated, userInfo, apiSession]);
useEffect(() => {
  console.log("🔍 Bank State Updated:");
  console.log("- bank:", bank);
  console.log("- bank.name:", bank?.name);
  console.log("- bank.id:", bank?.id);
  console.log("- isEdit:", isEdit);
}, [bank, isEdit]);
  useEffect(() => {
    if (notificationShow) {
      setTimeout(() => {
        setNotificationShow(false);
      }, 5000);
    }
  }, [notificationShow]);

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

  const getBankDetails = async () => {
    console.log("🔄 getBankDetails() called");
    dispatch(showLoader());
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      dispatch(hideLoader());
      return;
    }
    
    try {
      console.log("✅ API session available, calling getQuestionBankBySlugApi");
      const res = await getQuestionBankBySlugApi(apiSession, slug);
      console.log("✅ getQuestionBankBySlugApi successful:", res);
      setBank({
        name: res?.data?.name,
        id: res?.data?.id,
        description: res?.data?.description,
        tags: res?.data?.tags?.toString() || "",
      });
      setexBank(res.data);
      
      console.log("✅ API session available, calling getAllQuestionsApi");
      const res1 = await getAllQuestionsApi(apiSession, {
        question_bank_id: res?.data?.id,
        per_page: "300", // Fetch all questions (increase if needed)
      });
      console.log("✅ getAllQuestionsApi successful:", res1);
      
      // Handle different response structures
      let questionsData = [];
      if (Array.isArray(res1)) {
        // Response is directly an array
        questionsData = res1;
      } else if (Array.isArray(res1.data)) {
        // Response has data property with array
        questionsData = res1.data;
      } else if (res1.data && Array.isArray(res1.data.data)) {
        // Nested data structure
        questionsData = res1.data.data;
      } else if (res1.data && Array.isArray(res1.data.questions)) {
        // Response has questions property
        questionsData = res1.data.questions;
      } else if (Array.isArray(res1.questions)) {
        // Response has questions at root level
        questionsData = res1.questions;
      } else {
        console.warn("⚠️ Unexpected response structure:", res1);
        questionsData = [];
      }
      
      console.log(`✅ Extracted ${questionsData.length} questions from API response`);
      if (!searchParams.has("_data")) dispatch(setQuestionsInStoreForbank({ banks: questionsData, modify: true }));
    } catch (error) {
      console.error("❌ API call failed:", error);
    }
    
    dispatch(hideLoader());
  };
  // console.log("bank ", bank, exBank);
  const createNewBank = async () => {
    console.log("🔄 createNewBank() called", { isEdit, bankName: bank?.name });

    // Validate fields first
    if (!validateFields()) {
      console.log("❌ Validation failed - missing required fields");
      return;
    }

    if (bank?.name?.trim()?.length > 0 && bank?.description?.trim()?.length > 0) {
      dispatch(showLoader());
      try {
        if (isEdit) {
          console.log("✅ Updating existing question bank");
          const payload = { ...bank, tags: bank.tags?.toString(), question_ids: selectedQuestionsForBank?.map((l) => l.id) };
          if (!apiSession) {
            console.error('❌ No valid session available for API calls');
            return;
          }
          console.log("✅ API session available, calling updateQuestionBankBySlugApi");
          await updateQuestionBankBySlugApi(apiSession, slug, payload);
          console.log("✅ updateQuestionBankBySlugApi successful");
          dispatch(hideLoader());
          router.push(`/dashboard/questions/list/${payload?.id}/${slug}?msg=Question Bank updated successfully`);
        } else {
          console.log("✅ Creating new question bank");
          const payload = { ...bank, tags: bank.tags?.toString(), question_ids: selectedQuestionsForBank?.map((l) => l.id) };
          if (!apiSession) {
            console.error('❌ No valid session available for API calls');
            return;
          }
          console.log("✅ API session available, calling createQuestionBankApi");
          await createQuestionBankApi(apiSession, payload);
          console.log("✅ createQuestionBankApi successful");
          dispatch(hideLoader());
          router.push("/dashboard/question-bank/list?msg=Question Bank created successfully");
        }
      } catch (error) {
        console.error("❌ API call failed:", error);
        setNotificationShow(true);
        setNotificationMsg(error?.response?.data?.message || error?.message || "Failed to save question bank. Please try again.");
        dispatch(hideLoader());
      }
    }
  };
  
  const handleCancel = () => {
    router.push("/dashboard/question-bank/list");
    dispatch(resetQuestionsInStoreForbank());
  };
  const handlePreview = () => {
    console.log("selectedQuestionsForBank", selectedQuestionsForBank);
    openModal(
      <QuestionBankPreviewModal 
        questions={selectedQuestionsForBank}
        onClose={closeModal}
      />
    );
  };
  return (
    <div>
      {/* Debug Section - Remove in production */}
      {/* <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
        <h3 className="font-semibold mb-2">Debug Information:</h3>
        <div className="text-sm">
          <p><strong>Auth Method:</strong> {authMethod}</p>
          <p><strong>Authenticated:</strong> {isAuthenticated ? 'Yes' : 'No'}</p>
          <p><strong>Has User Info:</strong> {userInfo ? 'Yes' : 'No'}</p>
          <p><strong>Has Session:</strong> {apiSession ? 'Yes' : 'No'}</p>
          <p><strong>API Session Available:</strong> {apiSession ? 'Yes' : 'No'}</p>
          <p><strong>Is Edit Mode:</strong> {isEdit ? 'Yes' : 'No'}</p>
          <p><strong>Slug:</strong> {slug}</p>
        </div>
        <button 
          onClick={() => {
            console.log("🔄 Manual trigger - calling getBankDetails()");
            getBankDetails();
          }}
          className="mt-2 px-3 py-1 bg-blue-500 text-white text-sm rounded hover:bg-blue-600"
        >
          Manual Load Bank Details
        </button>
      </div> */}
      
      <div className="bg-white rounded-lg p-6 " >
        <div className="flex items-center mb-4">
          {isEdit && (
            <span
              style={{
                background: "var(--qb-blue-lite-1)",
                color: "var(--qb-blue)",
              }}
              className=" px-4 rounded-full text-center  mr-2"
            >
              {bank?.custom_id || bank?.id}
            </span>
          )}

          <h2 className="text-xl font-medium">{isEdit ? isDuplicate? `${bank?.name}` : `${bank?.name}` : "Create New Question Bank"}</h2>
        </div>
        {notificationShow && (
          <NotificationBar
            text={notificationMsg}
            onclicked={() => {
              setNotificationShow(false);
            }}
          />
        )}
        <div className="space-y-4 w-full md:w-3/4" style={{ overflowY: "auto" , height: "calc(100vh - 250px)", paddingRight: "10px"}}>
          <div>
            <InputBox
              labelText="Question Bank Name"
              type="text"
              inputText={isDuplicate? `${bank?.name}` : bank?.name}
              mandatory = "true"
              placeholder="Enter Bank Name"
              onChangeValue={(e) => {
                setBank({ ...bank, name: e.target.value });
                // Clear validation error when user starts typing
                if (validationErrors.name) {
                  setValidationErrors({ ...validationErrors, name: null });
                }
              }}
            ></InputBox>
            {validationErrors.name && (
              <p className="text-red-500 text-sm mt-1">{validationErrors.name}</p>
            )}
          </div>
          <InputBox
            labelText="Tags (Comma separated)"
            type="text"
            placeholder="Enter tags, separated by commas"
            inputText={bank?.tags}
            onChangeValue={(e) => {
              setBank({ ...bank, tags: e.target.value });
            }}
          ></InputBox>
          <div>
            <InputBox
              labelText="Question Bank Description"
              type="text"
              mandatory = "true"
              charLimit={500}
              placeholder="Question Bank Description"
              inputText={bank?.description}
              onChangeValue={(value) => {
                setBank({ ...bank, description: value });
                // Clear validation error when user starts typing
                if (validationErrors.description) {
                  setValidationErrors({ ...validationErrors, description: null });
                }
              }}
              multiline
              noOfLines={5}
            ></InputBox>
            {validationErrors.description && (
              <p className="text-red-500 text-sm mt-1">{validationErrors.description}</p>
            )}
          </div>

          <div className="p-4 w-full flex items-center flex-col justify-center mx-auto bg-gray-100 rounded-md">
            {selectedQuestionsForBank
              ?.filter(
                (q, idx, arr) =>
                  arr.findIndex((item) => item.id === q.id) === idx
              )
              .map((q, idx) => (
                <div key={`question-${q.id}-${idx}`} className="flex w-full items-center gap-2 mb-2 border border-[#D2D2D2] rounded bg-white ">
                  <p type="text" className="flex-1 px-3 py-2 text-sm">
                    <span className=" bg-[#C0E0F6] text-[#3685C0] px-4 rounded-full text-center  mr-2">{q?.custom_id || q?.id}</span>
                    {stripTags(q.title)}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      openModal(
                        <div className="flex flex-col items-center justify-center">
                          <div className="flex justify-center items-center p-4">
                            <i className="far fa-times-circle text-red-500 text-5xl"></i>
                          </div>
                          <div className="text-center p-4">
                            <h2 className="text-2xl font-semibold mb-2">Are you Sure?</h2>
                            <p className="text-gray-500 text-sm">
                              Do you really want to remove this question from the bank?
                              <br />
                              This process cannot be undone.
                            </p>
                          </div>
                          <div className="flex justify-center items-center space-x-4 mt-2">
                            <Button
                              onClicked={closeModal}
                              classList="button_gen_dark flex items-center justify-center whitespace-nowrap text-sm lg:text-base"
                              id="cancelBtn"
                              text={"Cancel"}
                            ></Button>
                            <Button
                              onClicked={() => {
                                dispatch(
                                  setQuestionsInStoreForbank({
                                    banks: selectedQuestionsForBank?.filter(
                                      (i) => i.id !== q.id
                                    ),
                                    modify: true,
                                  })
                                );
                                closeModal();
                              }}
                              classList="flex items-center justify-center bg-red-500 gap-x-2 whitespace-nowrap text-sm lg:text-base"
                              id="removeBtn"
                              icon={<i className="fas fa-trash"></i>}
                              text={"Remove"}
                            ></Button>
                          </div>
                        </div>
                      );
                    }}
                    className="text-red-500 cursor-pointer px-3"
                  >
                    <i className="fas fa-times"></i>
                  </button>
                </div>
              ))}

            <Button
              type="button"
              onClicked={() => {
                // router.back();
                console.log("🔍 Navigating to question list with bank data:", bank);
                router.push("/dashboard/questions/list/create-bank?edit=" + slug + "&_data=" + btoa(JSON.stringify(bank)));
              }}
              classList="button_gen w-1/2"
              id="addQuestionBtn"
              text={"Add Questions"}
              title="Add questions to this question bank"
            ></Button>
          </div>

        </div>
      </div>
          <div className="flex justify-end space-x-2">
            <Button
              type="reset"
              onClicked={handleCancel}
              classList="button_gen_dark"
              id="cancelBtn"
              text={"Cancel"}
              title="Cancel and discard changes"
            ></Button>
            {isEdit && !isDuplicate && (
              <Button
                onClicked={async (e) => {
                  e.preventDefault();
                  setIsEdit(false);
                  setBank({ ...bank, name: `${bank?.name} (copy)` });
                  console.log("duplicate q Data:", selectedQuestionsForBank);
                  setIsDuplicate(true);
                }}
                classList="button_gen"
                id="duplicateBtn"
                text={"Duplicate"}
                title="Create a copy of this question bank"
              ></Button>
            )}
             <Button
                onClicked={async (e) => {
                  console.log("preview q Data:", selectedQuestionsForBank);
                  handlePreview();
                }}
                title="Preview questions added to this question bank"
                disabled={selectedQuestionsForBank.length === 0}
                classList= {`${selectedQuestionsForBank.length === 0 ? "button_gen_dark cursor-not-allowed " : "button_gen cursor-pointer "}`}
                id="previewBtn"
                text={"Preview"}
              ></Button>
            <Button
              onClicked={() => {
                createNewBank();
              }}
              type="submit"
              classList="button_gen"
              id="createBtn"
              icon={isEdit?"":<i className="far fa-plus"></i>}
              text={isEdit ? "Update" : "Create"}
              title={isEdit ? "Update the question bank" : "Create a new question bank"}
            ></Button>
          </div>
    </div>
  );
}

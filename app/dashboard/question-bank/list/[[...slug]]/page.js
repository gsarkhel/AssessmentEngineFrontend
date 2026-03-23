"use client";
import React, { useEffect, useState } from "react";

import { useRouter, useSearchParams } from "next/navigation";
import { deleteQuestionBankApi, getQuestionBanks } from "@/modules/question-bank/api";
import InfoCardSkeleton from "../../../components/loders/InfoCardSkeleton";
import TableWithFilters, { TABLE_PAGE_SIZE_OPTIONS } from "../../../components/TableWithFilters";
import { useModal } from "@/lib/ModalProvider";
import Button from "@/components/Button";
import { useDispatch, useSelector } from "react-redux";
import { resetQuestionsInStoreForbank, setQuestionsInStoreForbank } from "@/store/slices/question";
import Link from "next/link";
import InfoCard from "@/app/dashboard/components/InfoCard";
import { AssignToBankApi } from "@/modules/question/api";
import { setBackNavigation } from "@/store/slices/global";
import { setQuestionBanksInStore } from "@/store/slices/questionBank";
import ViewToggle from "@/app/dashboard/components/ViewToggle";
import VerticleLine from "@/app/dashboard/components/VerticleLine";
import NotificationBar from "@/components/NotificationBar";
import { getApiSession } from "@/app/utils/sessionHelper";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import CustomSelectDropdown from "@/components/CustomSelectDropdown";
import { getMyProfileApi } from "@/modules/user/api";

const subHeaderdata = ["Created By", "Languages", "Questions"];

export default function page({ params }) {
  const { slug: slugs } = React.use(params);
  const fromList = slugs?.length > 0 && slugs?.[0] === "addtobank";
  const fromAssessment = slugs?.length > 0 && slugs?.[0] === "create-assessment";
  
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
  
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const { openModal, closeModal } = useModal();
  const [listView, setListView] = useState(true);
  const [selectedBanks, setSelectedBanks] = useState([]);
  const { selectedQuestions } = useSelector((state) => state?.question);
  const { selectedQuestionBanks } = useSelector((state) => state?.questionBank);
  console.log(selectedBanks);

  const dispatch = useDispatch();
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(TABLE_PAGE_SIZE_OPTIONS[0]);
  const [pagination, setPagination] = useState(null);
  const [filters, setFilters] = useState({
    search: "",
    per_page: TABLE_PAGE_SIZE_OPTIONS[0].toString(),
    page: "1",
    order_by: "created_at",
    order_direction: "desc",
  });
  const [notificationShow, setNotificationShow] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState("");
  const [isErrorNotification, setIsErrorNotification] = useState(false);
  const searchParams = useSearchParams();
  const [currentUserRole, setCurrentUserRole] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUserEmail, setCurrentUserEmail] = useState(null);
  const [searchInput, setSearchInput] = useState(""); // Immediate UI update state
  
  // Update apiSession whenever authentication data changes
  useEffect(() => {
    const session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo]);

  // Fetch current user profile to check admin role and email
  useEffect(() => {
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
  }, [apiSession, userInfo]);
  
  // Check if current user can edit a question bank
  // Rules:
  // 1. Super admin can edit all question banks
  // 2. If question bank has creator data, only creator (email match) can edit
  // 3. If question bank has no creator data, allow edit (backwards compatibility for old banks)
  const canEditQuestionBank = (questionBank) => {
    // Super admin can edit all question banks
    if (isAdmin) {
      console.log("✅ Super admin - edit allowed:", questionBank.id);
      return true;
    }

    // Check if question bank has creator data
    if (!questionBank?.creator || !questionBank.creator?.email) {
      // No creator data - allow edit for backwards compatibility (old banks)
      // If you want strict enforcement, change this to return false
      console.log("⚠️ Question bank has no creator data, allowing edit (backwards compatibility):", questionBank.id);
      return true;
    }

    // Question bank has creator data - check if current user is the creator
    const creatorEmail = questionBank.creator.email;
    if (!currentUserEmail) {
      // No current user email - can't verify ownership, don't allow edit
      console.log("⚠️ No current user email, edit not allowed:", questionBank.id);
      return false;
    }

    // Check if current user email matches creator email (case-insensitive)
    const canEdit = currentUserEmail.toLowerCase() === creatorEmail.toLowerCase();
    
    console.log("🔍 Edit permission check:", {
      questionBankId: questionBank.id,
      currentUserEmail,
      creatorEmail,
      isAdmin,
      canEdit
    });

    return canEdit;
  };

  const LanguageData = [
    {
      name: "Most Recent to Oldest",
      code: "most-recent",
    },
    {
      name: "Alphabetically A-Z",
      code: "asc",
    },
    {
      name: "Alphabetically Z-A",
      code: "desc",
    },
  ];
  
  
  useEffect(() => {
    console.log("--------", searchParams.has("msg"));
    setNotificationShow(false)
    if (searchParams.has("msg")) {
      try {
        console.log(searchParams.get("msg"));
        setNotificationMsg(searchParams.get("msg"));
        setIsErrorNotification(false); // URL messages are typically success messages
        setNotificationShow(true);
      } catch (e) {
        console.info(e);
      }
    }
  }, [searchParams]);
  
  useEffect(() => {
    console.log("notificationShow useEffect triggered:", notificationShow)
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
  
  // Initialize selectedBanks when coming from assessment creation
  useEffect(() => {
    if (fromAssessment && selectedQuestionBanks) {
      setSelectedBanks(selectedQuestionBanks);
    } else if (!fromAssessment) {
      setSelectedBanks([]);
    }
  }, [fromAssessment, selectedQuestionBanks]); // Also depend on selectedQuestionBanks to handle updates

  // Debounce search input to prevent too many API calls
  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      setFilters((prevFilters) => ({
        ...prevFilters,
        search: searchInput,
      }));
    }, 500); // 500ms debounce delay

    return () => {
      clearTimeout(debounceTimer);
    };
  }, [searchInput]);

  // Initialize searchInput from filters.search on mount
  useEffect(() => {
    setSearchInput(filters.search || "");
  }, []);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filters.search, filters.order_by, filters.order_direction]);
  
  // Reset to first page when perPage changes
  useEffect(() => {
    setCurrentPage(1);
  }, [perPage]);
  
  useEffect(() => {
    // console.log("fromAssessment ", fromAssessment, selectedQuestionBanks);
    dispatch(setBackNavigation({ label: "Question Bank" }));
    if (slugs?.[0] === "create-assessment") dispatch(setBackNavigation({ label: "Back", isBackEnable: true }));
    
    if (apiSession) {
      console.log("✅ API session available, calling getBanks()");
      getBanks();
    } else {
      console.log("❌ No API session available, skipping getBanks()");
    }
    return () => {
      dispatch(setBackNavigation({ label: "" }));
    };
  }, [apiSession, filters.search, filters.order_by, filters.order_direction, currentPage, perPage, slugs]);

// Sync selectedBanks with selectedQuestionBanks when fromAssessment is true
// Note: This logic is now handled in the main useEffect above to avoid conflicts
  const getBanks = async () => {
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      setLoading(false);
      return;
    }
    
    setLoading(true);
    try {
      const updatedFilters = {
        ...filters,
        per_page: perPage.toString(),
        page: currentPage.toString(),
      };
      const res = await getQuestionBanks(apiSession, updatedFilters);
      
      // Validate response exists and is not empty
      if (!res) {
        console.warn("⚠️ Empty response from API");
        setData([]);
        setPagination(null);
        return;
      }
      
      console.log("✅ API Response:", res);
      
      // Handle pagination response - check if API returns pagination data
      if (res && res.pagination) {
        setPagination(res.pagination);
        setData(Array.isArray(res.data) ? res.data : []);
      } else if (res && res.data && Array.isArray(res.data)) {
        // If no pagination data, calculate client-side pagination
        const totalItems = res.data.length;
        setPagination({
          current_page: currentPage,
          total_pages: Math.ceil(totalItems / perPage) || 1,
          total_items: totalItems,
          per_page: perPage
        });
        setData(res.data);
      } else if (res && Array.isArray(res)) {
        // Handle case where API returns array directly
        const totalItems = res.length;
        setPagination({
          current_page: currentPage,
          total_pages: Math.ceil(totalItems / perPage) || 1,
          total_items: totalItems,
          per_page: perPage
        });
        setData(res);
      } else {
        setData([]);
        setPagination(null);
      }
    } catch (error) {
      console.error("❌ API call failed:", error);
      
      // Handle specific JSON parsing errors
      if (error.message && error.message.includes("JSON")) {
        console.error("❌ JSON parsing error - response may be empty or invalid");
        setNotificationMsg("Failed to load question banks. Please try again.");
        setIsErrorNotification(true);
        setNotificationShow(true);
      } else if (error.response) {
        // API returned an error response
        const errorMessage = error.response?.data?.message || 
                            error.response?.statusText || 
                            "Failed to load question banks. Please try again.";
        setNotificationMsg(errorMessage);
        setIsErrorNotification(true);
        setNotificationShow(true);
      } else if (error.request) {
        // Request was made but no response received
        console.error("❌ No response received:", error.request);
        setNotificationMsg("No response from server. Please check your connection and try again.");
        setIsErrorNotification(true);
        setNotificationShow(true);
      }
      
      setData([]);
      setPagination(null);
    } finally {
      setLoading(false);
    }
  };

  const router = useRouter();
  function viewClicked(id) {
    console.log("view clicked " + id);
    router.push("./questions"); // or wherever
  }

  // Show loading while checking authentication
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading question bank...</p>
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
          <p className="text-gray-600 mb-4">Please log in to access the question bank page.</p>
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
      {/* Debug Section - Remove in production */}
      {/* <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
        <h3 className="font-semibold mb-2">Debug Information:</h3>
        <div className="text-sm ">
          <p><strong>Auth Method:</strong> {authMethod}</p>
          <p><strong>Authenticated:</strong> {isAuthenticated ? 'Yes' : 'No'}</p>
          <p><strong>Has User Info:</strong> {userInfo ? 'Yes' : 'No'}</p>
          <p><strong>Has Session:</strong> {apiSession ? 'Yes' : 'No'}</p>
          <p><strong>API Session Available:</strong> {apiSession ? 'Yes' : 'No'}</p>
          <p><strong>Question Banks Count:</strong> {data.length}</p>
        </div>
        <button 
          onClick={() => {
            console.log("🔄 Manual trigger - calling getBanks()");
            getBanks();
          }}
          className="mt-2 px-3 py-1 bg-blue-500 text-white text-sm rounded hover:bg-blue-600"
          title="Manually reload question bank list"
        >
          Manual Load Question Banks
        </button>
      </div> */}
      
      <div className="conty_header_ar">
        <div className="conty_header_left mb-2">
          <h2 className="conty_header_text text-m">Question Bank List</h2>
          <h2 className="text-s ">Manage Question Bank</h2>
        </div>
        <div className="conty_header_right conty_header_right2sec mb-2">
          <div className="flex space-x-2">
            {!slugs && (
              <>
                <button
                  onClick={() => {
                    dispatch(setQuestionsInStoreForbank([]));
                    // dispatch(setQuestionsInStore([]));
                    dispatch(resetQuestionsInStoreForbank());
                    router.push("/dashboard/question-bank/create");
                  }}
                  className="button_gen"
                  id=""
                  title="Create a new question bank"
                >
                  <span>
                    <i className="far fa-plus"></i>
                  </span>
                  <span>Create</span>
                </button>
                <VerticleLine />
                <button
                  onClick={() => {
                    openModal(
                      <div className="flex flex-col items-center justify-center min-h-[300px] p-6">
                        <div className="flex justify-center items-center p-4">
                          <i className="far fa-times-circle text-red-500 text-5xl"></i>
                        </div>
                        <div className="text-center p-4">
                          <h2 className="text-2xl font-semibold mb-2">Are you sure?</h2>
                          <p className="text-gray-500 text-sm">
                            Do you really want to delete the selected Question Bank(s)?
                            <br />
                            This action cannot be undone.
                          </p>
                        </div>
                        <div className="flex justify-center items-center space-x-4 mt-4">
                          <Button 
                            onClicked={closeModal} 
                            classList="button_gen_dark flex items-center justify-center" 
                            id="cancelBtn" 
                            text={"Cancel"}
                            tooltip="Cancel deletion"
                          />
                          <Button
                            onClicked={async () => {
                              try {
                                if (!apiSession) {
                                  console.error('❌ No valid session available for API calls');
                                  setNotificationMsg("No valid session available for deletion. Please try again.");
                                  setNotificationShow(true);
                                  closeModal();
                                  return;
                                }
                                await deleteQuestionBankApi(
                                  apiSession,
                                  selectedBanks?.map((i) => i.slug)
                                );
                                // Only update state and close modal on success
                                setNotificationShow(true);
                                setNotificationMsg(`${selectedBanks.length} Question Bank${selectedBanks.length !== 1 ? "s" : ""} deleted successfully`);
                                setIsErrorNotification(false);
                                closeModal();
                                getBanks();
                              } catch (error) {
                                console.error("❌ Delete failed:", error);
                                // Show error message
                                const errorMessage = error?.response?.data?.message || 
                                                    error?.message || 
                                                    "Failed to delete question bank(s). Please try again.";
                                setNotificationMsg(errorMessage);
                                setIsErrorNotification(true);
                                setNotificationShow(true);
                                // Close modal without deleting anything
                                closeModal();
                                // Don't refresh data on error
                              }
                            }}
                            classList="flex items-center justify-center bg-red-500 gap-x-4"
                            id="createBtn"
                            icon={<i className="fas fa-trash"></i>}
                            text={"Delete"}
                            tooltip="Confirm deletion of selected question banks"
                          />
                        </div>
                      </div>
                    );
                  }}
                  
                  className={`button_gen_dark ${selectedBanks?.length > 0 ? "!bg-[#d7000f] cursor-pointer" : "pointer-events-none"} whitespace-nowrap text-sm lg:text-base`}
                  id=""
                  title={selectedBanks?.length > 0 ? `Delete ${selectedBanks?.length} selected question bank${selectedBanks?.length !== 1 ? 's' : ''}` : "Select question banks to delete"}
                >
                  <i className="fas fa-trash"></i>
                  <span>Delete</span>
                </button>
              </>
            )}
            {fromList && (
              <button
                onClick={() => {
                  router.back();
                }}
                className="button_gen_dark"
                id=""
                title="Go back to previous page"
              >
                <span>Cancel</span>
              </button>
            )}
            {fromAssessment && (
              <>
                <Button
                  onClicked={async () => {
                    console.log("selectedBanks ", selectedBanks);
                    console.log("selectedQuestionBanks before merge", selectedQuestionBanks);
                    
                    // Merge new banks with existing banks, preserving existing settings
                    const existingBankIds = new Set(
                      selectedQuestionBanks.map(bank => bank.question_bank_id || bank.id)
                    );
                    
                    // Add only the newly selected banks that aren't already added
                    const newBanks = selectedBanks.filter(
                      bank => !existingBankIds.has(bank.question_bank_id || bank.id)
                    );
                    
                    // Combine existing banks with their settings and new banks
                    const mergedBanks = [
                      ...selectedQuestionBanks,
                      ...newBanks.map(bank => ({
                        ...bank,
                        shuffle_answer_options: bank.shuffle_answer_options || false,
                        random_selection: bank.random_selection || 0,
                        number_of_questions: bank.number_of_questions || undefined,
                        question_ids: bank.question_ids || [], // Preserve question_ids array
                        languages: bank.languages || [], // Preserve languages array
                      }))
                    ];
                    
                    console.log("Merged banks with settings preserved", mergedBanks);
                    await dispatch(setQuestionBanksInStore(mergedBanks));
                    router.back();
                  }}
                    classList={`button_gen ${selectedBanks?.length > 0 ? "" : "pointer-events-none opacity-50"}`}
                  id="addQuestionBtn"
                  title={selectedBanks?.length > 0 ? `Add selected question bank(s) to assessment` : "Select question banks to add"}
                  icon={<i className="fas fa-plus"></i>}
                  text="Add"
                />
                <Button
                  onClicked={() => {
                    router.back();
                  }}
                    classList="button_gen_dark"
                  id="cancelBtn"
                  title="Cancel and go back"
                  text="Cancel"
                />
              </>
            )}
          </div>
        </div>
      </div>
      {notificationShow && (
        <NotificationBar
          text={notificationMsg}
          bgColor={isErrorNotification ? "red" : "green"}
          onclicked={() => {
            console.log("add - close clicked");
            setNotificationShow(false);
            setIsErrorNotification(false);
          }}
        />
      )}
      {/* Mobile-first responsive layout */}
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center mb-4 space-y-4 lg:space-y-0">
        {/* Search input - full width on mobile, constrained on desktop */}
        <div className="w-full  lg:w-auto lg:mr-5" style={{minWidth: '300px'}}>
          <div className="conty_header_search_ar border-1 border-gray-300 rounded-xl w-full">
            <span className="ch_search_icon">
              <i className="far fa-search"></i>
            </span>
            <input
              value={searchInput}
              onChange={(e) => {
                const searchValue = e?.target?.value || "";
                setSearchInput(searchValue); // Update immediately for UI responsiveness
              }}
              type="text"
              placeholder="Search Question Bank"
              className="!bg-white conty_header_search_input !rounded-xl w-full"
            />
          </div>
        </div>
        
        {/* Controls - stacked on mobile, inline on desktop */}
        <div className="flex flex-col sm:flex-row sm:space-x-4 lg:space-x-10 space-y-2 sm:space-y-0">
          <ViewToggle listView={listView} setListView={setListView} />

          <div className="flex items-center gap-2">
            <label className="text-sm font-semibold text-gray-700">Sort By</label>
            <div className="w-50">
              <CustomSelectDropdown
                options={LanguageData.map((option) => ({
                  value: option.code,
                  code: option.code,
                  name: option.name,
                  label: option.name
                }))}
                value={
                  filters.order_by === "created_at" && filters.order_direction === "desc"
                    ? "most-recent"
                    : filters.order_by === "name" && filters.order_direction === "asc"
                    ? "asc"
                    : filters.order_by === "name" && filters.order_direction === "desc"
                    ? "desc"
                    : ""
                }
                onChange={(e) => {
                  const id = e.target.value;
                  switch (id) {
                    case "most-recent":
                      setFilters({
                        ...filters,
                        order_by: "created_at",
                        order_direction: "desc",
                      });
                      break;
                    case "asc":
                      setFilters({
                        ...filters,
                        order_by: "name",
                        order_direction: "asc",
                      });
                      break;
                    case "desc":
                      setFilters({
                        ...filters,
                        order_by: "name",
                        order_direction: "desc",
                      });
                      break;
                  }
                }}
                placeholder="Select sort option"
              />
            </div>
          </div>
        </div>
      </div>
      <div className="flex justify-between items-center mb-4">
        {!listView && !fromList && (
          <label className="flex items-center">
            <input
              onChange={(e) => {
                const check = e.target.checked;
                if (check) {
                  setSelectedBanks(data);
                } else {
                  setSelectedBanks([]);
                }
              }}
              type="checkbox"
              id="selectAll"
              className="mr-2 cursor-pointer"
              checked={selectedBanks.length === data.length && data.length > 0}
            />
            <span className="text-gray-800 font-medium">Select All</span>
          </label>
        )}
      </div>
      <div className="question_dashboard" 
      // style={{ overflowY: "auto" , height: "calc(100vh - 250px)", paddingRight: "10px"}}>
 style={{
          overflowY: "auto",
          height:
            "calc(100vh - 250px)",
          paddingRight: "10px"
        }}>
      {loading ? (
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading question banks...</p>
          </div>
        </div>
      ) : data.length === 0 ? (
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <p className="text-gray-600 text-lg">No Data Found</p>
          </div>
        </div>
      ) : listView ? (
        <TableWithFilters
          selectedRowIds={selectedBanks.map(row => row.id)}
          isCheckBox={!fromList}
          onCheckboxChenge={(banks) => {
            setSelectedBanks(banks);
          }}
          data={data}
          customPagination={true}
          footerContent={
            pagination && (
              <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <span>
                    Showing {((pagination.current_page - 1) * pagination.per_page) + 1} to {Math.min(pagination.current_page * pagination.per_page, pagination.total_items)} of {pagination.total_items} question banks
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
              label: "Question Bank ID",
              value: "custom_id",
              width: "10",
            },
            {
              label: "Title",
              width: "55",

              renderCell: (row, index) => {
                const canEdit = canEditQuestionBank(row);
                
                return !fromList ? (
                  canEdit ? (
                    !fromAssessment ? (
                    // <Link href={`/dashboard/questions/list/${row.id}/${row.slug}`}>
                      <div
                        // className={`truncate whitespace-nowrap overflow-hidden cursor-pointer hover:text-blue-800`}
                        className="truncate whitespace-nowrap overflow-hidden cursor-pointer hover:text-blue-800"
                        title={row.name}
                        data-title={row.name}
                        // style={{ 
                        //   display: "block",
                        //   maxWidth: "100%",
                        //   wordBreak: "break-word",
                        //   overflowWrap: "break-word"
                        // }}
                        onClick={(e) => {
                          // Intentionally left blank to keep clickable behavior
                          router.push(`/dashboard/questions/list/${row.id}/${row.slug}`);
                        }}
                      >
                        {row.name}
                      </div>
                    // </Link>
                    ) : (
                      <span
                        className=" text-gray-500 truncate whitespace-nowrap overflow-hidden"
                        title={`${row.name} (You don't have permission to edit this question bank)`}
                        style={{ 
                          display: "block",
                          maxWidth: "100%",
                          wordBreak: "break-word",
                          overflowWrap: "break-word"
                        }}
                      >
                        {row.name}
                      </span>
                    )
                  ) : (
                    <span
                      className="cursor-not-allowed text-gray-500 truncate whitespace-nowrap overflow-hidden"
                      title={`${row.name} (You don't have permission to edit this question bank)`}
                      onClick={(e) => {
                        e.preventDefault();
                        setNotificationMsg("You don't have permission to edit this question bank. Only the creator or super admin can edit.");
                        setIsErrorNotification(true);
                        setNotificationShow(true);
                      }}
                      style={{ 
                        display: "block",
                        maxWidth: "100%",
                        wordBreak: "break-word",
                        overflowWrap: "break-word"
                      }}
                    >
                      {row.name}
                    </span>
                  )
                ) : (
                  <div
                    className="cursor-pointer break-words md:truncate md:whitespace-nowrap md:overflow-hidden"
                    title={row.name}
                    style={{ 
                      maxWidth: "100%",
                      wordBreak: "break-word",
                      overflowWrap: "break-word"
                    }}
                    onClick={() => {
                      openModal(
                        <div className="">
                          <div className="flex justify-center flex-col mb-5">
                            <div className="text-center text-[#3685C0] text-5xl mb-5">
                              <i className="far fa-info-circle" />
                            </div>
                            <div className="text-center">
                              Do you want to add selected question(s) to <strong className="capitalize">{row?.name} </strong>Bank?
                            </div>
                          </div>
                          <div className="flex justify-center space-x-4">
                            <Button onClicked={closeModal} classList="button_gen_dark" id="cancelBtn" text={"Cancel"} tooltip="Cancel adding questions to bank"></Button>
                            <Button
                              onClicked={async () => {
                                try {
                                  if (!apiSession) {
                                    console.error('❌ No valid session available for API calls');
                                    return;
                                  }
                                 const result = await AssignToBankApi(apiSession, {
                                    question_bank_id: row?.id,
                                    question_ids: selectedQuestions?.map((r) => r.id),
                                  });
                                  closeModal();
                                  console.log("result ", result);
                                  if (result ) {
                                    router.replace(`/dashboard/questions/list/?type=success&count=${selectedQuestions?.length}&msg=${result.message}`);
                                  } 

                                } catch (error) {
                                  setNotificationShow(true);
                                  setNotificationMsg(error?.response?.data?.message || error?.message || "Failed to add questions to bank. Please try again.");
                                }
                              }}
                              classList="button_gen"
                              id="createBtn"
                              icon={<i className="fas fa-check"></i>}
                              text={"Confirm"}
                              tooltip={`Confirm adding ${selectedQuestions?.length || 0} question${selectedQuestions?.length !== 1 ? 's' : ''} to "${row?.name}" bank`}
                            ></Button>
                          </div>
                        </div>
                      );
                    }}
                  >
                    {row.name}
                  </div>
                );
                
              },
            },
            // {
            //   label: "Description",
            //   value: "description",
            // },
            {
              label: "Language",
              width: "25",

              renderCell: (row, index) => {
                const enLang = row?.languages?.find((l) => l.code === "en");
                const total_questions = enLang ? enLang.question_count : 0;

                return (
                  <div className="flex space-x-2">
                    {row?.languages?.map((l, langIndex) => {
                      const color = l.question_count === total_questions && l.question_count != 0 ? "text-[#00847E]" : l.question_count < total_questions && l.question_count > 0 ? "text-[#FFA500]" : "text-red-700";
                      return <span key={`${l.code}_${langIndex}`} className={`${color} uppercase`}>{l.code}
                      {langIndex < row?.languages?.length - 1 && <span className="text-black">, </span>}
                      </span>;
                    })}
                  </div>
                );
              },
            },
            {
              label: "Questions",
              width: "10",

              renderCell: (row, index) => {
                const enLang = row?.languages?.find((l) => l.code === "en");
                const enCount = enLang ? enLang.question_count : 0;
                
                return enCount;
              },
            },
            
          ]}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {data?.length > 0 &&
            data?.some(
              (question) =>
                question?.languages?.find((l) => l.code === "en")?.question_count > 0
            )
            ? data?.map((question, i) => {
              { let q_counts = question?.languages?.map((l) => l.question_count);
    
      let total_questions = q_counts.reduce((accumulator, currentValue) => {
        return accumulator + currentValue;
      }, 0);}
              const canEdit = canEditQuestionBank(question);
              
              return (
                  <InfoCard
                    key={question.slug}
                    id={"card_" + i}
                    data={question}
                    subHeaderdata={subHeaderdata}
                    buttonClicked={viewClicked}
                    tcount={question?.languages?.find((l) => l.code === "en")?.question_count || 0}
                    isCheckBox={!fromList}
                    canEdit={canEdit}
                    renderLanguages={(languages = []) => {
                      const enLang = languages.find((l) => l.code === "en");
                      const total_questions = enLang ? enLang.question_count : 0;
                      return (
                        <div className="flex gap-1 flex-wrap">
                          {languages.map((l, langIndex) => {
                            const color =
                              l.question_count === total_questions && l.question_count !== 0
                                ? "text-[#00847E]"
                                : l.question_count < total_questions && l.question_count > 0
                                ? "text-[#FFA500]"
                                : "text-red-700";
                            return (
                              <p
                                key={`${l.code}_${langIndex}`}
                                className={`${color} uppercase`}
                              >
                                {l.code}
                              </p>
                            );
                          })}
                        </div>
                      );
                    
                    }}
                    onTitleClicked={(id, slug) => {
                      if (!fromList) {
                        // Check if user can edit this question bank
                        const questionBank = data.find(bank => bank.id === id);
                        if (questionBank) {
                          const canEdit = canEditQuestionBank(questionBank);
                          if (!canEdit) {
                            setNotificationMsg("You don't have permission to edit this question bank. Only the creator or super admin can edit.");
                            setIsErrorNotification(true);
                            setNotificationShow(true);
                            return;
                          }
                        }
                        router.push(`/dashboard/questions/list/${id}/${slug}`);
                      } else if(fromAssessment){
                       
                          setNotificationMsg("You don't have permission to edit this question bank. ");
                          setIsErrorNotification(true);
                          setNotificationShow(true);
                          return;
                        
                        // router.push(`/dashboard/questions/list/${id}/${slug}`);
                      } else {
                        openModal(
                          <div className="">
                            <div className="flex justify-center flex-col mb-5">
                              <div className="text-center text-[#3685C0] text-5xl mb-5">
                                <i className="far fa-info-circle" />
                              </div>
                              <div className="text-center">
                                Do you want to add {selectedQuestions?.length} from <br /> Question List To <strong className="capitalize">{question?.name}</strong>?
                              </div>
                            </div>
                            <div className="flex justify-center space-x-4">
                              <Button onClicked={closeModal} classList="button_gen_dark" id="cancelBtn" text={"Cancel"}></Button>
                              <Button
                                onClicked={async () => {
                                  try {
                                    if (!apiSession) {
                                      console.error('❌ No valid session available for API calls');
                                      return;
                                    }
                                    await AssignToBankApi(apiSession, {
                                      question_bank_id: question?.id,
                                      question_ids: selectedQuestions?.map((r) => r.id),
                                    });
                                    closeModal();
                                    router.replace(`/dashboard/questions/list/?type=success&count=${selectedQuestions?.length}&msg=${selectedQuestions?.length} Question(s) added successfully to "${question?.name}"`);
                                  } catch (error) {
                                    setNotificationShow(true);
                                    setNotificationMsg(error?.response?.data?.message || error?.message || "Failed to add questions to bank. Please try again.");
                                  }
                                }}
                                classList="button_gen"
                                id="createBtn"
                                icon={<i className="fas fa-check"></i>}
                                text={"Confirm"}
                              ></Button>
                            </div>
                          </div>
                        );
                      }
                    }}
                    


                     
                    isSelected={selectedBanks.some((r) => r.id === question.id)}
                    onCheckboxChenge={(checked) => {
                    console.log("checked", checked);
                      if (checked) {
                        setSelectedBanks((prev) => {
                          const exists = prev.some((r) => r.id === question.id);
                          return exists ? prev : [...prev, question];
                        });
                      } else {
                        setSelectedBanks((prev) => prev.filter((r) => r.id !== question.id));
                      }
                    }}
                  ></InfoCard>
                );
              })
            : null}

        </div>
      )}
      {/* Pagination Controls - Show below grid view */}
      {pagination && !listView && (
        <div className="flex flex-col sm:flex-row justify-between items-center mt-6 pt-4 border-t border-gray-200 gap-4">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span>
              Showing {((pagination.current_page - 1) * pagination.per_page) + 1} to {Math.min(pagination.current_page * pagination.per_page, pagination.total_items)} of {pagination.total_items} question banks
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

    </div>
  );
}

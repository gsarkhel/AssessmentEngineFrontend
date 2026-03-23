"use client";
import React, { useEffect, useState, useRef, useCallback } from "react";

import { useRouter } from "next/navigation";
import { deleteQuestionBankApi, getQuestionBanks } from "@/modules/question-bank/api";
import { useSession } from "next-auth/react";
import { useModal } from "@/lib/ModalProvider";
import Button from "@/components/Button";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import InfoCard from "@/app/dashboard/components/InfoCard";
import { AssignToBankApi } from "@/modules/question/api";
import { setBackNavigation } from "@/store/slices/global";
import TableWithFilters, { TABLE_PAGE_SIZE_OPTIONS } from "../../components/TableWithFilters";
import InfoCardSkeleton from "../../components/loders/InfoCardSkeleton";
import ToggleButton from "@/components/ToggleButton";
import ViewToggle from "../../components/ViewToggle";
import VerticleLine from "../../components/VerticleLine";
import { setQuestionBanksInStore , setAssessmentFormInStore, resetAssessmentForm} from "@/store/slices/questionBank";
import NotificationBar from "@/components/NotificationBar";

import { deleteAssessments, getAssessments, updateAssessmentStatus } from "@/modules/assessment/api";
import { createSlice } from "@reduxjs/toolkit";
import { useSearchParams } from "next/navigation";
import { getApiSession, getAccessToken } from "@/app/utils/sessionHelper";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import CustomSelectDropdown from "@/components/CustomSelectDropdown";
import { getMyProfileApi } from "@/modules/user/api";

const subHeaderdata = [ "","Languages", ""];

const initialState = { selectedQuestions: [] };
const questionSlice = createSlice({
  name: "question",
  initialState,
  reducers: {
    setQuestionsInStore: (state, action) => {
      state.selectedQuestions = action.payload;
    }
  }
});
export const { setQuestionsInStore } = questionSlice.actions;

export default function AssessmentList({ params }) {
  const { slug: slugs } = React.use(params);
  const fromList = slugs?.length > 0 && slugs?.[0] === "addtobank";
  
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
  
  const [selectedRows, setSelectedRows] = useState([]);
const [activeState, setActiveState] = useState(false);
  const [isSelectAll, setIsSelectAll] = useState(false);
  const [data, setData] = useState([]);
  
  // Computed value to check if all assessments are active
  const allAssessmentsActive = data.length > 0 && data.every(assessment => {
    const status = typeof assessment.status === 'string' 
      ? assessment.status === 'active' 
      : assessment.status === true;
    return status;
  });

  // Sync activeState with allAssessmentsActive whenever data changes
  // useEffect(() => {
  //   if (data.length > 0) {
  //     // Calculate if all assessments are active
  //     const allActive = data.every(assessment => {
  //       const status = typeof assessment.status === 'string' 
  //         ? assessment.status === 'active' 
  //         : assessment.status === true;
  //       return status;
  //     });
  //     setActiveState(allActive);
  //   }
  // }, [data]);
  const { openModal, closeModal } = useModal();
  const [listView, setListView] = useState(true);
  const [selectedAssessments, setSelectedAssessments] = useState([]);
  const { selectedQuestions } = useSelector((state) => state?.question);
  const [notificationMsg, setNotificationMsg] = useState("");
  const [notificationShow, setNotificationShow] = useState(false);
  const [isErrorNotification, setIsErrorNotification] = useState(false);
  // Add state for tracking pending updates to prevent duplicate API calls
  const [pendingUpdates, setPendingUpdates] = useState(new Set());
  // Separate state for bulk operations
  const [isBulkOperationPending, setIsBulkOperationPending] = useState(false);
  const [currentUserRole, setCurrentUserRole] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUserEmail, setCurrentUserEmail] = useState(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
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
  const searchParams = useSearchParams();
  
  // Refs to handle race conditions and debouncing
  const searchTimeoutRef = useRef(null);
  const abortControllerRef = useRef(null);
  const latestRequestIdRef = useRef(0);
  // Check if current user can edit an assessment
  // Rules:
  // 1. Super admin can edit all assessments
  // 2. If assessment has creator data, only creator (email match) can edit
  // 3. If assessment has no creator data, allow edit (backwards compatibility for old assessments)
  const canEditAssessment = (assessment) => {
    // Super admin can edit all assessments
    if (isAdmin) {
      console.log("✅ Super admin - edit allowed:", assessment.id);
      return true;
    }

    // Check if assessment has creator data
    if (!assessment?.creator || !assessment.creator?.email) {
      // No creator data - allow edit for backwards compatibility (old assessments)
      // If you want strict enforcement, change this to return false
      console.log("⚠️ Assessment has no creator data, allowing edit (backwards compatibility):", assessment.id);
      return true;
    }

    // Assessment has creator data - check if current user is the creator
    const creatorEmail = assessment.creator.email;
    if (!currentUserEmail) {
      // No current user email - can't verify ownership, don't allow edit
      console.log("⚠️ No current user email, edit not allowed:", assessment.id);
      return false;
    }

    // Check if current user email matches creator email (case-insensitive)
    const canEdit = currentUserEmail.toLowerCase() === creatorEmail.toLowerCase();
    
    console.log("🔍 Edit permission check:", {
      assessmentId: assessment.id,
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
    setNotificationShow(false)
    if (searchParams.has("msg")) {
      try {
        setNotificationMsg(searchParams.get("msg"));
        setIsErrorNotification(false); // URL messages are typically success messages
        setNotificationShow(true);
      } catch (e) {
      }
    }
  }, [searchParams]);
  
  useEffect(() => {
    if (notificationShow) {
      const timer = setTimeout(() => {
        setNotificationShow(false);
        removeMsgFromUrl();
      }, 5000);
      
      // Cleanup timer on unmount or when notificationShow changes
      return () => {
        clearTimeout(timer);
      }
    }
  }, [notificationShow]);
const removeMsgFromUrl = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.delete('msg');
    router.replace(url.pathname + url.search, { scroll: false });
  };
  useEffect(() => {
    dispatch(setBackNavigation({ label: "Assessment" }));
    return () => {
      dispatch(setBackNavigation({ label: "" }));
      // Cleanup: abort any pending requests and clear timeouts
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);
  
  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filters.search, filters.order_by, filters.order_direction]);
  
  // Reset to first page when perPage changes
  useEffect(() => {
    setCurrentPage(1);
  }, [perPage]);
  
  // Ref to store latest filters to avoid stale closures
  const filtersRef = useRef(filters);
  
  // Update ref whenever filters change
  useEffect(() => {
    filtersRef.current = filters;
  }, [filters]);
  
  // Memoized getBanks function with request cancellation
  const getBanks = useCallback(async () => {
    if (!apiSession || !apiSession.accessToken) {
      return;
    }
    
    // Cancel previous request if it exists
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    
    // Create new abort controller for this request
    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    
    // Generate request ID
    const currentRequestId = ++latestRequestIdRef.current;
    
    setIsLoadingData(true);
    try {
      // Use ref to get latest filter values to avoid stale closures
      const currentFilters = filtersRef.current;
      const updatedFilters = {
        ...currentFilters,
        per_page: perPage.toString(),
        page: currentPage.toString(),
      };
      
      const res = await getAssessments(apiSession, updatedFilters);
      
      // Only update state if this is still the latest request
      if (currentRequestId === latestRequestIdRef.current && !abortController.signal.aborted) {
        // Handle pagination response - check if API returns pagination data
        if (res.pagination) {
          setPagination(res.pagination);
          setData(res.data || []);
        } else if (res.data) {
          // If no pagination data, calculate client-side pagination
          const totalItems = Array.isArray(res.data) ? res.data.length : 0;
          setPagination({
            current_page: currentPage,
            total_pages: Math.ceil(totalItems / perPage) || 1,
            total_items: totalItems,
            per_page: perPage
          });
          setData(res.data || []);
        } else {
          setData([]);
          setPagination(null);
        }
      }
    } catch (error) {
      // Only handle error if this is still the latest request and not aborted
      if (latestRequestIdRef.current === currentRequestId && !abortController.signal.aborted) {
        // Don't show error if request was aborted
        if (error.name !== 'AbortError' && error.name !== 'CanceledError') {
          console.error("Error fetching assessments:", error);
          setData([]);
          setPagination(null);
        }
      }
    } finally {
      // Only update loading state if this is still the latest request
      if (latestRequestIdRef.current === currentRequestId) {
        setIsLoadingData(false);
      }
    }
  }, [apiSession, perPage, currentPage]);
  
  // Effect to trigger getBanks when non-search filters change
  useEffect(() => {
    if (apiSession) {
      // Clear any pending search timeout
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
        searchTimeoutRef.current = null;
      }
      getBanks();
    }
  }, [isAuthenticated, userInfo, filters.order_by, filters.order_direction, authMethod, apiSession, currentPage, perPage, getBanks]);
  
  // Separate effect for search with debouncing
  useEffect(() => {
    if (apiSession) {
      // Clear previous timeout
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
      
      // Debounce search by 500ms
      searchTimeoutRef.current = setTimeout(() => {
        getBanks();
      }, 500);
      
      return () => {
        if (searchTimeoutRef.current) {
          clearTimeout(searchTimeoutRef.current);
        }
      };
    }
  }, [filters.search, apiSession, getBanks]);

  useEffect(() => {
  }, [selectedQuestions]);

  // Optimized single assessment toggle with optimistic updates
  const handleSingleAssessmentToggle = async (assessmentSlug, newValue, index) => {
    // Prevent duplicate API calls for this specific item
    if (pendingUpdates.has(assessmentSlug)) {
      return;
    }

    // Prevent individual toggles during bulk operations
    if (isBulkOperationPending) {
      return;
    }

    // Check if user can edit this assessment
    const assessment = data.find(d => d.slug === assessmentSlug);
    if (!assessment) {
      setNotificationMsg("Assessment not found.");
      setIsErrorNotification(true);
      setNotificationShow(true);
      return;
    }

    if (!canEditAssessment(assessment)) {
      setNotificationMsg("You don't have permission to change the status of this assessment. Only the creator or super admin can change the status.");
      setIsErrorNotification(true);
      setNotificationShow(true);
      return;
    }

    // Add to pending updates
    setPendingUpdates(prev => new Set(prev).add(assessmentSlug));

    // Optimistic update - immediately update UI
    setData(prevData => {
      const newData = [...prevData];
      newData[index] = { ...newData[index], status: newValue };
      return newData;
    });

    try {
      await updateAssessmentStatus(apiSession, {
        status: newValue ? "active" : "inactive",
        slugs: [assessmentSlug],
      });
      
      // Show success notification
      setNotificationMsg(`Assessment ${newValue ? 'activated' : 'deactivated'} successfully`);
      setIsErrorNotification(false);
      setNotificationShow(true);
    } catch (error) {
      
      // Revert optimistic update on error
      setData(prevData => {
        const newData = [...prevData];
        newData[index] = { ...newData[index], status: !newValue };
        return newData;
      });
      
      setNotificationMsg(error?.response?.data?.message || error?.message || "Failed to update assessment status");
      setIsErrorNotification(true);
      setNotificationShow(true);
    } finally {
      // Remove from pending updates
      setPendingUpdates(prev => {
        const newSet = new Set(prev);
        newSet.delete(assessmentSlug);
        return newSet;
      });
    }
  };

  // Optimized bulk toggle for all assessments (when none are selected)
  const handleBulkAssessmentToggleAll = async (newValue) => {
    if (data.length === 0) {
      return;
    }

    // Find all assessments whose status is actually changing
    const assessmentsToUpdate = data.filter(
      (item) => {
        const currentStatus = typeof item.status === 'string' 
          ? item.status === 'active' 
          : item.status === true;
        return currentStatus !== newValue;
      }
    );

    if (assessmentsToUpdate.length === 0) {
      return;
    }

    // Prevent duplicate API calls
    if (isBulkOperationPending) {
      return;
    }

    // Set bulk operation as pending
    setIsBulkOperationPending(true);

    // Optimistic update - immediately update UI
    setData(prevData => {
      return prevData.map((item) => {
        return { ...item, status: newValue };
      });
    });

    try {
      await updateAssessmentStatus(apiSession, {
        status: newValue ? "active" : "inactive",
        slugs: assessmentsToUpdate.map((item) => item.slug),
      });
      
      setNotificationMsg(`All assessments ${newValue ? "activated" : "deactivated"} successfully`);
      setIsErrorNotification(false);
      setNotificationShow(true);
    } catch (error) {
      
      // Revert optimistic update on error
      setData(prevData => {
        return prevData.map((item) => {
          return { ...item, status: !newValue };
        });
      });
      
      setNotificationMsg(error?.response?.data?.message || error?.message || "Failed to update assessment status");
      setIsErrorNotification(true);
      setNotificationShow(true);
    } finally {
      // Clear bulk operation pending state
      setIsBulkOperationPending(false);
    }
  };

  // Optimized bulk toggle for selected assessments
  const handleBulkAssessmentToggle = async (newValue) => {
    const selectedIds = selectedAssessments?.map((item) => item.id);
    
    if (!selectedIds || selectedIds.length === 0) {
      return;
    }

    // Check if all selected assessments are editable
    const nonEditableItems = selectedIds.filter(id => {
      const item = data.find(d => d.id === id);
      return item && !canEditAssessment(item);
    });

    if (nonEditableItems.length > 0) {
      const nonEditableCount = nonEditableItems.length;
      const totalCount = selectedIds.length;
      
      if (nonEditableCount === totalCount) {
        // All selected items are non-editable
        setNotificationMsg("You are not able to change the status. You don't have permission to change the status of the selected assessment(s). Only the creator or super admin can change the status.");
      } else {
        // Some items are non-editable
        setNotificationMsg(`You are not able to change the status of ${nonEditableCount} out of ${totalCount} selected assessment(s). Only the creator or super admin can change the status.`);
      }
      setIsErrorNotification(true);
      setNotificationShow(true);
      return;
    }

    // Find the selected assessments whose status is actually changing
    const assessmentsToUpdate = data.filter(
      (item) => selectedIds.includes(item.id) && item.status !== newValue
    );

    if (assessmentsToUpdate.length === 0) {
      return;
    }

    // Prevent duplicate API calls
    if (isBulkOperationPending) {
      return;
    }

    // Set bulk operation as pending
    setIsBulkOperationPending(true);

    // Optimistic update - immediately update UI
    setData(prevData => {
      return prevData.map((item) => {
        if (selectedIds.includes(item.id)) {
          return { ...item, status: newValue };
        }
        return item;
      });
    });

    try {
      await updateAssessmentStatus(apiSession, {
        status: newValue ? "active" : "inactive",
        slugs: assessmentsToUpdate.map((item) => item.slug),
      });
      
      setNotificationMsg(`Selected assessments ${newValue ? "activated" : "deactivated"} successfully`);
      setIsErrorNotification(false);
      setNotificationShow(true);
    } catch (error) {
      
      // Revert optimistic update on error
      setData(prevData => {
        return prevData.map((item) => {
          if (selectedIds.includes(item.id)) {
            return { ...item, status: !newValue };
          }
          return item;
        });
      });
      
      setNotificationMsg(error?.response?.data?.message || error?.message || "Failed to update assessment status");
      setIsErrorNotification(true);
      setNotificationShow(true);
    } finally {
      // Clear bulk operation pending state
      setIsBulkOperationPending(false);
    }
  };

  const router = useRouter();
  function viewClicked(id) {
    router.push("./questions"); // or wherever
  }

  // Show loading while checking authentication
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading assessments...</p>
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
          <p className="text-gray-600 mb-4">Please log in to access the assessments page.</p>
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
        <div className="text-sm space-y-1">
          <p><strong>Auth Method:</strong> {authMethod}</p>
          <p><strong>Authenticated:</strong> {isAuthenticated ? 'Yes' : 'No'}</p>
          <p><strong>Has User Info:</strong> {userInfo ? 'Yes' : 'No'}</p>
          <p><strong>Has Session:</strong> {apiSession ? 'Yes' : 'No'}</p>
          <p><strong>API Session Available:</strong> {apiSession ? 'Yes' : 'No'}</p>
          <p><strong>Assessments Count:</strong> {data.length}</p>
        </div>
        <button 
          onClick={() => {
            getBanks();
          }}
          className="mt-2 px-3 py-1 bg-blue-500 text-white text-sm rounded hover:bg-blue-600"
          title="Manually reload assessment list"
        >
          Manual Load Assessments
        </button>
      </div> */}
      
      <div className="conty_header_ar">
        <div className="conty_header_left">
          <h2 className="conty_header_text">Assessments Dashboard</h2>
        </div>
        <div className="conty_header_right conty_header_right2sec">
          <div className="conty_header_button_ar">
            <div className="flex space-x-2 items-center">
              <div className="mr-9 flex items-center">
                <ToggleButton
                  id="toggle_active_inactive"
                  text={
                    <div className="flex flex-col text-sm font-sans">
                      <span className="text-gray-500 text-xs">Status</span>
                      <span className="text-black font-semibold">Active/Inactive</span>
                    </div>
                  }
                  onToggle={async (value) => {
                    setActiveState(value);
                    // If no assessments are selected, operate on all assessments
                    // if (selectedAssessments.length === 0) {
                    //   await handleBulkAssessmentToggleAll(value);
                    // } else {
                      await handleBulkAssessmentToggle(value);
                    // }
                  }}
                  toggleState={activeState}
                  disabled={isBulkOperationPending}
                ></ToggleButton>
              </div>
              <button
                onClick={() => {
                  dispatch(setQuestionBanksInStore([]));
                  dispatch(setAssessmentFormInStore({}));
                  dispatch(resetAssessmentForm());
      // dispatch(setAssessmentFormInStore(payload));

                  router.push("/dashboard/assessment/create");
                }}
                className="button_gen cursor-pointer flex items-center gap-2"
                id=""
                title="Create a new assessment"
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
                    <div>
                      <div className="flex justify-center items-center p-4">
                        <i className="far fa-times-circle text-red-500 text-5xl"></i>
                      </div>
                      <div className="text-center p-4">
                        <h2 className="text-2xl font-semibold mb-2">Are you Sure?</h2>
                        <p className="text-gray-500 text-sm">
                          Do you really want to delete these assessment(s)?
                          <br />
                          This process cannot be undone.
                        </p>
                      </div>
                      <div className="flex justify-center space-x-4">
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
                                setIsErrorNotification(true);
                                setNotificationShow(true);
                                closeModal();
                                return;
                              }
                              
                              // deleteAssessments returns { success, error, details } instead of throwing
                              const result = await deleteAssessments(apiSession, selectedAssessments?.map((i) => i.slug));
                              
                              // Check if the API call was successful
                              if (!result || result.success === false) {
                                // Extract error message from API response
                                let errorMessage = "Failed to delete assessments. Please try again.";
                                
                                if (result?.error) {
                                  errorMessage = result.error;
                                } else if (result?.details?.message) {
                                  errorMessage = result.details.message;
                                } else if (result?.details?.error) {
                                  errorMessage = result.details.error;
                                }
                                
                                // Close modal first
                                closeModal();
                                
                                // Show error message in RED
                                setNotificationMsg(errorMessage);
                                setIsErrorNotification(true);
                                setNotificationShow(true);
                                
                                // Don't refresh data on error
                                return;
                              }
                              
                              // Only update state and close modal on success
                              const count = selectedAssessments.length;
                              const message = `${count} assessment(s) deleted successfully`;
                              setNotificationMsg(message);
                              setIsErrorNotification(false);
                              setNotificationShow(true);
                              closeModal();
                              getBanks();
                            } catch (error) {
                              console.error("❌ Delete failed:", error);
                              // Close modal first
                              closeModal();
                              
                              // Show error message - handle different error formats
                              let errorMessage = "Failed to delete assessments. Please try again.";
                              
                              if (error?.response?.data?.message) {
                                errorMessage = error.response.data.message;
                              } else if (error?.response?.data?.error) {
                                errorMessage = error.response.data.error;
                              } else if (error?.message) {
                                errorMessage = error.message;
                              }
                              
                              setNotificationMsg(errorMessage);
                              setIsErrorNotification(true);
                              setNotificationShow(true);
                              // Don't refresh data on error
                            }
                          }}
                          classList="flex items-center justify-center bg-red-500 gap-x-4"
                          id="createBtn"
                          icon={<i className="fas fa-trash"></i>}
                          text="Delete"
                          tooltip="Confirm deletion of selected assessment(s)"
                        />
                      </div>
                    </div>
                  );
                }}
                className={`button_gen_dark flex items-center gap-2 ${selectedAssessments?.length > 0 ? "!bg-[#d7000f] cursor-pointer" : "pointer-events-none"}`}
                id=""
                title={selectedAssessments?.length > 0 ? `Delete ${selectedAssessments?.length} selected assessment${selectedAssessments?.length !== 1 ? 's' : ''}` : "Select assessments to delete"}
              >
                <i className="fas fa-trash"></i>
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="flex justify-between items-center mb-4 mt-4">
        <div className="conty_header_ar items-center justify-center mr-5">
          <div className="conty_header_search_ar border-1 border-gray-300 rounded-xl w-100">
            <span className="ch_search_icon">
              <i className="far fa-search"></i>
            </span>
            <input
              onChange={(e) => {
                const searchValue = e?.target?.value || "";
                setFilters(prevFilters => ({ ...prevFilters, search: searchValue }));
              }}
              type="text"
              placeholder="Search Assessment"
              value={filters.search}
              className="!bg-white conty_header_search_input !rounded-xl w-99"
            />
          </div>
        </div>
        <div className="flex space-x-10">
          {!listView && (
            <label className="flex items-center">
              <input
                type="checkbox"
                id="selectAll"
                className="mr-2 cursor-pointer"
                checked={(() => {
                  const editableItems = data.filter(item => canEditAssessment(item));
                  return editableItems.length > 0 && selectedAssessments.length === editableItems.length &&
                    editableItems.every(item => selectedAssessments.some(selected => selected.id === item.id));
                })()}
                onChange={(e) => {
                  if (e.target.checked) {
                    // Only select items that can be edited
                    const editableItems = data.filter(item => canEditAssessment(item));
                    setSelectedAssessments(editableItems);
                    setIsSelectAll(editableItems.length > 0);
                    
                    if (editableItems.length < data.length) {
                      const nonEditableCount = data.length - editableItems.length;
                      setNotificationMsg(`Only ${editableItems.length} editable assessment(s) selected. ${nonEditableCount} item(s) cannot be selected.`);
                      setIsErrorNotification(false);
                      setNotificationShow(true);
                    }
                  } else {
                    setSelectedAssessments([]);
                    setIsSelectAll(false);
                  }
                }}
              />
              <span className="text-gray-800 font-medium">Select All</span>
            </label>
          )}
          <ViewToggle listView={listView} setListView={setListView}  />

          <div className="flex items-center gap-2">
            <label className="text-sm font-semibold text-gray-700">Sort By</label>
            <div className="w-50">
              <CustomSelectDropdown
                options={LanguageData?.map((option) => ({
                  value: option.code,
                  code: option.code,
                  name: option.name,
                  label: option.name
                })) || []}
                value={
                  ((filters.order_by === "created_at" && filters.order_direction === "desc") || (filters.order_by === "id" && filters.order_direction === "desc"))
                    ? "most-recent"
                    : filters.order_by === "title" && filters.order_direction === "asc"
                    ? "asc"
                    : filters.order_by === "title" && filters.order_direction === "desc"
                    ? "desc"
                    : ""
                }
                onChange={(e) => {
                  const id = e.target.value;
                  switch (id) {
                    case "most-recent":
                      setFilters({
                        ...filters,
                        order_by: "id",
                        order_direction: "desc",
                      });
                      break;
                    case "asc":
                      setFilters({
                        ...filters,
                        order_by: "title",
                        order_direction: "asc",
                      });
                      break;
                    case "desc":
                      setFilters({
                        ...filters,
                        order_by: "title",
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
      {notificationShow && (
        <NotificationBar
          text={notificationMsg}
          bgColor={isErrorNotification ? "red" : "green"}
          onclicked={() => {
            setNotificationShow(false);
            setIsErrorNotification(false);
          }}
        />
      )}
      <div className="question_dashboard" style={{ overflowY: "auto" , height: "calc(100vh - 250px)", paddingRight: "10px"}}>
      {isLoadingData ? (
        <div className="flex items-center justify-center" style={{ height: "calc(100vh - 250px)" }}>
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading assessments...</p>
          </div>
        </div>
      ) : (
        <>
      {listView ? (
        <TableWithFilters
        // <TableWithFilters
        // selectedRowIds={selectedQuestions.map(q => q.id)}
        onCheckboxChenge={(selectedRows) => {
          // Filter out non-editable items to ensure only editable items are selected
          const editableRows = selectedRows.filter(row => canEditAssessment(row));
          setSelectedAssessments(editableRows);
          // dispatch(setQuestionsInStore(selectedRows));
          
          // Show notification if some items were filtered out
          if (selectedRows.length > editableRows.length) {
            const filteredCount = selectedRows.length - editableRows.length;
            setNotificationMsg(`${filteredCount} assessment(s) cannot be selected. Only the creator or super admin can select them.`);
            setIsErrorNotification(true);
            setNotificationShow(true);
          }
        }}
          selectedRowIds={selectedAssessments.map(row => row.id)}
          canSelectRow={canEditAssessment}
          // onCheckboxChenge={setSelectedRows}
          data={data}
          customPagination={true}
          footerContent={
            pagination && (
              <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <span>
                    Showing {((pagination.current_page - 1) * pagination.per_page) + 1} to {Math.min(pagination.current_page * pagination.per_page, pagination.total_items)} of {pagination.total_items} assessments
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
              label: "Assessment ID",
              value: "custom_id",
              width: "10",
            },
            {
              label: "Title",
              width: "55",
              renderCell: (row, index) => {
                const canEdit = canEditAssessment(row);
                
                return !fromList ? 
                
                (canEdit ? (
                  <Link 
                    href={`/dashboard/assessment/${row.slug}`}
                    onClick={() => {
                      dispatch(setQuestionBanksInStore([]));
                      dispatch(setAssessmentFormInStore({})); 
                      dispatch(resetAssessmentForm());
                    }}
                  >
                    <span className="cursor-pointer hover:text-blue-800">{row.title}</span>
                  </Link>
                ) : (
                  <span
                    className="cursor-not-allowed text-gray-500"
                    title={`${row.title} (You don't have permission to edit this assessment)`}
                    onClick={(e) => {
                      e.preventDefault();
                      setNotificationMsg("You don't have permission to edit this assessment. Only the creator or super admin can edit.");
                      setIsErrorNotification(true);
                      setNotificationShow(true);
                    }}
                  >
                    {row.title}
                  </span>
                )) : (
                  <div
                    onClick={() => {
                      openModal(
                        <div className="">
                          <div className="flex justify-center items-center p-4">
                            <i class="fa-light fa-circle-info"></i>
                          </div>
                          <div className="flex justify-center">
                            <div>Do you want to add selected question(s) from question list</div>
                          </div>
                          <div className="flex justify-center space-x-4">
                            <Button onClicked={closeModal} classList="button_gen_dark" id="cancelBtn" text={"Cancel"} tooltip="Cancel adding question(s) to bank"></Button>
                            <Button
                              onClicked={async () => {
                                await AssignToBankApi(apiSession, {
                                  question_bank_id: row?.id,
                                  question_ids: selectedQuestions?.map((r) => r.id),
                                });
                                closeModal();
                                router.replace(`/dashboard/questions/list/?type=success&count=${selectedQuestions?.length}`);
                              }}
                              classList="button_gen"
                              id="createBtn"
                              icon={<i className="fas fa-trash"></i>}
                              text={"Confirm"}
                              tooltip="Confirm adding question(s) to bank"
                            ></Button>
                          </div>
                        </div>
                      );
                    }}
                  >
                    {row.title}
                  </div>
                );
              },
            },
            {
              label: "Language",
              width: "25",
              renderCell: (row, index) => {
                if(row?.languages?.length === 0) {
                  return "N/A";
                }
                const enLang = row?.languages?.find((l) => l.code === "en");
                const total_questions = enLang ? enLang.question_count : 0;


                return (
                  <div className="flex space-x-2">
                    {row?.languages?.map((l, langIndex) => {
                      const color = l.question_count === total_questions && l.question_count != 0 ? "text-green-700" : l.question_count < total_questions && l.question_count > 0 ? "text-orange-400" : "text-red-700";
                      return <span key={`${l.code}_${langIndex}`} className={`${color} uppercase`}>{l.code}
                      {langIndex < row?.languages?.length - 1 && <span className="text-black">, </span>} 
                      </span>;
                    })}
                  </div>
                );
               
              },
            },
            {
              label: "Status",
              width: "10",
              headingClass: "!text-center",
              renderCell: (row, index) => {
                let status = row?.status;
                if(typeof(status) ===  "string")
                {
                  status= row?.status == 'active'? true: false;
                }
                
                const canEdit = canEditAssessment(row);
                const isDisabled = pendingUpdates.has(row?.slug) || !canEdit;

                return (
                  <div className="flex justify-center items-center">
                  <ToggleButton
                  id={"toggle_" + index}
                  key={"ttoggle_" + index}
                  text={""}
                  onToggle={async (value) => {
                    await handleSingleAssessmentToggle(row?.slug, value, index);
                  }}
                  toggleState={status}
                  disabled={isDisabled}
                  tooltip={
                    !canEdit 
                      ? "You don't have permission to change the status. Only the creator or super admin can change the status."
                      : status 
                        ? "Click to deactivate this assessment" 
                        : "Click to activate this assessment"
                  }
                //  toggleState={row?.status == 'active'? true:row?.status =='inactive'?false:row.status }
                ></ToggleButton>
                </div>
                  // <div className="flex justify-center">
                  //   <ToggleButton
                  //     id={"toggle_status" + row?.id}
                  //     text=""
                  //     onToggle={async (value) => {
                  //       await updateAssessmentStatus(session, {
                  //         status: value ? "active" : "inactive",
                  //         slugs: [row?.slug],
                  //       });
                  //       const newData = [...data];
                  //       // Update the specific index
                  //       newData[index] = { ...newData[index], status: value ? "active" : "inactive" };
                  //       // Set the updated data
                  //       setData(newData);
                  //     }}
                  //     toggleState={row?.status !== "inactive"}
                  //   />
                  // </div>
                );
              },
            },
          ]}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {data?.length > 0
            ? data?.map((question, i) => {
                const canEdit = canEditAssessment(question);
                
                return (
                  <InfoCard
                    isSelected={selectedAssessments?.some((q) => q.id === question.id)}
                    key={question.slug}
                    canEdit={canEdit}
                    onCheckboxChenge={(isChecked, assessment) => {
                      // Only allow selection if assessment is editable
                      if (!canEdit) {
                        setNotificationMsg("You don't have permission to select this assessment. Only the creator or super admin can select it.");
                        setIsErrorNotification(true);
                        setNotificationShow(true);
                        return;
                      }
                      
                      if (selectedAssessments?.some((q) => q.id === assessment?.id)) {
                        const updatedList = selectedAssessments.filter((item) => item.id !== assessment?.id);
                        setSelectedAssessments(updatedList);
                      } else {
                        setSelectedAssessments([...selectedAssessments, assessment]);
                      }

                    }}
                    toggleButton={true}
                    toggleState={(() => {
                      let status = question?.status;
                      if (typeof status === "string") {
                        return status === 'active';
                      }
                      return status === true;
                    })()}
                    disabled={pendingUpdates.has(question?.slug) || !canEdit}
                    toggleTooltip={
                      !canEdit 
                        ? "You don't have permission to change the status. Only the creator or super admin can change the status."
                        : question?.status === 'active' || question?.status === true
                          ? "Click to deactivate this assessment" 
                          : "Click to activate this assessment"
                    }
                    onToggle={async (value) => {
                      await handleSingleAssessmentToggle(question?.slug, value, i);
                    }}
                    isCheckBox={true}
                    id={"card_" + i}
                    data={question}
                    subHeaderdata={subHeaderdata}
                    buttonClicked={viewClicked}
                    titleLink={canEdit ? `/dashboard/assessment/${question.slug}` : undefined}
                    onTitleClicked={canEdit ? undefined : () => {
                      setNotificationMsg("You don't have permission to edit this assessment. Only the creator or super admin can edit.");
                      setIsErrorNotification(true);
                      setNotificationShow(true);
                    }}
                    renderLanguages={(languages = []) => {

                      if(languages?.length === 0) {
                        return <p className=" uppercase">N/A</p>;
                      }
                      const enLang = languages.find((l) => l.code === "en");
                      const total_questions = enLang ? enLang.question_count : 0;
                      return (
                        <div className="flex flex-wrap">
                          {languages.map((l, langIndex) => {
                            const color = l.question_count === total_questions && l.question_count != 0 ? "text-green-700" : l.question_count < total_questions && l.question_count > 0 ? "text-orange-400" : "text-red-700";
                            return (
                              <div key={langIndex}>
                                <span className={`${color} uppercase`}>{l.code}</span>
                                {langIndex < languages.length - 1 && <span className="text-gray-600 mr-1">, </span>}
                              </div>
                            );
                          })}
                        </div>
                      );
                    }}
                  ></InfoCard>
                );
              })
            : Array.from({ length: 9 }).map((_, i) => <InfoCardSkeleton key={i} />)}
        </div>
      )}
      
      {/* Pagination Controls - Show below grid view */}
      {pagination && !listView && (
        <div className="flex flex-col sm:flex-row justify-between items-center mt-6 pt-4 border-t border-gray-200 gap-4">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span>
              Showing {((pagination.current_page - 1) * pagination.per_page) + 1} to {Math.min(pagination.current_page * pagination.per_page, pagination.total_items)} of {pagination.total_items} assessments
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
        </>
      )}
    </div>
    </div>
  );
}

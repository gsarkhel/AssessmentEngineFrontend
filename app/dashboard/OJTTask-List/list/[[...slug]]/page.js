"use client";
import React, { useEffect, useState } from "react";

import { useRouter ,useSearchParams} from "next/navigation";
import {
  getOJTTask_Lists,
  deleteOJTTask_ListApi,
  updateOJTStatus,
  exportOJTMainList
} from "@/modules/OJTTask_List/api";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";

import TableWithFilters, { TABLE_PAGE_SIZE_OPTIONS } from "../../../components/TableWithFilters";
import { useModal } from "@/lib/ModalProvider";
import Button from "@/components/Button";
import DropDownButton from "@/components/DropDownButton";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import InfoCard from "@/app/dashboard/components/InfoCard";
import ToggleButton from "@/components/ToggleButton";
import { AssignToOJTTaskListApi } from "@/modules/OJTTask/api";
import { setTaskListsInStore } from "@/store/slices/taskList";
import ViewToggle from "@/app/dashboard/components/ViewToggle";
import VerticleLine from "@/app/dashboard/components/VerticleLine";
import {
  hideLoader,
  setBackNavigation,
  showLoader,
} from "@/store/slices/global";
import NotificationBar from "@/components/NotificationBar";
import CustomSelectDropdown from "@/components/CustomSelectDropdown";
import { getMyProfileApi } from "@/modules/user/api";

const subHeaderdata = ["", "Languages", "Number of Task", "Status"];

export default function page({ params }) {
  const { slug: slugs } = React.use(params);
  const fromList = slugs?.length > 0 && slugs?.[0] === "addtoOJTList";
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
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const { openModal, closeModal } = useModal();
  const [listView, setListView] = useState(true);
  const [activeState, setActiveState] = useState(false);
  const [toggleNotification, setToggleNotification] = useState(false);
  const [isSelectAll, setIsSelectAll] = useState(false);
  const [selectedTask, setSelectedTask] = useState([]);
  const [notificationMsg, setnotificationMsg] = useState("");
  const [notificationShow, setNotificationShow] = useState(false);
  const [isErrorNotification, setIsErrorNotification] = useState(false);
  // Add state for tracking pending updates to prevent duplicate API calls
  const [pendingUpdates, setPendingUpdates] = useState(new Set());
  // Separate state for bulk operations
  const [isBulkOperationPending, setIsBulkOperationPending] = useState(false);
  const [currentUserRole, setCurrentUserRole] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUserEmail, setCurrentUserEmail] = useState(null);

  const { selectedTasks } = useSelector((state) => state?.task);
  const { selectedTaskLists: selectedTasksFromStore } = useSelector(
    (state) => state?.taskList
  );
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
  // Check if current user can edit an OJT Task List
  // Rules:
  // 1. Super admin can edit all OJT Task Lists
  // 2. If OJT Task List has creator data, only creator (email match) can edit
  // 3. If OJT Task List has no creator data, allow edit (backwards compatibility for old lists)
  const canEditOJTTaskList = (taskList) => {
    // Super admin can edit all OJT Task Lists
    if (isAdmin) {
      console.log("✅ Super admin - edit allowed:", taskList.id);
      return true;
    }

    // Check if OJT Task List has creator data
    if (!taskList?.creator || !taskList.creator?.email) {
      // No creator data - allow edit for backwards compatibility (old lists)
      // If you want strict enforcement, change this to return false
      console.log("⚠️ OJT Task List has no creator data, allowing edit (backwards compatibility):", taskList.id);
      return true;
    }

    // OJT Task List has creator data - check if current user is the creator
    const creatorEmail = taskList.creator.email;
    if (!currentUserEmail) {
      // No current user email - can't verify ownership, don't allow edit
      console.log("⚠️ No current user email, edit not allowed:", taskList.id);
      return false;
    }

    // Check if current user email matches creator email (case-insensitive)
    const canEdit = currentUserEmail.toLowerCase() === creatorEmail.toLowerCase();
    
    console.log("🔍 Edit permission check:", {
      taskListId: taskList.id,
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
  
  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filters.search, filters.order_by, filters.order_direction]);
  
  // Reset to first page when perPage changes
  useEffect(() => {
    setCurrentPage(1);
  }, [perPage]);
  
  useEffect(() => {
    dispatch(setBackNavigation({ label: "OJT Task Lists" }));
    // Reset notification state on component mount
    setNotificationShow(false);
    setnotificationMsg("");
    
    if (apiSession) {
      console.log("✅ API session available, calling getBanks()");
      getBanks();
    } else {
      console.log("❌ No API session available, skipping getBanks()");
    }
    return () => {
      dispatch(setBackNavigation({ label: "" }));
    };
  }, [apiSession, filters.search, filters.order_by, filters.order_direction, currentPage, perPage]);
  useEffect(() => {
    console.log("list view", listView);
  }, [listView]);
  
  // useEffect(() => {
  //   console.log("--------", searchParams.has("msg"));
  //   // Only show notification from URL params if we're not already showing one
  //   if (searchParams.has("msg") ) {
  //     try {
  //       console.log(searchParams.get("msg"));
  //       setNotificationMsg(searchParams.get("msg"));
  //       setNotificationShow(true);
        
  //       // Clear the URL parameter after showing the notification
  //       const url = new URL(window.location.href);
  //       url.searchParams.delete("msg");
  //       window.history.replaceState({}, "", url.toString());
  //     } catch (e) {
  //       console.info(e);
  //     }
  //   }
  // }, [searchParams, notificationShow]);
  useEffect(() => {
    console.log("--------", searchParams.has("msg"));
    setNotificationShow(false)
    if (searchParams.has("msg")) {
      try {
        console.log(searchParams.get("msg"));
        setnotificationMsg(searchParams.get("msg"));
        setIsErrorNotification(false); // URL messages are typically success messages
        setNotificationShow(true);
        
        // Remove msg parameter from URL after showing notification
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          url.searchParams.delete("msg");
          router.replace(url.pathname + url.search, { scroll: false });
        }
      } catch (e) {
        console.info(e);
      }
    }
  }, [searchParams, router]);
  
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
  // useEffect(() => {
  //   console.log("notificationShow useEffect triggered:", notificationShow)
  //   if (notificationShow) {
  //     const timer = setTimeout(() => {
  //       setNotificationShow(false);
  //     }, 5000);
      
  //     // Cleanup timer on unmount or when notificationShow changes
  //     return () => {
  //       clearTimeout(timer);
  //     }
  //   }
  // }, [notificationShow]);

  // Cleanup notification state on component unmount
  useEffect(() => {
    return () => {
      setNotificationShow(false);
      setnotificationMsg("");
    };
  }, []);
  const getBanks = async () => {
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      setLoading(false);
      return;
    }
    
    setLoading(true);
    console.log("filters --", filters);
    try {
      const updatedFilters = {
        ...filters,
        per_page: perPage.toString(),
        page: currentPage.toString(),
      };
      const res = await getOJTTask_Lists(apiSession, updatedFilters);
      console.log(res);

      const updatedData = res.data?.map((item) => ({
        ...item,
        status: item.status === "active" ? true : false,
      }));

      // Handle pagination response - check if API returns pagination data
      if (res.pagination) {
        setPagination(res.pagination);
        setData(updatedData || []);
      } else if (res.data) {
        // If no pagination data, calculate client-side pagination
        const totalItems = Array.isArray(updatedData) ? updatedData.length : 0;
        setPagination({
          current_page: currentPage,
          total_pages: Math.ceil(totalItems / perPage) || 1,
          total_items: totalItems,
          per_page: perPage
        });
        setData(updatedData || []);
      } else {
        setData([]);
        setPagination(null);
      }
    } catch (error) {
      console.error("❌ API call failed:", error);
      setData([]);
      setPagination(null);
    } finally {
      setLoading(false);
      dispatch(hideLoader());
    }
  };

  function viewClicked(id) {
    console.log("view clicked " + id);
    router.push("./tasks"); // or wherever
  }
  const deleteSelectedTasks = async () => {
    const selectedIds = selectedTask?.map((item) => item.id) || [];
    
    if (selectedIds.length > 0) {
      try {
        if (!apiSession) {
          console.error('❌ No valid session available for API calls');
          setnotificationMsg("No valid session available for deletion. Please try again.");
          setIsErrorNotification(true);
          setNotificationShow(true);
          closeModal();
          return;
        }
        
        await deleteOJTTask_ListApi(apiSession, selectedIds);
        
        // Only update state and close modal on success
        const remaining = selectedTask?.filter(
          (item) => !selectedIds.includes(item.id)
        );
        const str = "OJT Task List(s)";
        
        setnotificationMsg(`${selectedIds.length} ${str} deleted successfully`);
        setIsErrorNotification(false);
        setNotificationShow(true);
        setSelectedTask([]);
        dispatch(setTaskListsInStore(remaining));
        getBanks();
        closeModal();
      } catch (err) {
        console.error("❌ Delete failed:", err);
        
        // Close modal FIRST - this is critical
        closeModal();
        
        // Extract error message - handle different error formats
        let errorMessage = "Failed to delete OJT Task List(s). Please try again.";
        
        if (err?.response?.data?.message) {
          errorMessage = err.response.data.message;
        } else if (err?.response?.data?.error) {
          errorMessage = err.response.data.error;
        } else if (err?.message) {
          // Handle AxiosError format - clean up the message
          let msg = err.message;
          
          // Remove "AxiosError:" prefix if present
          msg = msg.replace(/^AxiosError:\s*/i, '');
          
          // Extract meaningful part if it contains "not able to delete"
          if (msg.includes("not able to delete")) {
            const parts = msg.split("not able to delete");
            errorMessage = parts.length > 1 
              ? `Not able to delete${parts[1].trim()}` 
              : "Not able to delete selected OJT Task List(s)";
          } else if (msg.includes("Request failed with status code")) {
            // Extract status code and create user-friendly message
            const statusMatch = msg.match(/status code (\d+)/i);
            const statusCode = statusMatch ? statusMatch[1] : err.response?.status || 'unknown';
            errorMessage = `Request failed with status code ${statusCode}. Please check your permissions.`;
          } else {
            errorMessage = msg.trim();
          }
        }
        
        // Clean up any remaining unwanted prefixes
        errorMessage = errorMessage.replace(/^\d+\s*(?:tasks?|task\s*list[s]?)\s*/i, '').trim();
        
        // Set error notification (RED) - ensure this is set BEFORE showing
        setIsErrorNotification(true);
        setnotificationMsg(errorMessage);
        // Use setTimeout to ensure modal closes before showing notification
        setTimeout(() => {
          setNotificationShow(true);
        }, 100);
        
        // Don't clear selections or update tasks on error
        return;
      }
    } else {
      closeModal();
    }
  };

  // Helper: check if all visible items are selected
  const allVisibleSelected = listView
    ? selectedTask.length === data.length && data.length > 0
    : selectedTask.length === data.length && data.length > 0;

  // Handle select all for both views - only select editable items
  const handleSelectAll = (checked) => {
    if (checked) {
      // Only select items that can be edited
      const editableItems = data.filter(item => canEditOJTTaskList(item));
      setSelectedTask(editableItems);
      setIsSelectAll(editableItems.length > 0);
      
      if (editableItems.length < data.length) {
        const nonEditableCount = data.length - editableItems.length;
        setnotificationMsg(`Only ${editableItems.length} editable OJT Task List(s) selected. ${nonEditableCount} item(s) cannot be selected.`);
        setIsErrorNotification(false);
        setNotificationShow(true);
      }
    } else {
      setSelectedTask([]);
      setIsSelectAll(false);
    }
  };

  // Handle view toggle (do not reset selection)
  const handleViewToggle = () => {
    setListView((prev) => !prev);
    // Do NOT reset selectedTask or isSelectAll
  };

  // Optimized single item toggle with optimistic updates
  const handleSingleToggle = async (taskId, newValue, index) => {
    // Prevent duplicate API calls for this specific item
    if (pendingUpdates.has(taskId)) {
      return;
    }

    // Prevent individual toggles during bulk operations
    if (isBulkOperationPending) {
      return;
    }

    // Check if user can edit this OJT Task List
    const taskList = data.find(d => d.id === taskId);
    if (!taskList) {
      setnotificationMsg("OJT Task List not found.");
      setIsErrorNotification(true);
      setNotificationShow(true);
      return;
    }

    if (!canEditOJTTaskList(taskList)) {
      setnotificationMsg("You don't have permission to change the status of this OJT Task List. Only the creator or super admin can change the status.");
      setIsErrorNotification(true);
      setNotificationShow(true);
      return;
    }

    // Add to pending updates
    setPendingUpdates(prev => new Set(prev).add(taskId));

    // Optimistic update - immediately update UI
    setData(prevData => {
      const newData = [...prevData];
      newData[index] = { ...newData[index], status: newValue };
      return newData;
    });

    try {
      await updateOJTStatus(apiSession, {
        status: newValue ? "active" : "inactive",
        ids: [taskId],
      });
      
      // Show success notification only for user clicks
      setnotificationMsg("Status updated successfully.");
      setIsErrorNotification(false);
      setNotificationShow(true);
    } catch (error) {
      console.error("Failed to update status:", error);
      
      // Revert optimistic update on error
      setData(prevData => {
        const newData = [...prevData];
        newData[index] = { ...newData[index], status: !newValue };
        return newData;
      });
      
      setnotificationMsg("Failed to update status. Please try again.");
      setIsErrorNotification(true);
      setNotificationShow(true);
    } finally {
      // Remove from pending updates
      setPendingUpdates(prev => {
        const newSet = new Set(prev);
        newSet.delete(taskId);
        return newSet;
      });
    }
  };

  // Optimized bulk toggle for selected items
  const handleBulkToggle = async (newValue) => {
    const selectedIds = selectedTask?.map((item) => item.id);
    
    if (!selectedIds || selectedIds.length === 0) {
      return;
    }

    // Check if all selected items are editable
    const nonEditableItems = selectedIds.filter(id => {
      const item = data.find(d => d.id === id);
      return item && !canEditOJTTaskList(item);
    });

    if (nonEditableItems.length > 0) {
      const nonEditableCount = nonEditableItems.length;
      const totalCount = selectedIds.length;
      
      if (nonEditableCount === totalCount) {
        // All selected items are non-editable
        setnotificationMsg("You are not able to change the status. You don't have permission to change the status of the selected OJT Task List(s). Only the creator or super admin can change the status.");
      } else {
        // Some items are non-editable
        setnotificationMsg(`You are not able to change the status of ${nonEditableCount} out of ${totalCount} selected OJT Task List(s). Only the creator or super admin can change the status.`);
      }
      setIsErrorNotification(true);
      setNotificationShow(true);
      return;
    }

    // Check if any selected items actually have a different status
    const itemsToUpdate = selectedIds.filter(id => {
      const item = data.find(d => d.id === id);
      return item && item.status !== newValue;
    });

    if (itemsToUpdate.length === 0) {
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
      await updateOJTStatus(apiSession, {
        status: newValue ? "active" : "inactive",
        ids: selectedIds,
      });
      
      setnotificationMsg("Status updated successfully.");
      setIsErrorNotification(false);
      setNotificationShow(true);
    } catch (error) {
      console.error("Failed to update status:", error);
      
      // Revert optimistic update on error
      setData(prevData => {
        return prevData.map((item) => {
          if (selectedIds.includes(item.id)) {
            return { ...item, status: !newValue };
          }
          return item;
        });
      });
      
      setnotificationMsg("Failed to update status. Please try again.");
      setIsErrorNotification(true);
      setNotificationShow(true);
    } finally {
      // Clear bulk operation pending state
      setIsBulkOperationPending(false);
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
          <p><strong>OJT Task Lists Count:</strong> {data.length}</p>
        </div>
        <button 
          onClick={() => {
            console.log("🔄 Manual trigger - calling getBanks()");
            getBanks();
          }}
          className="mt-2 px-3 py-1 bg-blue-500 text-white text-sm rounded hover:bg-blue-600"
        >
          Manual Load OJT Task Lists
        </button>
      </div> */}
      
      <div className="conty_header_ar">
        <div className="conty_header_left">
          {/* <h2 className="conty_header_text">task Bank List</h2>
          <h2 className="text-sm ">Manage task Bank</h2> */}
        </div>
        <div className="conty_header_right conty_header_right2sec">
          <div className="flex space-x-2 flex-wrap gap-2">
            <div>

                <div className="mr-5">
                  <ToggleButton
                    id={"toggle_all"}
                    text={
                      <div className="flex flex-col text-sm font-sans">
                        <span className="text-gray-500 text-xs">Status</span>
                        <span className="text-black font-semibold">
                          Active/Inactive
                        </span>
                      </div>
                    }
                    onToggle={async (value) => {
                      setActiveState(value);
                      await handleBulkToggle(value);
                    }}
                    toggleState={activeState}
                    disabled={isBulkOperationPending}
                    tooltip={selectedTask?.length > 0 ? `Toggle status for ${selectedTask.length} selected OJT Task List(s)` : "Select OJT Task Lists to toggle status"}
                  ></ToggleButton>
                </div>
            </div>
           <div className="flex space-x-2 gap-2">  


                <button
                  onClick={() => {
                    router.push("/dashboard/OJTTask-List/create");
                  }}
                  className="button_gen"
                  id=""
                  title="Create a new OJT Task List"
                >
                  <span>
                    <i className="far fa-plus"></i>
                  </span>
                  <span>Create</span>
                </button>
             
                <Button
                   text={"Export"}
                   classList="button_gen"
                  icon={<i className="fas fa-file-export"></i>}
                  tooltip={selectedTask?.length > 0 ? `Export ${selectedTask.length} selected OJT Task List(s)` : "Export all OJT Task Lists"}
                  onClicked={async () => {
                    if (!apiSession) {
                      setnotificationMsg("No valid session available for export. Please try again.");
                      setNotificationShow(true);
                      return;
                    }
                    
                    try {
                      dispatch(showLoader());
                      const filters = {
                        tasklist_ids: selectedTask?.map((item) => item.id).join(',')
                      }
                      
                      // If exactly one item is selected, use its custom_id for filename
                      // Otherwise (0 or multiple selected), use default MainList filename
                      const customId = selectedTask?.length === 1 ? selectedTask[0]?.custom_id : null;
                      
                      await exportOJTMainList(apiSession, filters, customId);
                      setnotificationMsg("OJT Task Lists exported successfully!");
                      setNotificationShow(true);
                    } catch (error) {
                      setnotificationMsg(
                        error?.response?.data?.message ||
                          error?.message ||
                          "Failed to export OJT Task List. Please try again."
                      );
                      setNotificationShow(true);
                    } finally {
                      dispatch(hideLoader());
                    }
                  }}
                  ></Button>
              
                <VerticleLine />
                <button
                  onClick={() => {
                    openModal(
                      <div className="flex flex-col items-center justify-center">
                        <div className="flex justify-center items-center p-4">
                          <i className="far fa-times-circle text-red-500 text-5xl"></i>
                        </div>
                        <div className="text-center p-4">
                          <h2 className="text-2xl font-semibold mb-2">Are you sure?</h2>
                          <p className="text-gray-500 text-sm font-semibold">
                            Do you really want to delete the selected OJT(s)?
                            <br />
                            This action cannot be undone.
                          </p>
                        </div>
                        <div className="flex justify-center items-center space-x-4 mt-2">
                          <Button
                            onClicked={closeModal}
                            classList="button_gen_dark flex items-center justify-center whitespace-nowrap text-xs sm:text-sm lg:text-base flex-shrink-0"
                            id="cancelBtn"
                            text={"Cancel"}
                            tooltip="Cancel deletion"
                          ></Button>
                          <Button
                            onClicked={deleteSelectedTasks}
                            classList="flex items-center justify-center bg-red-500 gap-x-2 whitespace-nowrap text-xs sm:text-sm lg:text-base flex-shrink-0"
                            id="createBtn"
                            icon={<i className="fas fa-trash"></i>}
                            text={"Delete"}
                            tooltip="Confirm deletion of selected OJT Task Lists"
                          ></Button>
                        </div>
                      </div>
                    );
                  }}
                  className={`button_gen_dark ${
                    selectedTask?.length > 0
                      ? "!bg-[#d7000f] cursor-pointer"
                      : "pointer-events-none"
                  } whitespace-nowrap text-xs sm:text-sm lg:text-base flex-shrink-0`}
                  id=""
                  title={selectedTask?.length > 0 ? `Delete ${selectedTask.length} selected OJT Task List(s)` : "Select OJT Task Lists to delete"}
                >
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
              value={filters.search || ""}
              onChange={(e) => {
                const searchValue = e?.target?.value;
                // Always update filters, even when search is cleared (empty string)
                setFilters({ ...filters, search: searchValue || "" });
              }}
              type="text"
              placeholder="Search OJT Task List"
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
                  const editableItems = data.filter(item => canEditOJTTaskList(item));
                  return editableItems.length > 0 && selectedTask.length === editableItems.length &&
                    editableItems.every(item => selectedTask.some(selected => selected.id === item.id));
                })()}
                onChange={(e) => handleSelectAll(e.target.checked)}
              />
              <span className="text-gray-800 font-medium">Select All</span>
            </label>
          )}
          <ViewToggle listView={listView} setListView={handleViewToggle} />

          <div className="flex items-center gap-2">
            <label className="text-sm font-semibold text-gray-700">
              Sort By
            </label>
            <div className="w-50">
              <CustomSelectDropdown
                options={LanguageData?.map((option) => ({
                  value: option.code,
                  code: option.code,
                  name: option.name,
                  label: option.name,
                })) || []}
                value={
                  filters.order_by === "created_at" && filters.order_direction === "desc"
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
                        order_by: "created_at",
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
      <div>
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
      </div>
      {console.log(listView, "data?.length ", data?.length)}
      <div className="question_dashboard" style={{ overflowY: "auto" , height: "calc(100vh - 250px)", paddingRight: "10px"}}>
      {loading ? (
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading OJT Task Lists...</p>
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
          onCheckboxChenge={(selectedRows) => {
            // Filter out non-editable items to ensure only editable items are selected
            const editableRows = selectedRows.filter(row => canEditOJTTaskList(row));
            setSelectedTask(editableRows);
            dispatch(setTaskListsInStore(editableRows));
            console.log(editableRows, "selectedTasksFromStore ", selectedTasks);
            
            // Show notification if some items were filtered out
            if (selectedRows.length > editableRows.length) {
              const filteredCount = selectedRows.length - editableRows.length;
              setnotificationMsg(`${filteredCount} OJT Task List(s) cannot be selected. Only the creator or super admin can select them.`);
              setIsErrorNotification(true);
              setNotificationShow(true);
            }
          }}
          selectedRowIds={selectedTask?.map(row => row.id)} 
          canSelectRow={canEditOJTTaskList}
          data={data}
          customPagination={true}
          footerContent={
            pagination && (
              <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <span>
                    Showing {((pagination.current_page - 1) * pagination.per_page) + 1} to {Math.min(pagination.current_page * pagination.per_page, pagination.total_items)} of {pagination.total_items} OJT task lists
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
              label: "OJT Task List ID",
              value: "custom_id",
              width: "12",
            },
            {
              label: "Title",
              width: "43",

              renderCell: (row, index) => {
                // Utility: fallback for empty/undefined
                const title = row.title || "";
                const canEdit = canEditOJTTaskList(row);
                
                return !fromList ? (
                  canEdit ? (
                    // <Link href={`/dashboard/OJTTask/list/${row.id}/${row.title}`}>
                      <div
                        className="cursor-pointer truncate whitespace-nowrap overflow-hidden hover:text-blue-800"
                        title={title}
                        style={{ display: "block" }}
                        onClick={() => {  
                          router.push(`/dashboard/OJTTask/list/${row.id}/${row.title}`);
                        }}
                      >
                        {title}
                      </div>
                    // </Link>
                  ) : (
                    <div
                      className="cursor-not-allowed text-gray-500 truncate whitespace-nowrap overflow-hidden"
                      title={`${title} (You don't have permission to edit this OJT Task List)`}
                      onClick={(e) => {
                        e.preventDefault();
                        setnotificationMsg("You don't have permission to edit this OJT Task List. Only the creator or super admin can edit.");
                        setIsErrorNotification(true);
                        setNotificationShow(true);
                      }}
                      style={{ display: "block" }}
                    >
                      {title}
                    </div>
                  )
                ) : (
                  <div
                    className="cursor-pointer truncate whitespace-nowrap overflow-hidden"
                    title={title}
                    style={{  display: "block" }}
                    onClick={() => {
                      openModal(
                        <div className="">
                          <div className="flex justify-center items-center p-4">
                            <i className="fa-light fa-circle-info"></i>
                          </div>
                          <div className="flex justify-center">
                            <div>
                              Do you want to add {selectedTasks?.length} from
                              Task list
                            </div>
                          </div>
                          <div className="flex justify-center space-x-4">
                            <Button
                              onClicked={closeModal}
                              classList="button_gen_dark"
                              id="cancelBtn"
                              text={"Cancel"}
                            ></Button>
                            <Button
                              onClicked={async () => {
                                if (!apiSession) {
                                  console.error('❌ No valid session available for API calls');
                                  return;
                                }
                                await AssignToOJTTaskListApi(apiSession, {
                                  ojt_tasklist_id: row?.id,
                                  task_ids: selectedTasks?.map((r) => r.id),
                                });
                                closeModal();
                                router.replace(
                                  `/dashboard/OJTTask/list/?type=success&count=${selectedTasks?.length}`
                                );
                              }}
                              classList="button_gen"
                              id="createBtn"
                              icon={<i className="fas fa-trash"></i>}
                              text={"Confirm"}
                            ></Button>
                          </div>
                        </div>
                      );
                    }}
                  >
                    {title}
                  </div>
                );
              },
            },

            {
              label: "Number of Tasks",
              width: "8",

              renderCell: (row, index) => {
                const t_counts = row?.languages[0]?.task_count || 0; //.map((l) => l.task_count);

                return t_counts;
              },
            },
            {
              label: "Language",
              width: "27",

              renderCell: (row, index) => {
                // Check if languages exist and have items
                if (!row?.languages || row.languages.length === 0) {
                  return <div className="flex space-x-2">N/A</div>;
                }

                // Find the English language entry (if any)
                const enLang = row?.languages?.find((l) => l.code === "en");
                const total_tasks = enLang ? enLang.task_count : 0;

                return (
                  <div className="flex space-x-2">
                    {row?.languages?.map((l, langIndex) => {
                      const color =
                        l.task_count === total_tasks && l.task_count !== 0
                          ? "text-[#00847E]"
                          : l.task_count < total_tasks && l.task_count > 0
                          ? "text-[#FFA500]"
                          : "text-[#FFA500]";
                      return (
                        <p
                          key={`${l.code}_${langIndex}`}
                          className={`${color} uppercase`}
                        >
                        <span
                              key={`${l.code}_${langIndex}`}
                              className={`${color} uppercase`}
                            >
                              {l.code}
                              {langIndex < row?.languages?.length - 1 && <span className="text-black">, </span>}
                            </span>
                        </p>
                      );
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
                const canEdit = canEditOJTTaskList(row);
                const isDisabled = pendingUpdates.has(row?.id) || !canEdit;
                
                return (
                  <div className="flex justify-center items-center">
                  <ToggleButton
                    id={"toggle_" + index}
                    key={"ttoggle_" + index}
                    text={""}
                    onToggle={async (value, type= 'state') => {
                      await handleSingleToggle(row?.id, value, index);
                    }}
                    toggleState={row?.status}
                    disabled={isDisabled}
                    tooltip={
                      !canEdit 
                        ? "You don't have permission to change the status. Only the creator or super admin can change the status."
                        : row?.status 
                          ? "Click to deactivate this OJT Task List" 
                          : "Click to activate this OJT Task List"
                    }
                  ></ToggleButton>
                  </div>
                );
              },
            },
          ]}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {/* Grid view select all checkbox */}
        
          {data?.length > 0 ? (
            data?.map((task, i) => {
              const canEdit = canEditOJTTaskList(task);
              
              const toggleDisabled = pendingUpdates.has(task?.id) || !canEdit;
              
              return (
                <InfoCard
                  key={task.slug}
                  id={"card_" + i}
                  data={task}
                  subHeaderdata={subHeaderdata}
                  buttonClicked={viewClicked}
                  tcount={task?.languages[0]?.task_count || 0}
                  toggleButton={true}
                  toggleState={task.status}
                  activeState={task.status}
                  disabled={toggleDisabled}
                  toggleTooltip={
                    !canEdit 
                      ? "You don't have permission to change the status. Only the creator or super admin can change the status."
                      : task.status 
                        ? "Click to deactivate this OJT Task List" 
                        : "Click to activate this OJT Task List"
                  }
                  onToggle={async (value, type = 'state') => {
                    await handleSingleToggle(task?.id, value, i);
                  }}
                  isCheckBox={true}
                  canEdit={canEdit}
                  titleLink={canEdit ? `/dashboard/OJTTask/list/${task.id}/${task.title}` : undefined}
                  onTitleClicked={canEdit ? undefined : () => {
                    setnotificationMsg("You don't have permission to edit this OJT Task List. Only the creator or super admin can edit.");
                    setIsErrorNotification(true);
                    setNotificationShow(true);
                  }}
                  isSelected={selectedTask.some((r) => r.id === task.id)}
                  onCheckboxChenge={() => {
                    // Only allow selection if item is editable
                    if (!canEdit) {
                      setnotificationMsg("You don't have permission to select this OJT Task List. Only the creator or super admin can select it.");
                      setIsErrorNotification(true);
                      setNotificationShow(true);
                      return;
                    }
                    
                    setSelectedTask((prev) => {
                      const exists = prev.some((r) => r.id === task.id);
                      return exists
                        ? prev.filter((r) => r.id !== task.id)
                        : [...prev, task];
                    });
                  }}
                  // Add a renderLanguages prop to control language color as in list view
                  renderLanguages={(languages = []) => {
                    // Check if languages exist and have items
                    if (!languages || languages.length === 0) {
                      return <div className="flex gap-1 flex-wrap">N/A</div>;
                    }

                    const enLang = languages.find((l) => l.code === "en");
                    const total_tasks = enLang ? enLang.task_count : 0;
                    return (
                      <div className="flex gap-1 flex-wrap">
                        {languages.map((l, langIndex) => {
                          const color =
                            l.task_count === total_tasks && l.task_count !== 0
                              ? "text-[#00847E]"
                              : l.task_count < total_tasks && l.task_count > 0
                              ? "text-[#FFA500]"
                              : "text-[#FFA500]";
                          return (
                            <span
                              key={`${l.code}_${langIndex}`}
                              className={`${color} uppercase`}
                            >
                              {l.code}
                              {langIndex < languages.length - 1 && <span className="text-black">, </span>}
                            </span>
                          );
                        })}
                      </div>
                    );
                  }}
                ></InfoCard>
              );
            })
          ) : null}
        </div>
      )}
      
      {/* Pagination Controls - Show below grid view */}
      {pagination && !listView && (
        <div className="flex flex-col sm:flex-row justify-between items-center mt-6 pt-4 border-t border-gray-200 gap-4">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span>
              Showing {((pagination.current_page - 1) * pagination.per_page) + 1} to {Math.min(pagination.current_page * pagination.per_page, pagination.total_items)} of {pagination.total_items} OJT task lists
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

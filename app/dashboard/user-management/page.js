"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import Button from "@/components/Button";
import ToggleButton from "@/components/ToggleButton";
import SearchBar from "@/components/SearchBar";
import NotificationBar from "@/components/NotificationBar";
import { getAllUsersApi, getAllAdminsApi, updateUserApi, deleteAdminUserApi, getWorkdayWorkersApi, getWorkdaySyncStatusApi, assignRoleApi, removeManagerRoleApi  } from "@/modules/user/api";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession, getAccessToken } from "@/app/utils/sessionHelper";
import { useDispatch, useSelector } from "react-redux";
import { hideLoader, setBackNavigation, setUsers, showLoader } from "@/store/slices/global";
import TableWithFilters, { TABLE_PAGE_SIZE_OPTIONS } from "../components/TableWithFilters";
import Link from "next/link";
import VerticleLine from "../components/VerticleLine";
import { useModal } from "@/lib/ModalProvider";
import CustomSelectDropdown from "@/components/CustomSelectDropdown";
import LoadingSpinner from "@/components/LoadingSpinner";

const tabs = [
  {
    label: "Super Admin",
    id: "super_admin",
  },
  {
    label: "Users",
    id: "users",
  },
];

const SortData = [
  {
    name: "Most Recent to Oldest",
    code: "created_at",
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


export default function Dashboard() {
  const searchParams = useSearchParams();
  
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
  const [searchQuery, setSearchQuery] = useState("");
  // Debounced search query for API calls - only updates after user stops typing
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  
  // Notification state
  const [notificationShow, setNotificationShow] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState("");
  
  // Debounce search query - update debounced value after user stops typing
  // CRITICAL: If search is cleared (empty), update immediately without delay
  useEffect(() => {
    // CRITICAL: If search is cleared (empty string), update immediately without any delay
    // This handles rapid backspacing where user clears the search
    if (searchQuery === "") {
      // Check if debounced value needs to be updated
      if (debouncedSearchQuery !== "") {
        console.log(`🧹 Search cleared - updating debounced value immediately (was: "${debouncedSearchQuery}")`);
        // Store old value in ref before clearing for comparison in main useEffect
        prevDebouncedSearchRef.current = debouncedSearchQuery;
        setDebouncedSearchQuery("");
      }
      // If already empty, no change needed
      return; // No need for timer when clearing
    }
    
    // For non-empty values, use debounce delay
    const timer = setTimeout(() => {
      // Use a ref to capture the current debounced value at the time the timer was set
      // This avoids stale closure issues
      const currentDebouncedValue = debouncedSearchQuery;
      if (currentDebouncedValue !== searchQuery) {
        // Update ref with previous value for comparison before updating state
        prevDebouncedSearchRef.current = currentDebouncedValue;
        setDebouncedSearchQuery(searchQuery);
        console.log(`⏱️ Debounced search query updated: "${currentDebouncedValue}" -> "${searchQuery}"`);
      }
    }, 400); // Wait 400ms after user stops typing
    
    // Cleanup timer if searchQuery changes before delay completes
    return () => {
      clearTimeout(timer);
    };
  }, [searchQuery]); // Only depend on searchQuery, not debouncedSearchQuery to avoid re-triggering
  
  
  // Update apiSession whenever authentication data changes
  useEffect(() => {
    const session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    console.log('🔍 Session Debug Info:', {
      isNextAuth,
      isWorkday,
      hasNextAuthSession: !!nextAuthSession,
      hasUserInfo: !!userInfo,
      hasApiSession: !!session,
      authLoading,
      isAuthenticated
    });
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo, authLoading, isAuthenticated]);
  
  const [users, setUser] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [adminPagination, setAdminPagination] = useState(null);
  const [adminCurrentPage, setAdminCurrentPage] = useState(1);
  const [adminPerPage, setAdminPerPage] = useState(TABLE_PAGE_SIZE_OPTIONS[0]);
  // Pagination state for users tab
  const [userPagination, setUserPagination] = useState(null);
  const [userCurrentPage, setUserCurrentPage] = useState(1);
  const [userPerPage, setUserPerPage] = useState(TABLE_PAGE_SIZE_OPTIONS[0]);
  const [isAddAuthor, setisAddAuthor] = useState(false);
  
  // Track if a fetch is in progress to prevent race conditions
  const isFetchingRef = useRef(false);
  const lastFetchSearchQueryRef = useRef("");
  // Track previous debounced search query to detect when it becomes empty
  const prevDebouncedSearchRef = useRef("");
  // Track if we're loading data (for showing loader instead of old data)
  const [isLoadingData, setIsLoadingData] = useState(false);
  
  // Helper function to generate temporary IDs for users with null IDs
  const generateTempId = (user, index) => {
    if (user.id !== null && user.id !== undefined) {
      return user.id;
    }
    // Generate a temporary ID using email and index for uniqueness
    return `temp_${user.email}_${index}`;
  };
  
  // Helper function to add temporary IDs to user data
  const addTempIdsToUsers = (userList) => {
    return userList.map((user, index) => ({
      ...user,
      tempId: generateTempId(user, index),
      displayId: user.id || "-" // For display purposes
    }));
  };
  
  const [selectedOrder, setSelectedOrder] = useState("desc");
  const [order_by, setOrder_by] = useState("id");
  const [filter_by, setFilter_by] = useState("all");
  const [selectedTab, setSelectedTab] = useState(() => {
    // Initialize tab state from localStorage or default to first tab
    if (typeof window !== 'undefined') {
      const savedTabId = localStorage.getItem('user-management-selected-tab');
      if (savedTabId) {
        const savedTab = tabs.find(tab => tab.id === savedTabId);
        if (savedTab) {
          return savedTab;
        }
      }
    }
    return tabs[0];
  });
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncJobId, setSyncJobId] = useState(null);
  const [hasFinishedLoading, setHasFinishedLoading] = useState(false); // Track if initial load has finished
  const router = useRouter();
  const dispatch = useDispatch();
  const { openModal, closeModal } = useModal();
  const loader = useSelector((state) => state?.global?.loader);

  // Define column configurations inside component to access state
  const getUsersColumns = () => [
    {
      label: "ID",
      value: "displayId",
      width: "10",
      renderCell: (row, index) => {
        // Show displayId (original ID or "-" for null IDs)
        return row.displayId || "-";
      },
    },
    {
      label: "Name",
      width: "20",
      renderCell: (row, index) => {
        // Make name clickable only if user is content author AND manager is active
        const isContentAuthor = row.roles && row.roles.name === "content_author";
        const isInstructor = row.roles && row.roles.name === "instructor";
        const isManagerActive = row.isManager === true;
        console.log(row, "row");
        const isClickable = isInstructor || (isContentAuthor && isManagerActive);
        
        return isClickable ? (
          <Link href={`/dashboard/user-management/${row.id}/location-ojt`}>
            <span className="cursor-pointer text-blue-800 hover:text-blue-700">{row?.name}</span>
          </Link>
        ) : (
          <span>{row?.name}</span>
        );
      },
    },
    {
      label: "Email",
      width: "30",
      value: "email",
    },
    {
      label: "Location",
      width: "20",
      renderCell: (row, index) => {
        // Handle location object from Workday or simple string
        if (row.location && typeof row.location === 'object') {
          return row.location.location || row.location.department || "Unknown";
        }
        return row.location || "Kingston"; // Default location for demo
      },
    },
    {
      label: "Assigned As",
      width: "15",
      renderCell: (row, index) => {
        if (row.roles && row.roles.name === "content_author") return "Content Author";
        if (row.roles && row.roles.name === "instructor") return "Instructor";
        if (row.roles && row.roles.name === "super_admin") return "Super Admin";
        // Don't show "Learner" role - treat it as unassigned
        return "-";
      },
    },
    {
      label: "Manager",
      width: "5",
      headingClass: "!text-center",
      renderCell: (row, index) => {
        return (
          <div className="flex justify-center">
            <ToggleButton
              id={"toggle_manager" + row?.id}
              text=""
              toggleState={row.isManager === true}
              onToggle={(value) => {
                // Show confirmation modal before toggling
                showManagerToggleConfirmation(row, value);
              }}
            />
          </div>
        );
      },
    },
    {
      label: "",
      width: "5",
      headingClass: "!text-center",
      renderCell: (row, index) => {
        const isInstructor = row.roles && row.roles.name === "instructor";
        const isManager = row.isManager === true;
        
        // Only show edit icon for instructor or manager roles
        if (isInstructor || isManager) {
          return (
            <div className="flex justify-center">
              <Link href={`/dashboard/user-management/${row.id}/location-ojt`}>
                <i className="fas fa-edit text-gray-600 hover:text-gray-800 cursor-pointer" title="Edit user"></i>
              </Link>
            </div>
          );
        }
        return <div className="flex justify-center">-</div>;
      },
    },
  ];

  const getSuperAdminColumns = () => [
    {
      label: "ID",
      value: "id",
      width: "10",
    },
    {
      label: "Name",
      width: "30",
      renderCell: (row, index) => {
        return <Link href={`/dashboard/profile/${row.id}`}>{row.name}</Link>;
      },
    },
    {
      label: "Email",
      value: "email",
      width: "25",
    },
    {
      label: "Last Login",
      width: "20",
      renderCell: (row, index) => {
        return row.last_login_at ? row.last_login_at : "Never";
      },
    },
    {
      label: "Status",
      width: "15",
      headingClass: "!text-center",
      renderCell: (row, index) => {
        return (
          <div className="flex justify-center">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-gray-700 min-w-[60px] text-right">
                {row.is_active === 1 || row.is_active === true ? "Active" : "Inactive"}
              </span>
              <ToggleButton
                id={"toggle_status" + row?.id}
                text=""
                tooltip="Toggle Admin Status"
                toggleState={row.is_active === 1 || row.is_active === true}
                onToggle={async (value) => {
                  console.log(`🔄 Toggle Status for admin ${row.name} (ID: ${row.id}) to: ${value}`);
                  
                  // Update local state immediately for better UX
                  const updatedAdmins = admins.map(admin => {
                    if (admin.id === row.id) {
                      return { ...admin, is_active: value ? 1 : 0 };
                    }
                    return admin;
                  });
                  setAdmins(updatedAdmins);
                  
                  // API integration for admin status update
                  if (!apiSession) {
                    console.log('✅ Status updated in local state (API disabled)');
                    return;
                  }

                  dispatch(showLoader());
                  const payload = {
                    name: row?.name,
                    email: row?.email,
                    role: row?.roles?.name || "",
                    status: value
                  };

                  try {
                    await updateUserApi(apiSession, payload, row?.id);
                    console.log(`✅ Admin status updated successfully for ${row.name}`);
                  } catch (error) {
                    console.error("❌ Failed to update admin status:", error);
                    // Revert local state on error
                    const revertedAdmins = admins.map(admin => {
                      if (admin.id === row.id) {
                        return { ...admin, is_active: !value ? 1 : 0 };
                      }
                      return admin;
                    });
                    setAdmins(revertedAdmins);
                  } finally {
                    dispatch(hideLoader());
                  }
                }}
              />
            </div>
          </div>
        );
      },
    },
  ];

  // Function to remove msg parameter from URL
  const removeMsgFromUrl = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.delete('msg');
    router.replace(url.pathname + url.search, { scroll: false });
  };


  const getUsers = async (searchQueryToUse = null) => {
    // Use provided search query or current debouncedSearchQuery to avoid closure issues
    const queryToUse = searchQueryToUse !== null ? searchQueryToUse : debouncedSearchQuery;
    
    if (selectedTab.id === "super_admin") {
      await getAdmins(queryToUse);
    } else {
      await getRegularUsers(queryToUse);
    }
  };
  // Handle URL parameters for notifications
  useEffect(() => {
    console.log("--------", searchParams.has("msg"));
    if (searchParams.has("msg")) {
      try {
        console.log(searchParams.get("msg"));
        setNotificationMsg(searchParams.get("msg"));
        setNotificationShow(true);
      } catch (e) {
        console.info(e);
      }
    }
  }, [searchParams]);
  
  // Handle notification display and auto-hide
  useEffect(() => {
    console.log("notificationShow useEffect triggered:", notificationShow)
    if (notificationShow) {
      console.log("Setting up timer for notification")
      const timer = setTimeout(() => {
        console.log("Timer expired, hiding notification")
        setNotificationShow(false);
        removeMsgFromUrl();
      }, 5000);
      
      // Cleanup timer on unmount or when notificationShow changes
      return () => {
        console.log("Cleaning up timer")
        clearTimeout(timer);
      }
    }
  }, [notificationShow]);

  // Track previous filter values to detect filter changes vs pagination changes
  const prevFilterRefs = useRef({
    debouncedSearchQuery: "",
    selectedOrder: "",
    order_by: "",
    selectedTabId: "",
    filter_by: "",
    adminCurrentPage: 1,
    adminPerPage: TABLE_PAGE_SIZE_OPTIONS[0],
    userCurrentPage: 1,
    userPerPage: TABLE_PAGE_SIZE_OPTIONS[0]
  });
  const isResettingPaginationRef = useRef(false);
  
  // SINGLE UNIFIED useEffect for ALL data fetching
  // This handles: search, filters, sorting, tab changes, pagination, and session loading
  useEffect(() => {
    // Reduced logging - only log when there are significant changes
    if (debouncedSearchQuery !== "" || selectedTab?.id === "users") {
      console.log("🔄 Fetching data:", {
        tab: selectedTab?.id,
        search: debouncedSearchQuery || "(empty)",
        page: selectedTab?.id === "users" ? userCurrentPage : adminCurrentPage
      });
    }
    
    // Only fetch if we have an apiSession and auth is not loading
    if (!apiSession || authLoading) {
      console.log("⏸️ Skipping fetch - no API session available or auth still loading");
      if (!apiSession) {
        // Clear data if no session
        setUser([]);
        setAdmins([]);
        setAdminPagination(null);
        setUserPagination(null);
        dispatch(setUsers([]));
      }
      return;
    }
    
    // Check if any filter/search/sort/tab changed (not just pagination)
    const prev = prevFilterRefs.current;
    // Normalize empty strings and undefined for comparison
    const prevSearch = (prev.debouncedSearchQuery || "").trim();
    const currentSearch = (debouncedSearchQuery || "").trim();
    const immediateSearch = (searchQuery || "").trim(); // Check immediate value too
    
    // CRITICAL: If immediate searchQuery is empty but debouncedSearchQuery is not,
    // this means user cleared the search but debounce hasn't fired yet
    // We'll use the immediate empty value for the API call instead of waiting for debounce
    if (immediateSearch === "" && debouncedSearchQuery !== "") {
      console.log("🚨 CRITICAL: searchQuery is empty but debouncedSearchQuery is not - will use empty for API call");
      // Store old value for comparison
      prevDebouncedSearchRef.current = debouncedSearchQuery;
    }
    
    // Capture previous debounced value BEFORE we update the ref
    // This helps detect when search is cleared via backspace
    // Initialize ref if it's empty (first run)
    if (prevDebouncedSearchRef.current === "" && debouncedSearchQuery !== "") {
      prevDebouncedSearchRef.current = debouncedSearchQuery;
    }
    const prevDebouncedValue = (prevDebouncedSearchRef.current || "").trim();
    const searchChanged = prevSearch !== currentSearch;
    
    // CRITICAL: Detect if search was cleared (had value, now empty)
    // Check multiple sources:
    // 1. Previous debounced value vs current debounced value
    // 2. Previous ref value vs current debounced value
    // 3. Immediate searchQuery is empty (user cleared it, debounce will update on next render)
    const searchWasCleared = 
      (prevSearch !== "" && currentSearch === "") ||
      (prevDebouncedValue !== "" && currentSearch === "") ||
      (immediateSearch === "" && debouncedSearchQuery !== ""); // User cleared but debounce hasn't updated yet
    
    const isFilterChange = 
      searchChanged ||
      searchWasCleared || // Explicitly include search cleared as a filter change
      prev.selectedOrder !== selectedOrder ||
      prev.order_by !== order_by ||
      prev.selectedTabId !== selectedTab?.id ||
      prev.filter_by !== filter_by;
    
    // CRITICAL: When filter/search changes, clear old data and show loader
    if (isFilterChange && !isResettingPaginationRef.current) {
      console.log("🔄 Filter/search changed - clearing old data and showing loader");
      setIsLoadingData(true);
      // Clear old data immediately when filter/search changes
      if (selectedTab.id === "super_admin") {
        setAdmins([]);
      } else {
        setUser([]);
        dispatch(setUsers([]));
      }
    }
    
    // Log filter changes for debugging
    if (isFilterChange) {
      console.log("🔄 Filter change detected:", {
        searchChanged,
        searchWasCleared,
        prevSearch: prevSearch || "(empty)",
        currentSearch: currentSearch || "(empty)",
        prevDebouncedValue: prevDebouncedValue || "(empty)",
        selectedOrderChanged: prev.selectedOrder !== selectedOrder,
        order_byChanged: prev.order_by !== order_by,
        tabChanged: prev.selectedTabId !== selectedTab?.id,
        filter_byChanged: prev.filter_by !== filter_by
      });
    }
    if (searchWasCleared) {
      console.log("🧹 Search was cleared - forcing data refresh");
      // Reset to page 1 when search is cleared (if not already on page 1)
      if (selectedTab.id === "users" && userCurrentPage !== 1) {
        console.log("🧹 Resetting to page 1 after search cleared");
        setUserCurrentPage(1);
        // Update refs and return - will fetch after page resets
        prevFilterRefs.current = {
          debouncedSearchQuery,
          selectedOrder,
          order_by,
          selectedTabId: selectedTab?.id || "",
          filter_by,
          adminCurrentPage,
          adminPerPage,
          userCurrentPage: 1,
          userPerPage
        };
        return;
      }
    }
    
    // If we're resetting pagination due to filter change, skip this fetch
    // The next run (after pagination is reset) will do the actual fetch
    if (isResettingPaginationRef.current) {
      console.log("⏸️ Skipping fetch - pagination reset in progress");
      isResettingPaginationRef.current = false;
      // Update refs but don't fetch yet
      prevFilterRefs.current = {
        debouncedSearchQuery,
        selectedOrder,
        order_by,
        selectedTabId: selectedTab?.id || "",
        filter_by,
        adminCurrentPage,
        adminPerPage,
        userCurrentPage,
        userPerPage
      };
      return;
    }
    
    // Reset to first page when filters/search/sort/tab change (but not when only pagination changes)
    if (isFilterChange && selectedTab.id === "super_admin" && adminCurrentPage !== 1) {
      console.log("🔄 Filter changed, resetting admin pagination to page 1");
      isResettingPaginationRef.current = true;
      setAdminCurrentPage(1);
      // Update refs with current filter values
      prevFilterRefs.current = {
        debouncedSearchQuery,
        selectedOrder,
        order_by,
        selectedTabId: selectedTab?.id || "",
        filter_by,
        adminCurrentPage: 1, // Will be updated after reset
        adminPerPage,
        userCurrentPage,
        userPerPage
      };
      return; // Exit early, will fetch after pagination resets
    }
    
    // Reset to first page when filters/search/sort/tab change for users tab
    if (isFilterChange && selectedTab.id === "users") {
      if (userCurrentPage !== 1) {
        console.log("🔄 Filter changed, resetting user pagination to page 1");
        isResettingPaginationRef.current = true;
        setUserCurrentPage(1);
        // Update refs with current filter values
        prevFilterRefs.current = {
          debouncedSearchQuery,
          selectedOrder,
          order_by,
          selectedTabId: selectedTab?.id || "",
          filter_by,
          adminCurrentPage,
          adminPerPage,
          userCurrentPage: 1, // Will be updated after reset
          userPerPage
        };
        return; // Exit early, will fetch after pagination resets
      } else {
        // Already on page 1, but filter changed - ensure we fetch with new filters
        // This is especially important when search is cleared
        if (searchWasCleared) {
          console.log("🧹 Search cleared (already on page 1) - will fetch full list");
        } else {
          console.log("🔄 Filter changed (already on page 1), will fetch with new filters");
        }
        // Continue to fetch below - don't return early
      }
    }
    
    // Update refs with current values BEFORE API call to prevent race conditions
    // This ensures that if useEffect runs again, it has the correct previous values
    prevFilterRefs.current = {
      debouncedSearchQuery,
      selectedOrder,
      order_by,
      selectedTabId: selectedTab?.id || "",
      filter_by,
      adminCurrentPage,
      adminPerPage,
      userCurrentPage,
      userPerPage
    };
    
    // Update previous debounced search ref for next comparison
    // This helps detect when search is cleared via backspace
    prevDebouncedSearchRef.current = debouncedSearchQuery;
    
    // Show loader BEFORE making API call to ensure it's visible immediately
    dispatch(showLoader());
    setIsLoadingData(true);
    
    // Fetch data based on current tab
    // ALWAYS pass debouncedSearchQuery explicitly to ensure search is included even when pagination changes
    if (selectedTab.id === "super_admin") {
      // For super admin tab, use getAdmins which handles pagination
      // Pass search query explicitly to ensure it's included when pagination changes
      const isPaginationOnlyChange = 
        prev.adminCurrentPage !== adminCurrentPage || 
        prev.adminPerPage !== adminPerPage;
      
      if (isPaginationOnlyChange) {
        console.log("📄 Pagination changed - ensuring search query is included:", {
          searchQuery: debouncedSearchQuery || "(empty)",
          page: adminCurrentPage,
          perPage: adminPerPage
        });
      }
      
      getAdmins(debouncedSearchQuery);
    } else {
      
      // For users tab, use getRegularUsers
      // CRITICAL: If immediate searchQuery is empty, use it instead of debouncedSearchQuery
      // This ensures we call API with empty search immediately when user clears it
      const searchQueryToPass = (searchQuery === "" && debouncedSearchQuery !== "") 
        ? "" // User cleared search, use empty string immediately
        : (debouncedSearchQuery || ""); // Otherwise use debounced value
      
      // Reduced logging to prevent disk space issues
      if (searchWasCleared) {
        console.log("📞 Calling getUsers: search cleared, fetching full list");
      } else if (searchQueryToPass !== "") {
        console.log("📞 Calling getUsers with search:", searchQueryToPass);
      }
      
      getUsers(searchQueryToPass);
    }
  }, [
    debouncedSearchQuery, 
    selectedOrder, 
    order_by, 
    apiSession, 
    selectedTab, 
    filter_by,
    adminCurrentPage,  // Include pagination for super_admin tab
    adminPerPage,      // Include pagination for super_admin tab
    userCurrentPage,   // Include pagination for users tab
    userPerPage,       // Include pagination for users tab
    authLoading        // Include to prevent fetching during auth
  ]);

  // Poll sync status every 1 minute when syncing is active
  useEffect(() => {
    let intervalId = null;

    if (isSyncing && apiSession) {
      console.log('🔄 Starting sync status polling', syncJobId ? `for job ID: ${syncJobId}` : 'without job ID');
      
      // Poll immediately on mount
      const checkSyncStatus = async () => {
        try {
          console.log('📊 Checking sync status', syncJobId ? `for job: ${syncJobId}` : 'for current sync');
          const statusResponse = await getWorkdaySyncStatusApi(apiSession, syncJobId);
          console.log('📊 Sync status response:', statusResponse);
          
          // Check if status is completed (handle different possible response formats)
          const status = statusResponse?.status || statusResponse?.sync_status || statusResponse?.state;
          const isCompleted = status === 'completed' || status === 'Completed' || status === 'COMPLETED' || 
                             statusResponse?.completed === true || statusResponse?.is_completed === true;
          
          if (isCompleted) {
            console.log('✅ Sync completed! Stopping polling.');
            setIsSyncing(false);
            setSyncJobId(null);
            dispatch(hideLoader());
            
            // Show notification that syncing is COMPLETED
            setNotificationMsg('Syncing is COMPLETED');
            setNotificationShow(true);
            
            // Refresh user data after sync completion
            await getUsers();
          } else {
            // Status is not completed, keep syncing state active
            console.log('🔄 Sync still in progress. Status:', status);
            
            // Update sync job ID if we get one from the response
            const jobId = statusResponse?.job_id || statusResponse?.id || statusResponse?.sync_id || 
                         statusResponse?.jobId || statusResponse?.sync_job_id;
            if (jobId && jobId !== syncJobId) {
              console.log('📋 Updated sync job ID:', jobId);
              setSyncJobId(jobId);
            }
          }
        } catch (error) {
          console.error('❌ Error checking sync status:', error);
          // Don't stop polling on error, continue checking
        }
      };

      // Check immediately
      checkSyncStatus();

      // Then check every 1 minute (60000 ms)
      intervalId = setInterval(checkSyncStatus, 60000);
    }

    // Cleanup interval on unmount or when dependencies change
    return () => {
      if (intervalId) {
        console.log('🛑 Stopping sync status polling');
        clearInterval(intervalId);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSyncing, syncJobId, apiSession, dispatch]);

  const getAdmins = async (searchQueryParam = null) => {
    // Check if we have a valid session for API calls
    if (!apiSession) {
      console.log('❌ No API session available for fetching admins');
      setAdmins([]);
      setAdminPagination(null);
      dispatch(hideLoader()); // Hide loader if no session
      return;
    }
    
    dispatch(showLoader());
    try {
      // ALWAYS use the provided search query parameter to avoid stale closure values
      // This ensures search is included even when only pagination changes
      const searchToUse = searchQueryParam !== null && searchQueryParam !== undefined ? searchQueryParam : "";
      const currentSearchQuery = searchToUse && searchToUse.trim() !== "" ? searchToUse.trim() : "";

      const payload = {};
    if (currentSearchQuery !== "") {
      // Preserve trailing spaces in search query (e.g., "taral " should search for "taral ")
      payload.search = currentSearchQuery;
      console.log('🔍 Searching admins with query (preserving spaces):', JSON.stringify(payload.search));
    } else {
      console.log('📋 Fetching admins without search query (pagination only)');
    }
  
    if (order_by && order_by.trim() !== "") {
      payload.order_by = order_by;
    }
    
    if (selectedOrder && selectedOrder.trim() !== "") {
      payload.order_direction = selectedOrder;
      payload.order_by = 'name';
    }
    
    // Add pagination parameters
    payload.page = adminCurrentPage;
    payload.per_page = adminPerPage;
    
    // Log the complete payload to verify search is included with pagination
    console.log("📤 getAdmins API payload:", {
      search: currentSearchQuery || "(none)",
      page: adminCurrentPage,
      per_page: adminPerPage,
      order_by: payload.order_by || "(none)",
      order_direction: payload.order_direction || "(none)",
      fullPayload: payload
    });
    
    const res = await getAllAdminsApi(apiSession, payload);
      // Reduced logging to prevent disk space issues
      if (res && res.users && res.users.length > 0) {
        const adminsWithTempIds = addTempIdsToUsers(res.users);
        setAdmins(adminsWithTempIds);
        setAdminPagination(res.pagination);
        console.log(`✅ Fetched ${adminsWithTempIds.length} admins`);
      } else {
        // If search query exists but API returns no results, show empty array
        // This ensures we show "no data match" instead of all data
        if (currentSearchQuery !== "") {
          console.log('📭 No admins found from API for search query:', currentSearchQuery);
          setAdmins([]);
          setAdminPagination(null);
        } else {
          console.log('📭 No admins found from API (no search query)');
          setAdmins([]);
          setAdminPagination(null);
        }
      }
      setIsLoadingData(false);
    } catch (error) {
      console.error("❌ Failed to fetch admins:", error);
      
      // Handle 401 Unauthorized errors specifically
      if (error.response?.status === 401) {
        console.log('🔄 401 error detected, attempting session refresh...');
        
        try {
          // Try to refresh the session
          if (isNextAuth && nextAuthSession) {
            const { update } = await import('next-auth/react');
            await update(); // This will trigger the JWT callback and refresh the token
            console.log('✅ Session refresh attempted, retrying API call...');
            
            // Retry the API call after refresh
            const refreshedSession = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
            if (refreshedSession) {
              const retryRes = await getAllAdminsApi(refreshedSession, payload);
              if (retryRes && retryRes.users && retryRes.users.length > 0) {
                const adminsWithTempIds = addTempIdsToUsers(retryRes.users);
                setAdmins(adminsWithTempIds);
                setAdminPagination(retryRes.pagination);
                console.log('✅ Successfully fetched admins after session refresh:', adminsWithTempIds);
                return; // Success, exit early
              }
            }
          }
          
          // If refresh failed or we're using Workday auth
          setNotificationMsg('Session expired. Please refresh the page or log in again.');
          setNotificationShow(true);
        } catch (refreshError) {
          console.error('❌ Session refresh failed:', refreshError);
          setNotificationMsg('Authentication failed. Please refresh the page or log in again.');
          setNotificationShow(true);
        }
      } else {
        // Handle other types of errors
        setNotificationMsg('Failed to fetch admin data. Please try again.');
        setNotificationShow(true);
      }
      
      setAdmins([]);
      setAdminPagination(null);
    } finally {
      dispatch(hideLoader());
      setIsLoadingData(false);
    }
  };

  const getRegularUsers = async (searchQueryParam = null) => {
    // Check if we have a valid session for API calls
    if (!apiSession) {
      console.log('❌ No API session available for fetching users');
      setUser([]);
      dispatch(setUsers([]));
      dispatch(hideLoader()); // Hide loader if no session
      return;
    }
    
    // Prevent duplicate/overlapping fetches
    if (isFetchingRef.current) {
      console.log('⏸️ Fetch already in progress, skipping duplicate fetch');
      // Don't hide loader here - it's already showing from the previous fetch
      return;
    }
    
    // Use provided search query parameter or fall back to current debouncedSearchQuery
    // This ensures we always use the correct search value and avoid closure/stale value issues
    const searchToUse = searchQueryParam !== null ? searchQueryParam : debouncedSearchQuery;
    const currentSearchQuery = searchToUse && searchToUse.trim() !== "" ? searchToUse.trim() : "";
    
    // Reduced logging to prevent disk space issues
    if (currentSearchQuery !== "") {
      console.log('🔍 getRegularUsers called with search:', currentSearchQuery);
    }
    
    // Since we're passing searchQueryParam directly, we don't need complex guard logic
    // The parameter ensures we always have the correct search value
    // Only check if we previously had search and now it's cleared
    if (lastFetchSearchQueryRef.current !== "" && currentSearchQuery === "") {
      console.log('✅ Search cleared - proceeding to fetch all users');
    }
    
    isFetchingRef.current = true;
    lastFetchSearchQueryRef.current = currentSearchQuery;
    
    dispatch(showLoader());
    
    // DON'T clear users state immediately - keep previous data visible while loading
    // This prevents showing "no match" message before API response arrives
    // Data will be replaced when API response comes back
  
    
    try {

      const payload = {};
    if (currentSearchQuery !== "") {
      // Preserve trailing spaces in search query (e.g., "taral " should search for "taral ")
      // Use currentSearchQuery (from parameter) to ensure we use the correct value
      payload.search = currentSearchQuery;
      console.log('🔍 Searching users with query (preserving spaces):', JSON.stringify(payload.search));
    } else {
      console.log('📋 Fetching all users (no search query)');
    }
    console.log("filter_by ", filter_by);
    if (filter_by  && filter_by !== "all") {
      payload.role = filter_by;
    }
    
    // Add pagination parameters
    payload.page = userCurrentPage;
    payload.per_page = userPerPage;
    
    console.log('📤 API payload:', payload);
    dispatch(showLoader());
    const res = await getAllUsersApi(apiSession, payload);
    // Reduced logging to prevent disk space issues
    const userCount = res?.users?.length || 0;
    if (currentSearchQuery !== "") {
      console.log(`📥 API Response: ${userCount} users found for search`);
    } else {
      console.log(`📥 API Response: ${userCount} users found`);
    }
      
      // Extract pagination data from response
      if (res && res.pagination) {
        setUserPagination(res.pagination);
        console.log('📊 User pagination info:', res.pagination);
      } else {
        // If no pagination data, create a default one based on current data
        const userCount = res?.users?.length || 0;
        setUserPagination({
          current_page: userCurrentPage,
          total_pages: Math.ceil(userCount / userPerPage) || 1,
          total_users: userCount,
          per_page: userPerPage
        });
      }
      
      if (res && res.users) {
        // Always use the API response data directly, regardless of length
        // This ensures we show exactly what the API returned (paginated users)
        const usersWithTempIds = addTempIdsToUsers(res.users);
        const searchQueryUsed = currentSearchQuery || 'none';
        // Reduced logging to prevent disk space issues
        if (currentSearchQuery !== "") {
          console.log(`✅ API returned ${usersWithTempIds.length} users for search: "${searchQueryUsed}"`);
        } else {
          console.log(`✅ API returned ${usersWithTempIds.length} users`);
        }
        
        // CRITICAL: Set state with API response - this should be the ONLY source of truth
        // Replace previous data with API response (this will show new search results or paginated users)
        setUser(usersWithTempIds);
        dispatch(setUsers(usersWithTempIds));
        setIsLoadingData(false);
        dispatch(hideLoader());
      } else {
        // If search query exists but API returns no results, show empty array
        // This ensures we show "no data match" instead of all data
        if (currentSearchQuery !== "") {
          console.log('📭 No users found from API for debounced search query:', currentSearchQuery);
          setUser([]);
          dispatch(setUsers([]));
          setUserPagination(null);
        } else {
          console.log('📭 No users found from API (no search query)');
          setUser([]);
          dispatch(setUsers([]));
          setUserPagination(null);
        }
        setIsLoadingData(false);
      }
    } catch (error) {
      // Extract error message safely
      const errorMessage = error?.message || error?.response?.data?.message || 'Unknown error';
      const errorStatus = error?.response?.status;
      
      // Check for disk space errors (server-side issue)
      const isDiskSpaceError = errorMessage.includes('No space left on device') || 
                               errorMessage.includes('ENOSPC') ||
                               errorMessage.includes('errno=28');
      
      if (isDiskSpaceError) {
        console.error('❌ Server disk space error detected');
        setNotificationMsg('Server storage is full. Please contact the administrator.');
        setNotificationShow(true);
        setUser([]);
        dispatch(setUsers([]));
        dispatch(hideLoader());
        return;
      }
      
      // Handle 401 Unauthorized errors specifically
      if (errorStatus === 401) {
        console.log('🔄 401 error detected, attempting session refresh...');
        
        try {
          // Try to refresh the session
          if (isNextAuth && nextAuthSession) {
            const { update } = await import('next-auth/react');
            await update(); // This will trigger the JWT callback and refresh the token
            console.log('✅ Session refresh attempted, retrying API call...');
            
            // Retry the API call after refresh
            const refreshedSession = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
            if (refreshedSession) {
              const retryRes = await getAllUsersApi(refreshedSession, payload);
              if (retryRes && retryRes.users && retryRes.users.length > 0) {
                const usersWithTempIds = addTempIdsToUsers(retryRes.users);
                setUser(usersWithTempIds);
                dispatch(setUsers(usersWithTempIds));
                console.log('✅ Successfully fetched users after session refresh');
                return; // Success, exit early
              }
            }
          }
          
          // If refresh failed or we're using Workday auth
          setNotificationMsg('Session expired. Please refresh the page or log in again.');
          setNotificationShow(true);
        } catch (refreshError) {
          console.error('❌ Session refresh failed');
          setNotificationMsg('Authentication failed. Please refresh the page or log in again.');
          setNotificationShow(true);
        }
      } else {
        // Handle other types of errors
        const userFriendlyMessage = errorStatus >= 500 
          ? 'Server error. Please try again later.'
          : errorStatus === 429
          ? 'Too many requests. Please wait a moment and try again.'
          : 'Failed to fetch user data. Please try again.';
        
        setNotificationMsg(userFriendlyMessage);
        setNotificationShow(true);
      }
      
      setUser([]);
      dispatch(setUsers([]));
    } finally {
      dispatch(hideLoader());
      setIsLoadingData(false);
      // Reset fetching flag so future fetches can proceed
      isFetchingRef.current = false;
    }
  };

  // Function to show assign role confirmation modal
  const showAssignRoleConfirmation = (roleName, roleDisplayName) => {
    if (selectedUsers.length === 0) {
      console.log('Please select users first');
      return;
    }

    openModal(
      <div className="p-6 max-w-md mx-auto">
        {/* Icon */}
        <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-blue-100">
          <i className="fas fa-user-plus text-2xl text-blue-600"></i>
        </div>

        {/* Title */}
        <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
          Assign Role
        </h3>

        {/* Message */}
        <p className="text-sm text-gray-600 text-center mb-6">
          Are you sure you want to assign selected user(s) as {roleDisplayName}?
        </p>

        {/* Selected Users List */}
        {/* <div className="mb-4 max-h-32 overflow-y-auto">
          <p className="text-xs font-medium text-gray-700 mb-2">Selected Users:</p>
          <ul className="text-xs text-gray-600 space-y-1">
            {selectedUsers.slice(0, 5).map((user, index) => (
              <li key={index} className="truncate">• {user.name} ({user.email})</li>
            ))}
            {selectedUsers.length > 5 && (
              <li className="text-gray-500">... and {selectedUsers.length - 5} more</li>
            )}
          </ul>
        </div> */}

        {/* Buttons */}
        <div className="flex space-x-3 text-center justify-center w-full">
            <Button
            onClicked={()=>{
              
              closeModal();
            }}
            classList="button_gen_dark"
            id="cancelBtn"
            text="Cancel"
            tooltip="Cancel assigning role to users"
          >
          </Button>
          <Button
            onClicked={()=>{
              assignRoleToUsers(roleName);
              closeModal();
            }}
            classList="button_gen bg-blue-600 hover:bg-blue-700"
            id="assignRoleBtn"
            text="Assign Role"
            tooltip="Assign role to selected users"
          />
        </div>
      </div>
    );
  };

  // Function to show error popup
  const showErrorPopup = (title, message) => {
    openModal(
      <div className="p-6 max-w-md mx-auto">
        {/* Icon */}
        <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-red-100">
          <i className="fas fa-exclamation-triangle text-2xl text-red-600"></i>
        </div>

        {/* Title */}
        <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
          {title}
        </h3>

        {/* Message */}
        <p className="text-sm text-gray-600 text-center mb-6">
          {message}
        </p>

        {/* Button */}
        <div className="flex justify-center">
          <Button
            onClicked={() => {
              closeModal();
            }}
            classList="button_gen bg-red-600 hover:bg-red-700"
            id="errorOkBtn"
            text="OK"
            tooltip="Close error message"
          />
        </div>
      </div>
    );
  };

  // Function to show manager toggle confirmation modal
  const showManagerToggleConfirmation = (userRow, newValue) => {
    openModal(
      <div className="p-6 max-w-md mx-auto">
        {/* Icon */}
        <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-amber-100">
          <i className="fas fa-user-shield text-2xl text-amber-600"></i>
        </div>

        {/* Title */}
        <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
          {newValue ? 'Assign Manager' : 'Remove Manager'}
        </h3>

        {/* Message */}
        <p className="text-sm text-gray-600 text-center mb-6">
          Are you sure you want to {newValue ? 'assign' : 'remove'} manager role for <strong>{userRow.name}</strong>?
        </p>

        {/* Buttons */}
        <div className="flex space-x-3 text-center justify-center w-full">
          <Button
            onClicked={() => {
              closeModal();
            }}
            classList="button_gen_dark cursor-pointer"
            id="cancelBtn"
            text="Cancel"
            tooltip="Cancel manager status change"
          />
          <Button
            onClicked={async () => {
              closeModal();
              await performManagerToggle(userRow, newValue);
            }}
            classList={newValue ? "button_gen bg-blue-600 hover:bg-blue-700 cursor-pointer" : "button_gen bg-red-600 hover:bg-red-700 cursor-pointer"}
            id="confirmBtn"
            text={newValue ? "Assign Manager" : "Remove Manager"}
            tooltip={newValue ? "Assign manager role" : "Remove manager role"}
          />
        </div>
      </div>
    );
  };

  // Function to perform the actual manager toggle after confirmation
  const performManagerToggle = async (userRow, value) => {
    dispatch(showLoader());
    try {
      console.log(`🔄 Toggle Manager for user ${userRow.name} (ID: ${userRow.id}) to: ${value}`);
      
      // Create payload for API call
      const payload = {
        role: "manager"
      };
      
      // Add user_id only if available (Workday users have null ID)
      // Use original userRow.id, not tempId for API calls
      if (userRow.id && userRow.id !== null && userRow.id !== undefined) {
        payload.user_id = userRow.id;
      } else {
        payload.email = userRow.email;
      }
      
      console.log('📤 API Payload:', payload);
      
      let result;
      if (value) {
        // Assign manager role
        result = await assignRoleApi(apiSession, payload);
        console.log(`✅ Manager role assignment response for ${userRow.name}:`, result);
        
        // Check if the API response indicates failure
        if (result && result.success === false) {
          // Show error popup with the API error message
          showErrorPopup(
            "Cannot assign Manager role",
            result.message
          );
          
          // Revert local state since the operation failed
          const revertedUsers = users.map(user => {
            if (user.id === userRow.id) {
              return { ...user, isManager: false }; // Revert to previous state
            }
            return user;
          });
          setUser(revertedUsers);
           dispatch(setUsers(revertedUsers));
          return;
        }
      } else {
        // Remove manager role
        result = await removeManagerRoleApi(apiSession, payload);
        console.log(`✅ Manager role removed successfully for ${userRow.name}:`, result);
      }
      
      // Refresh the user list to get updated data
      await getUsers();
      
    } catch (error) {
      console.error(`❌ Failed to update manager status for user ${userRow.name} (ID: ${userRow.id}):`, error);
      
      // Revert local state on API failure
      const revertedUsers = users.map(user => {
        if (user.id === userRow.id) {
          return { ...user, isManager: !value }; // Revert to previous state
        }
        return user;
      });
      setUser(revertedUsers);
      dispatch(setUsers(revertedUsers));
      
      // Show error popup for network/API errors
      showErrorPopup(
        "Manager Assignment Failed",
        `Failed to update manager status for ${userRow.name}. Please try again.`
      );
    } finally {
      dispatch(hideLoader());
    }
  };

  // Function to assign role to selected users
  const assignRoleToUsers = async (roleName) => {
    if (selectedUsers.length === 0) {
      console.log('Please select users first');
      return;
    }

    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      console.log('No valid session available. Please log in again.');
      return;
    }

    dispatch(showLoader());
    let successCount = 0;
    let failureCount = 0;
    const failedUsers = [];

    try {
      console.log(`🔄 Assigning ${roleName} role to ${selectedUsers.length} user(s)`);

      // Assign role to each selected user one by one
      for (const user of selectedUsers) {
        try {
          // Create payload based on whether user has ID or not
          const payload = {
           
            role: roleName
          };

          // Add user_id only if available (Workday users have null ID)
          // Use original user.id, not tempId for API calls
          // if (user.id && user.id !== null && user.id !== undefined) {
            payload.user_id = user.id;
          // } else {
            payload.email = user.email;
          // }

          console.log(`🔄 Assigning ${roleName} role to user ${user.name} (Email: ${user.email})`);
          console.log('📤 API Payload:', payload);

          const result = await assignRoleApi(apiSession, payload);
          console.log(`✅ Role assignment response for ${user.name}:`, result);
          
          // Check if the API response indicates failure
          if (result && result.success === false) {
            console.log(`❌ Role assignment failed for ${user.name}:`, result.message);
            failureCount++;
            failedUsers.push({
              name: user.name,
              email: user.email,
              id: user.id,
              error: result.message || "Role assignment failed"
            });
          } else {
            successCount++;
          }

        } catch (userError) {
          console.error(`❌ Failed to assign role to user ${user.name} (Email: ${user.email}):`, userError);
          failureCount++;
          failedUsers.push({
            name: user.name,
            email: user.email,
            id: user.id,
            error: userError.response?.data || userError.message
          });
        }
      }

      const getFailureMessage = () => {
        if (failedUsers.length === 0) return "";
        const rawError = failedUsers[0]?.error;
        if (!rawError) return "";
        if (typeof rawError === "string") return rawError;
        if (typeof rawError === "object") {
          if (typeof rawError.message === "string") return rawError.message;
          if (typeof rawError.error === "string") return rawError.error;
        }
        return "";
      };

      // Show appropriate feedback based on results
      if (successCount > 0 && failureCount === 0) {
        // All successful
        console.log(`✅ Successfully assigned ${roleName} role to ${successCount} user${successCount !== 1 ? 's' : ''}!`);
        await getUsers(); // Refresh the user list
        setSelectedUsers([]);
        setNotificationShow(true);
        // Successfully assigned content_author role to the selected user(s)!
        setNotificationMsg(`Successfully assigned ${roleName == "content_author" ? "Content Author" : roleName} role to the selected user(s)!`);
        // router.replace(`/dashboard/user-management?msg=Successfully assigned ${roleName} role to the selected user(s)!`);
      } else if (successCount > 0 && failureCount > 0) {
        // Partial success
        console.log(`⚠️ Partial success: ${successCount} user${successCount !== 1 ? 's' : ''} assigned successfully, but ${failureCount} user${failureCount !== 1 ? 's' : ''} failed.`);
        console.log(`Failed users: ${failedUsers.map(u => u.name).join(', ')}`);
        await getUsers(); // Refresh the user list
        setSelectedUsers([]);
        
        // Show error popup for partial failure
        const failedUserNames = failedUsers.map(u => u.name).join(', ');
        const apiFailureMessage = getFailureMessage();
        showErrorPopup(
          "Partial Role Assignment Failure",
          apiFailureMessage
            ? `${apiFailureMessage}${failedUserNames ? ` (${failedUserNames})` : ""}`
            : `Successfully assigned ${roleName} role to ${successCount} user${successCount !== 1 ? 's' : ''}, but failed for: ${failedUserNames}`
        );
        
      } else {
        // All failed
        console.log(`❌ Failed to assign role to any users.`);
        console.log(`Failed users: ${failedUsers.map(u => u.name).join(', ')}`);
        console.log('Failed users details:', failedUsers);
        
        // Show error popup for complete failure
        const failedUserNames = failedUsers.map(u => u.name).join(', ');
        const apiFailureMessage = getFailureMessage();
        showErrorPopup(
          "Role Assignment Failed",
          apiFailureMessage || `Failed to assign ${roleName} role to all selected users: ${failedUserNames}`
        );
      }
      
    } catch (error) {
      console.error('❌ Unexpected error during role assignment:', error);
      console.error(`❌ Unexpected error occurred while assigning ${roleName} role.`);
    } finally {
      dispatch(hideLoader());
    }
  };

  // Function to delete selected users
  const deleteSelectedUsers = async () => {
    if (selectedUsers.length === 0) {
      console.log('Please select users first');
      return;
    }

    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      console.log('No valid session available. Please log in again.');
      return;
    }

    // Show confirmation modal
    openModal(
      <div className="p-6 max-w-md mx-auto">
        {/* Icon */}
        <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-red-100">
          <i className="fas fa-exclamation-triangle text-2xl text-red-600"></i>
        </div>

        {/* Title */}
        <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
          Remove Role from Users
        </h3>

        {/* Message */}
        <p className="text-sm text-gray-600 text-center mb-6">
          Are you sure you want to remove role from selected user(s)?
        </p>

        {/* Buttons */}
        <div className="flex space-x-3">
          <button
            onClick={closeModal}
            className=" cursor-pointer flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={async () => {
              closeModal();
              await performUserDeactivation();
            }}
            className=" cursor-pointer flex-1 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-colors"
          >
            Remove Role
          </button>
        </div>
      </div>
    );
  };

  // Function to perform the actual deactivation after confirmation
  const performUserDeactivation = async () => {
    dispatch(showLoader());
    let successCount = 0;
    let failureCount = 0;
    const failedUsers = [];

    try {
      // Deactivate each selected user one by one to track individual failures
     
      const payload = {
        ids: selectedUsers.map(user => user.id).filter(id => id !== null && id !== undefined),
        remove_role: true
      };

      const result = await deleteAdminUserApi(apiSession,"", payload);
      console.log(`✅ Users removed role successfully:`, result);
      await getUsers();
      setNotificationMsg(`Successfully removed role from the selected user(s)!`);
      setNotificationShow(true);
    
      setSelectedUsers([]);
      
      
    }   catch (error) {
      console.error('❌ Unexpected error during removing role from users:', error);
      console.error('❌ Unexpected error occurred while removing role from users.');
    } finally {
      dispatch(hideLoader());
    }
  };

  // Function to deactivate selected admins
  const deleteSelectedAdmins = async () => {
   

    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      console.log('No valid session available. Please log in again.');
      return;
    }

    // Show confirmation modal
    openModal(
      <div className="p-6 max-w-md mx-auto">
        {/* Icon */}
        <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-red-100">
          <i className="fas fa-exclamation-triangle text-2xl text-red-600"></i>
        </div>

        {/* Title */}
        <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
          Delete Super Admins
        </h3>

        {/* Message */}
        <p className="text-sm text-gray-600 text-center mb-6">
          Are you sure you want to delete selected {selectedTab?.id === "users" ? "user" : "super admin"}{selectedUsers.length !== 1 ? 's' : ''}?
        </p>

        {/* Buttons */}
        <div className="flex space-x-3">
          <button
            onClick={closeModal}
            className="cursor-pointer flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={async () => {
              closeModal();
              await performAdminDeletion();
            }}
            className="cursor-pointer flex-1 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-colors"
          >
            Delete
          </button>
        </div>
      </div>
    );
  };

  // Function to perform the actual deletion after confirmation
  const performAdminDeletion = async () => {
    dispatch(showLoader());
    let successCount = 0;
    let failureCount = 0;
    const failedAdmins = [];

    try {
      // Deactivate each selected admin one by one to track individual failures
      for (const admin of selectedUsers) {
        try {
          console.log(`🔄 Deleting admin ${admin.name} (ID: ${admin.id})`);
          // Use original admin.id for API calls, not tempId
          const result = await deleteAdminUserApi(apiSession, admin.id);
          console.log(`✅ Admin ${admin.name} deleted successfully:`, result);
          successCount++;
          
        } catch (adminError) {
          console.error(`❌ Failed to delete admin ${admin.name} (ID: ${admin.id}):`, adminError);
          failureCount++;
          failedAdmins.push({
            name: admin.name,
            id: admin.id,
            error: adminError.response?.data || adminError.message
          });
        }
      }

      // Show appropriate feedback based on results
      if (successCount > 0 && failureCount === 0) {
        // All successful
        console.log(`✅ Successfully deleted ${successCount} admin${successCount !== 1 ? 's' : ''}!`);
        await getUsers();
        setSelectedUsers([]);
        setNotificationMsg(`Admin(s) deleted successfully!`);
        setNotificationShow(true);
        
      } else if (successCount > 0 && failureCount > 0) {
        // Partial success
        console.log(`⚠️ Partial success: ${successCount} admin${successCount !== 1 ? 's' : ''} deleted successfully, but ${failureCount} admin${failureCount !== 1 ? 's' : ''} failed.`);
        console.log(`Failed admins: ${failedAdmins.map(a => a.name).join(', ')}`);
        await getUsers();
        setSelectedUsers([]);
        setNotificationMsg(`${successCount} admin${successCount !== 1 ? 's' : ''} deleted successfully, ${failureCount} failed`);
        setNotificationShow(true);
        
      } else {
        // All failed
        console.log(`❌ Failed to delete any admins.`);
        console.log(`Failed admins: ${failedAdmins.map(a => a.name).join(', ')}`);
        console.log('Failed admins details:', failedAdmins);
      }
      
    } catch (error) {
      console.error('❌ Unexpected error during admin deletion:', error);
      console.error('❌ Unexpected error occurred while deleting admins.');
    } finally {
      dispatch(hideLoader());
    }
  };

  // Function to sync users (refresh data)
  const syncUsers = async () => {
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      return;
    }

    setIsSyncing(true);
    dispatch(showLoader());
    try {
      console.log('🔄 Syncing users from Workday...');
      
      // First, fetch workers from Workday
      const workdayWorkers = await getWorkdayWorkersApi(apiSession);
      console.log('✅ Workday workers fetched:', workdayWorkers);
      
      // Extract sync job ID from response if available
      // The API might return a job_id, id, or sync_id field
      const jobId = workdayWorkers?.job_id || workdayWorkers?.id || workdayWorkers?.sync_id || workdayWorkers?.jobId;
      if (jobId) {
        console.log('📋 Sync job ID received:', jobId);
        setSyncJobId(jobId);
        // Keep isSyncing true and let polling handle completion
      } else {
        // If no job ID is returned, check the sync status to see if it's completed
        console.log('⚠️ No sync job ID returned, checking sync status...');
        try {
          const statusResponse = await getWorkdaySyncStatusApi(apiSession);
          const status = statusResponse?.status || statusResponse?.sync_status || statusResponse?.state;
          const isCompleted = status === 'completed' || status === 'Completed' || status === 'COMPLETED' || 
                             statusResponse?.completed === true || statusResponse?.is_completed === true;
          
          if (isCompleted) {
            // Sync is already completed
            console.log('✅ Sync is already completed');
            setIsSyncing(false);
            setSyncJobId(null);
            dispatch(hideLoader());
            setNotificationMsg('Syncing is COMPLETED');
            setNotificationShow(true);
            await getUsers();
          } else {
            // Sync is not completed, keep syncing state and start polling
            console.log('🔄 Sync is not completed, status:', status);
            setSyncJobId(null); // Will poll without ID
            // Keep isSyncing true and let polling handle completion
          }
        } catch (error) {
          console.error('❌ Error checking sync status:', error);
          // On error, assume sync might be in progress, keep syncing state
          setSyncJobId(null);
        }
      }
      
    } catch (error) {
      console.error('❌ Failed to sync users from Workday:', error);
      console.error('❌ Sync operation failed. Please try again.');
      setIsSyncing(false);
      setSyncJobId(null);
      dispatch(hideLoader());
    }
  };

  
  // Check sync status on page load to see if sync is already in progress
  useEffect(() => {
    const checkInitialSyncStatus = async () => {
      if (!apiSession || authLoading) {
        return;
      }

      try {
        console.log('🔍 Checking initial sync status on page load...');
        // Call status API without ID to get current/latest sync status
        const statusResponse = await getWorkdaySyncStatusApi(apiSession);
        console.log('📊 Initial sync status response:', statusResponse);
        
        // Check if status is NOT completed
        const status = statusResponse?.status || statusResponse?.sync_status || statusResponse?.state;
        const isCompleted = status === 'completed' || status === 'Completed' || status === 'COMPLETED' || 
                           statusResponse?.completed === true || statusResponse?.is_completed === true;
        
        // If status is NOT COMPLETED, show syncing
        if (!isCompleted && statusResponse) {
          console.log('🔄 Sync is not completed, setting syncing state. Status:', status);
          setIsSyncing(true);
          dispatch(showLoader()); // Show loader since sync is in progress
          
          // Extract sync job ID from response if available
          const jobId = statusResponse?.job_id || statusResponse?.id || statusResponse?.sync_id || 
                       statusResponse?.jobId || statusResponse?.sync_job_id;
          if (jobId) {
            console.log('📋 Found sync job ID:', jobId);
            setSyncJobId(jobId);
          } else {
            // If no job ID but status is not completed, continue polling without ID
            console.log('⚠️ Sync in progress but no job ID found, will poll without ID');
            setSyncJobId(null); // Will poll without ID
          }
        } else {
          console.log('✅ Sync is completed or no sync status found');
        }
      } catch (error) {
        // If API call fails (e.g., no active sync), just log and continue
        // This is expected if there's no sync in progress
        console.log('ℹ️ No active sync status found (this is normal if no sync is running):', error.message);
      }
    };

    checkInitialSyncStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiSession, authLoading]);

  // Set back navigation (separate from data fetching)
  useEffect(() => {
    dispatch(setBackNavigation({ isBackEnable: false, label: "User Management" }));
  }, [dispatch]);
  
  // console.log(selectedTab);

  // Show loading while checking authentication
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading user management...</p>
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
          <p className="text-gray-600 mb-4">Please log in to access the user management page.</p>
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
    <div className="">
      {/* Notification Bar */}
      {console.log("notificationShow--  ", notificationShow, "notificationMsg:", notificationMsg)}
      {notificationShow && (
        <NotificationBar
          text={notificationMsg}
          onclicked={() => {
            console.log("add - close clicked");
            setNotificationShow(false);
            removeMsgFromUrl();
          }}
        ></NotificationBar>
      )}
      
      {/* Top Navigation Bar */}
     

      {/* Main Header */}
      <div className="conty_header_ar mb-6">
        <div className="conty_header_left">
          <h2 className="conty_header_text">{selectedTab?.label}</h2>
          {/* {selectedTab?.id === "users" && selectedUsers.length > 0 && (
            <span className="ml-4 px-2 py-1 bg-blue-100 text-blue-800 text-sm rounded">
              {selectedUsers.length} user{selectedUsers.length !== 1 ? 's' : ''} selected
            </span>
          )} */}
        </div>

        <div className="conty_header_right">
          <div className="conty_header_button_ar">
            <div className="flex space-x-2">
              {selectedTab?.id === "super_admin" ? (
                <>
              <Button
                onClicked={() => {
                    router.push("/dashboard/user-management/create");
                }}
                classList="button_gen"
                link="/components"
                id="openModalBtn"
                icon={<i className="far fa-plus"></i>}
                text={"Create New Super Admin"}
                tooltip="Create a new super admin user"
              />
              <VerticleLine />
                <Button
                  onClicked={() => {
                    deleteSelectedAdmins();
                  }}
                  classList={`button_gen_dark ${selectedUsers?.length > 0 ? "!bg-[#d7000f]" : "pointer-events-none"}`}
                  //className={`button_gen_dark ${selectedUsers?.length > 0 ? "!bg-[#d7000f]" : "pointer-events-none"}`}
                  link="/components"
                  id="openModalBtn"
                  icon={<i className="fas fa-trash"></i>}
                  text={"Delete"}
                  tooltip="Delete selected super admins"
                />
                </>
              ) : (
                <>
                  <Button
                    onClicked={() => {
                      syncUsers();
                    }}
                    classList={`button_gen bg-white ${isSyncing ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}`}
                    style={{ color: "#3685C0" , backgroundColor: "white", borderColor: "#3685C0" , border: "1px solid #3685C0"}}
                    link="/components"
                    id="syncBtn"
                    icon={<i className={`fas ${isSyncing ? 'fa-spinner fa-spin' : 'fa-sync-alt'}`}></i>}
                    text={isSyncing ? "Syncing..." : "Sync"}
                    tooltip="Sync users from Workday system"
                    
                  />
                  {/* <Button
                    onClicked={() => {
                      testUserUpdate();
                    }}
                    classList="button_gen bg-yellow-500 hover:bg-yellow-600"
                    link="/components"
                    id="testBtn"
                    icon={<i className="fas fa-bug"></i>}
                    text={"Test API"}
                  /> */}
                  <Button
                    onClicked={() => {
                      showAssignRoleConfirmation("content_author", "Content Author");
                    }}
                    disabled={selectedUsers.length === 0}
                    classList={`button_gen ${selectedUsers.length === 0 ? "button_gen_dark cursor-not-allowed pointer-events-none" : ""}`}
                    link="/components"
                    id="assignContentAuthorBtn"
                    icon={<i className="far fa-plus"></i>}
                    text={"Assign as Content Author"}
                    tooltip="Assign selected users as content authors"
                  />
                  <Button
                    onClicked={() => {
                      showAssignRoleConfirmation("instructor", "Instructor");
                    }}
                    classList={`button_gen ${selectedUsers.length === 0 ? "button_gen_dark cursor-not-allowed pointer-events-none" : ""}`}
                    link="/components"
                    disabled={selectedUsers.length === 0}
                    id="assignInstructorBtn"
                    icon={<i className="far fa-plus"></i>}
                    text={"Assign as Instructor"}
                    tooltip="Assign selected users as instructors"
                  />
              <VerticleLine />

                  <Button
                    onClicked={() => {
                      deleteSelectedUsers();
                    }}
                  classList={`button_gen_dark ${selectedUsers?.length > 0 ? "!bg-[#d7000f]" : "pointer-events-none"}`}

                  //  classList={`button_gen !bg-[#d7000f] ${selectedUsers.length === 0 ? "opacity-50 cursor-not-allowed pointer-events-none" : ""}`}
                    link="/components"
                    id="deleteBtn"
                    icon={<i className="fas fa-trash"></i>}
                    text={"Delete"}
                    tooltip="Deactivate selected users"
                  />
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="flex border-b-1 border-b-gray-400 mb-3 space-x-3">
        {!isAddAuthor &&
          tabs?.map((tab) => {
            return (
              <div
                key={tab.id}
                onClick={() => {
                  setSearchQuery("");
                  setDebouncedSearchQuery("");
                  // clearTimeout(debounceRef);
                  setSelectedTab(tab);
                  setSelectedUsers([]); // Clear selections when switching tabs
                  // Reset pagination when switching tabs
                  setAdminCurrentPage(1);
                  setUserCurrentPage(1);
                  // Save tab state to localStorage
                  if (typeof window !== 'undefined') {
                    localStorage.setItem('user-management-selected-tab', tab.id);
                  }
                }}
                className={`p-3 cursor-pointer ${tab.id === selectedTab?.id ? " border-b-3 border-b-[#3984bd] text-[#3984bd]" : ""} `}
              >
                {tab.label}
              </div>
            );
          })}
      </div>
      <div className="mb-3 flex justify-between" style={{ overflow: 'visible' }}>
        <SearchBar
        key={"user-management-search-bar" + selectedTab?.label}
          placeholder="Search by ID, Name, Email"
          inputText={searchQuery || ""}
          onChangeValue={(value) => {
            console.log("Search value changed:", value);
            setSearchQuery(value);
            // Remove direct getUsers() call - let useEffect handle it to avoid stale state issues
          }}
          addClss="conty_header_search_input !bg-white !w-80"
        ></SearchBar>
        <div className="flex items-center gap-4" style={{ overflow: 'visible' }}>
          {selectedTab?.id !== "super_admin" && (
            <div className="flex items-center gap-2">
              <label className="text-sm font-semibold text-gray-700">Filter By</label>
              <div className="w-[200px]">
                <CustomSelectDropdown
                  options={[
                    { value: "all", code: "all", name: "All", label: "All" },
                    { value: "content_author", code: "content_author", name: "Content Author", label: "Content Author" },
                    { value: "instructor", code: "instructor", name: "Instructor", label: "Instructor" },
                    { value: "manager", code: "manager", name: "Manager", label: "Manager" }
                  ]}
                  value={filter_by || "all"}
                  onChange={(e) => {
                    console.log("filter by ", e.target.value);
                    setFilter_by(e.target.value);
                  }}
                  placeholder="Select filter"
                />
              </div>
            </div>
          )}
          {selectedTab?.id === "super_admin" && (
        <div className="flex items-center gap-2">
          <label className="text-sm font-semibold text-gray-700">Sort By</label>
          <div className="w-[200px]">
            <CustomSelectDropdown
              options={SortData.map(option => ({
                name: option.name,
                code: option.code,
                value: option.code,
                label: option.name
              }))}
              value={selectedOrder || order_by || ""}
              onChange={(e) => {
                console.log("sort by ", e.target.value);
                if (e.target.value == "asc" || e.target.value == "desc") {
                  setSelectedOrder(e.target.value);
                  setOrder_by("");
                } else {
                  setSelectedOrder("");
                  setOrder_by(e.target.value);
                }
              }}
              placeholder="Select sort option"
            />
          </div>
            </div>
          )}
        </div>
      </div>
      <div className="question_dashboard" style={{ overflowY: "auto" , height: "calc(100vh - 280px)", paddingRight: "10px"}}>

      {!isAddAuthor ? (
        <>
          {/* Show loading spinner while fetching data */}
          {(loader || isLoadingData) && (selectedTab.id === "super_admin" ? admins : users)?.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <LoadingSpinner message="Loading user data..." />
            </div>
          ) : (
            <>
              {/* Show table if there's data */}
              {/* Show table if we have data, or show loading/empty state while loading */}
              {/* Only show "no match" message when NOT loading AND data is actually empty */}
              {(() => {
                const hasData = (selectedTab.id === "super_admin" ? admins : users)?.length > 0;
                const isCurrentlyLoading = loader || isLoadingData; // Use both loader states
                
                // CRITICAL: Don't show "no match" message while loading
                // Only show it after loading completes and there's no data
                if (isCurrentlyLoading && hasData) {
                  // While loading but we have data, show table with overlay or opacity
                  // This handles pagination/filter changes when we already have data
                  return true;
                }
                
                // After loading completes, show table only if we have data
                // If no data after loading, the else block will show "no match"
                return hasData;
                })() ? (
                <>
                <div className="relative">
                <div className={isLoadingData ? "opacity-50 pointer-events-none" : ""}>
                <TableWithFilters
              customPagination={true}
              totalItems={selectedTab.id === "super_admin" ? admins.length : users.length}
              footerContent={
                (() => {
                  // Calculate table data and counts
                  const tableData = selectedTab.id === "super_admin" ? admins : users?.filter((user) => {
                    if (selectedTab.id === "users") {
                      return !user.roles || user.roles.name !== "super_admin";
                    }
                    return user.roles && user.roles.name === selectedTab.id;
                  }) || [];
                  
                  const totalCount = selectedTab.id === "super_admin" && adminPagination 
                    ? adminPagination.total_users 
                    : tableData.length;
                  
                  const hasSearchQuery = debouncedSearchQuery && debouncedSearchQuery.trim() !== "";
                  
                  // For super_admin tab with pagination
                  if (selectedTab.id === "super_admin" && adminPagination) {
                    return (
                      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 w-full overflow-hidden">
                        <div className="flex flex-col gap-1 flex-shrink-0">
                          <div className="flex items-center gap-2 text-sm text-gray-600 whitespace-nowrap">
                            <span className="whitespace-nowrap">
                              Showing {((adminCurrentPage - 1) * adminPerPage) + 1} to {Math.min(adminCurrentPage * adminPerPage, adminPagination.total_users)} of {adminPagination.total_users} {Number(adminPagination.total_users) === 1 ? "entry" : "entries"}
                            </span>
                            <select
                              value={adminPerPage}
                              onChange={(e) => {
                                setAdminPerPage(parseInt(e.target.value));
                                setAdminCurrentPage(1); // Reset to first page when changing page size
                              }}
                              className="border border-gray-300 rounded px-2 py-1 text-sm cursor-pointer"
                            >
                              {TABLE_PAGE_SIZE_OPTIONS.map((option) => (
                                <option key={option} value={option}>
                                  {option}
                                </option>
                              ))}
                            </select>
                            <span className="whitespace-nowrap">per page</span>
                          </div>
                          {hasSearchQuery && (
                            <div className="text-xs text-gray-500 whitespace-nowrap">
                              Found {totalCount} {Number(totalCount) === 1 ? 'result' : 'results'} for "{debouncedSearchQuery}"
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1 flex-wrap justify-center min-w-0 max-w-full overflow-x-auto">
                          <button
                            onClick={() => setAdminCurrentPage(prev => Math.max(1, prev - 1))}
                            disabled={adminCurrentPage === 1}
                            className="cursor-pointer px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 whitespace-nowrap"
                          >
                            Previous
                          </button>
                          {(() => {
                            const totalPages = adminPagination.total_pages;
                            const currentPage = adminCurrentPage;
                            const maxVisible = 7; // Show max 7 page numbers
                            const pages = [];
                            
                            if (totalPages <= maxVisible) {
                              // Show all pages if total is less than max visible
                              for (let i = 1; i <= totalPages; i++) {
                                pages.push(i);
                              }
                            } else {
                              // Always show first page
                              pages.push(1);
                              
                              if (currentPage <= 4) {
                                // Near the start: show 1, 2, 3, 4, 5, ..., last
                                for (let i = 2; i <= 5; i++) {
                                  pages.push(i);
                                }
                                pages.push('ellipsis-end');
                                pages.push(totalPages);
                              } else if (currentPage >= totalPages - 3) {
                                // Near the end: show 1, ..., last-4, last-3, last-2, last-1, last
                                pages.push('ellipsis-start');
                                for (let i = totalPages - 4; i <= totalPages; i++) {
                                  pages.push(i);
                                }
                              } else {
                                // In the middle: show 1, ..., current-1, current, current+1, ..., last
                                pages.push('ellipsis-start');
                                for (let i = currentPage - 1; i <= currentPage + 1; i++) {
                                  pages.push(i);
                                }
                                pages.push('ellipsis-end');
                                pages.push(totalPages);
                              }
                            }
                            
                            return pages.map((page, index) => {
                              if (page === 'ellipsis-start' || page === 'ellipsis-end') {
                                return (
                                  <span key={`ellipsis-${index}`} className="px-2 text-gray-500">
                                    ...
                                  </span>
                                );
                              }
                              
                              return (
                                <button
                                  key={page}
                                  onClick={() => setAdminCurrentPage(page)}
                                  className={`px-3 py-1 border rounded text-sm min-w-[36px] ${
                                    currentPage === page
                                      ? 'bg-[#3884BC] text-white border-[#3884BC]'
                                      : 'border-gray-300 hover:bg-gray-50'
                                  } cursor-pointer`}
                                >
                                  {page}
                                </button>
                              );
                            });
                          })()}
                          
                          <button
                            onClick={() => setAdminCurrentPage(prev => Math.min(adminPagination.total_pages, prev + 1))}
                            disabled={adminCurrentPage === adminPagination.total_pages}
                            className="cursor-pointer px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 whitespace-nowrap"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    );
                  }
                  
                  // For users tab - show pagination (similar to super_admin)
                  if (selectedTab.id === "users" && userPagination) {
                    return (
                      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 w-full overflow-hidden">
                        <div className="flex flex-col gap-1 flex-shrink-0">
                          <div className="flex items-center gap-2 text-sm text-gray-600 whitespace-nowrap">
                            <span className="whitespace-nowrap">
                              Showing {((userCurrentPage - 1) * userPerPage) + 1} to {Math.min(userCurrentPage * userPerPage, userPagination.total_users)} of {userPagination.total_users} {Number(userPagination.total_users) === 1 ? "entry" : "entries"}
                            </span>
                            <select
                              value={userPerPage}
                              onChange={(e) => {
                                setUserPerPage(parseInt(e.target.value));
                                setUserCurrentPage(1); // Reset to first page when changing page size
                              }}
                              className="border border-gray-300 rounded px-2 py-1 text-sm cursor-pointer"
                            >
                              {TABLE_PAGE_SIZE_OPTIONS.map((option) => (
                                <option key={option} value={option}>
                                  {option}
                                </option>
                              ))}
                            </select>
                            <span className="whitespace-nowrap">per page</span>
                          </div>
                          {hasSearchQuery && (
                            <div className="text-xs text-gray-500 whitespace-nowrap">
                              Found {userPagination.total_users} {Number(userPagination.total_users) === 1 ? 'result' : 'results'} for "{debouncedSearchQuery}"
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1 flex-wrap justify-center min-w-0 max-w-full overflow-x-auto">
                          <button
                            onClick={() => setUserCurrentPage(prev => Math.max(1, prev - 1))}
                            disabled={userCurrentPage === 1}
                            className="cursor-pointer px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 whitespace-nowrap"
                          >
                            Previous
                          </button>
                          {(() => {
                            const totalPages = userPagination.total_pages;
                            const currentPage = userCurrentPage;
                            const maxVisible = 7; // Show max 7 page numbers
                            const pages = [];
                            
                            if (totalPages <= maxVisible) {
                              // Show all pages if total is less than max visible
                              for (let i = 1; i <= totalPages; i++) {
                                pages.push(i);
                              }
                            } else {
                              // Always show first page
                              pages.push(1);
                              
                              if (currentPage <= 4) {
                                // Near the start: show 1, 2, 3, 4, 5, ..., last
                                for (let i = 2; i <= 5; i++) {
                                  pages.push(i);
                                }
                                pages.push('ellipsis-end');
                                pages.push(totalPages);
                              } else if (currentPage >= totalPages - 3) {
                                // Near the end: show 1, ..., last-4, last-3, last-2, last-1, last
                                pages.push('ellipsis-start');
                                for (let i = totalPages - 4; i <= totalPages; i++) {
                                  pages.push(i);
                                }
                              } else {
                                // In the middle: show 1, ..., current-1, current, current+1, ..., last
                                pages.push('ellipsis-start');
                                for (let i = currentPage - 1; i <= currentPage + 1; i++) {
                                  pages.push(i);
                                }
                                pages.push('ellipsis-end');
                                pages.push(totalPages);
                              }
                            }
                            
                            return pages.map((page, index) => {
                              if (page === 'ellipsis-start' || page === 'ellipsis-end') {
                                return (
                                  <span key={`ellipsis-${index}`} className="px-2 text-gray-500">
                                    ...
                                  </span>
                                );
                              }
                              
                              return (
                                <button
                                  key={page}
                                  onClick={() => setUserCurrentPage(page)}
                                  className={`px-3 py-1 border rounded text-sm min-w-[36px] ${
                                    currentPage === page
                                      ? 'bg-[#3884BC] text-white border-[#3884BC]'
                                      : 'border-gray-300 hover:bg-gray-50'
                                  } cursor-pointer`}
                                >
                                  {page}
                                </button>
                              );
                            });
                          })()}
                          
                          <button
                            onClick={() => setUserCurrentPage(prev => Math.min(userPagination.total_pages, prev + 1))}
                            disabled={userCurrentPage === userPagination.total_pages}
                            className="cursor-pointer px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 whitespace-nowrap"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    );
                  }
                  
                  // Fallback for users tab if no pagination data (shouldn't happen, but just in case)
                  if (selectedTab.id === "users") {
                    return (
                      <div className="flex items-center justify-center w-full py-2">
                        <div className="text-sm text-gray-600 whitespace-nowrap">
                          {hasSearchQuery 
                            ? `Found ${totalCount} ${Number(totalCount) === 1 ? 'result' : 'results'} for "${debouncedSearchQuery}"`
                            : `Total: ${totalCount} ${Number(totalCount) === 1 ? 'User' : 'Users'}`
                          }
                        </div>
                      </div>
                    );
                  }
                  
                  return null;
                })()
              }
              selectedRowIds={selectedUsers.map(user => user.tempId || user.id)}
              onCheckboxChenge={(selectedRows) => {
                setSelectedUsers(selectedRows);
              }}
              data={(() => {
                // Debug logging to understand what data is being displayed
                const tableData = selectedTab.id === "super_admin" ? admins : users?.filter((user) => {
                  if (selectedTab.id === "users") {
                    // Show all users except super_admin (including users with null roles)
                    return !user.roles || user.roles.name !== "super_admin";
                  }
                  return user.roles && user.roles.name === selectedTab.id;
                }) || [];
                
                console.log('📊 Table data being rendered:', {
                  tab: selectedTab.id,
                  searchQuery: searchQuery,
                  totalUsersInState: users?.length || 0,
                  filteredDataCount: tableData.length,
                  hasSearchQuery: !!(searchQuery && searchQuery.trim() !== "")
                });
                
                return tableData;
              })()}
              columns={selectedTab.id === "users" ? getUsersColumns() : getSuperAdminColumns()}
            />
                </div>
                {isLoadingData && (
                  <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10 rounded">
                    <LoadingSpinner message="Loading new data..." />
                  </div>
                )}
                </div>
            </>
          ) : (
            /* Show no data message */
            <div className="flex flex-col items-center justify-center py-12 bg-gray-50 rounded-lg">
              <div className="text-center">
                <i className="fas fa-users text-6xl text-gray-300 mb-4"></i>
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  {debouncedSearchQuery && debouncedSearchQuery.trim() !== "" 
                    ? `No ${selectedTab.id === "super_admin" ? "Super Admins" : "Users"} Match Found`
                    : `No ${selectedTab.id === "super_admin" ? "Super Admins" : "Users"} Found`}
                </h3>
                {debouncedSearchQuery && debouncedSearchQuery.trim() !== "" && (
                  <p className="text-sm text-gray-500 mb-2">
                    No results found for: <strong>"{debouncedSearchQuery}"</strong>
                  </p>
                )}
                {/* <p className="text-gray-500 mb-4">
                  {!apiSession 
                    ? "Please log in to view user data" 
                    : `No ${selectedTab.id === "super_admin" ? "super admins" : "users"} available at the moment`
                  }
                </p> */}
                {/* {apiSession && (
                  <button
                    onClick={() => getUsers()}
                    className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
                    title="Refresh user data"
                  >
                    <i className="fas fa-sync-alt mr-2"></i>
                    Refresh
                  </button>
                )} */}
              </div>
            </div>
          )}
            </>
          )}
        </>
      ) : (
        <TableWithFilters
          pageSize={10}
          totalItems={selectedTab.id === "super_admin" ? admins.length : users.length}
          selectedRowIds={selectedUsers.map(user => user.tempId || user.id)}
          onCheckboxChenge={(selectedRows) => {
            setSelectedUsers(selectedRows);
          }}
          data={selectedTab.id === "super_admin" ? admins : users?.filter((user) => {
            if (selectedTab.id === "users") {
              // Show all users except super_admin (including users with null roles)
              return !user.roles || user.roles.name !== "super_admin";
            }
            return user.roles && user.roles.name === selectedTab.id;
          })}
          columns={selectedTab.id === "users" ? getUsersColumns() : getSuperAdminColumns()}
        />
      )}
</div>
    </div>
  );
}

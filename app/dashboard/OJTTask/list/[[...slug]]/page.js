"use client";
import React, { useEffect, useState } from "react";
import Button from "@/components/Button";
import DropDownButton from "@/components/DropDownButton";
import { useRouter, useSearchParams } from "next/navigation";
import NotificationBar from "@/components/NotificationBar";
import { useModal } from "@/lib/ModalProvider";
import AuditTrailModalOJT from "@/components/AuditTrailModalOJT";
import OJTTaskPreview from "@/components/OJTTaskPreview";

import TableWithFilters, { TABLE_PAGE_SIZE_OPTIONS } from "../../../components/TableWithFilters";
import { useDispatch, useSelector } from "react-redux";
import { setTasksInStore, deleteOJTFormData } from "@/store/slices/task";

import {
  AssignToOJTTaskListApi,
  deleteOJTTaskApi,
  getAllOJTTasksApi,
  exportOJTClientTemplateApi,
} from "@/modules/OJTTask/api";
import {
  getOJTTask_ListApi,
  publishOJT,
  getOJTTaskListAuditTrailApi,
  exportOJTTaskList,
} from "@/modules/OJTTask_List/api";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";
import { getMyProfileApi } from "@/modules/user/api";

import {
  hideLoader,
  setBackNavigation,
  showLoader,
} from "@/store/slices/global";
import ViewToggle from "@/app/dashboard/components/ViewToggle";
import InfoCard from "@/app/dashboard/components/InfoCard";

import VerticleLine from "@/app/dashboard/components/VerticleLine";
import CustomSelectDropdown from "@/components/CustomSelectDropdown";
const pattern = /^\d+-/;

const OJTdata = [
  {
    id: "Q1",
    title: "Lorem ipsum dolor sit amet",
    languages: "EN,ES,FR,HI",
    description: "John Doe",
  },
  {
    id: "Q1",
    title: "Lorem ipsum dolor sit amet",
    languages: "EN,ES,FR,HI",
    description: "John Doe",
  },
  {
    id: "Q1",
    title: "Lorem ipsum dolor sit amet",
    languages: "EN,ES,FR,HI",
    description: "John Doe",
  },
  {
    id: "Q1",
    title: "Lorem ipsum dolor sit amet",
    languages: "EN,ES,FR,HI",
    description: "John Doe",
  },
  {
    id: "Q1",
    title: "Lorem ipsum dolor sit amet",
    languages: "EN,ES,FR,HI",
    description: "John Doe",
  },
  {
    id: "Q1",
    title: "Lorem ipsum dolor sit amet",
    languages: "EN,ES,FR,HI",
    description: "John Doe",
  },
  {
    id: "Q1",
    title: "Lorem ipsum dolor sit amet",
    languages: "EN,ES,FR,HI",
    description: "John Doe",
  },
  {
    id: "Q1",
    title: "Lorem ipsum dolor sit amet",
    languages: "EN,ES,FR,HI",
    description: "John Doe",
  },
];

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
  
  
  const { openModal, closeModal } = useModal();

  const { slug: slugs } = React.use(params);
  // console.log("task  list ", slugs);
  const [selectedTasks, setSelectedTasks] = useState([]);
  const { selectedTasks: selectedTasksFromStore } = useSelector(
    (state) => state?.task
  );
  const subHeaderdata = ["", "Languages"];
  const [Tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [listView, setListView] = useState(true);
  const searchParams = useSearchParams();

  const [notificationMsg, setnotificationMsg] = useState("");
  const [notificationShow, setNotificationShow] = useState(false);
  const [isErrorNotification, setIsErrorNotification] = useState(false);
  const [auditTrailModalOpen, setAuditTrailModalOpen] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState("");
  const [selectedOrder, setSelectedOrder] = useState("");
  const [order_by, setOrder_by] = useState("");
  const [selectedSortCode, setSelectedSortCode] = useState("created_at");
  const [OJT_TaskList, setOJT_TaskList] = useState(null);
  const [auditTrailData, setAuditTrailData] = useState([]);
  const [auditTrailLoading, setAuditTrailLoading] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const [searchString, setSearchString] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(TABLE_PAGE_SIZE_OPTIONS[0]);
  const [pagination, setPagination] = useState(null);
  const router = useRouter();
  const { languages } = useSelector((state) => state?.global);
  const dispatch = useDispatch();

  const totalTaskCount = React.useMemo(() => {
    if (Array.isArray(OJT_TaskList?.languages) && OJT_TaskList.languages.length) {
      return OJT_TaskList.languages.reduce(
        (acc, lang) => acc + (lang?.task_count || 0),
        0
      );
    }
    return OJT_TaskList?.task_count || 0;
  }, [OJT_TaskList]);

  const isPublishDisabled =
    OJT_TaskList?.status === "inactive" || totalTaskCount === 0;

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
 
  useEffect(() => {
    console.log("--------", searchParams.has("msg"));
    if (searchParams.has("msg")) {
      try {
        console.log(searchParams.get("msg"));
        setnotificationMsg(searchParams.get("msg"));
        setIsErrorNotification(false); // URL messages are typically success messages
        setNotificationShow(true);
        
        
       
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
        // Remove msg parameter from URL after showing notification
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          url.searchParams.delete("msg");
          router.replace(url.pathname + url.search, { scroll: false });
        }
      }, 5000);
      
      // Cleanup timer on unmount or when notificationShow changes
      return () => {
        console.log("Cleaning up timer")
        clearTimeout(timer);
      }
    }
  }, [notificationShow]);
  
  useEffect(() => {
    console.log("list view", listView);
   
  }, [Tasks]);
  

  // Update apiSession whenever authentication data changes
  useEffect(() => {
    const session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo]);

  // Fetch current user profile to check super_admin role
  useEffect(() => {
    const fetchCurrentUserProfile = async () => {
      if (!apiSession) {
        console.log("❌ No API session available, skipping user profile fetch");
        return;
      }

      try {
        console.log("🔍 Fetching current user profile to check super_admin role");
        const userProfile = await getMyProfileApi(apiSession);
        const userData = userProfile?.user || userProfile.data;
        
        console.log("🔍 User profile data:", userData);
        
        if (userData) {
          // Check if user is super_admin (only super_admin, not admin)
          const userRole = userData.role || userData.roles?.name;
          const isSuperAdminUser = userRole === 'super_admin' || userRole === 'Super Admin';
          
          console.log("🔍 User role:", userRole, "Is super_admin:", isSuperAdminUser);
          setIsSuperAdmin(isSuperAdminUser);
        }
      } catch (error) {
        console.error("❌ Failed to fetch user profile:", error);
        // Default to non-admin if profile fetch fails
        setIsSuperAdmin(false);
      }
    };

    fetchCurrentUserProfile();
  }, [apiSession]);

  useEffect(() => {
    dispatch(setTasksInStore([]));
    dispatch(
      setBackNavigation({
        label: "OJT Task Lists",
        isBackEnable: true,
        navigationPath: "/dashboard/OJTTask-List/list",
      })
    );
  }, []);
  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedLanguage, searchString, selectedOrder, order_by]);
  
  // Reset to first page when perPage changes
  useEffect(() => {
    setCurrentPage(1);
  }, [perPage]);
  
  useEffect(() => {
    if (apiSession) getOJTTasksData();
    // setTasks(OJTdata); //for offiline dummy data
  }, [apiSession, selectedLanguage, searchString, selectedOrder, order_by, currentPage, perPage]);
  // get All Tasks data from server
  const getOJTTasksData = async () => {
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      setLoading(false);
      return;
    }
    
    setLoading(true);
    dispatch(showLoader());
    try {
      // Build params object, only including non-empty values
      const params = {
        per_page: perPage.toString(),
        page: currentPage.toString(),
        ...(selectedLanguage && { language: selectedLanguage }),
        ...(searchString && { search: searchString }),
        ...( { order_direction: selectedOrder || "asc" }),
        ...(order_by && { order_by: order_by }),
        ...(slugs?.[0] !== "create-list" && slugs?.length > 0 && !pattern.test(slugs?.[0])
          ? { tasklist_id: slugs?.[0]?.replace(/\D/g, "") }
          : {}),
      };
      
      console.log('📤 API Payload for getAllOJTTasksApi:', params);
      
      const res = await getAllOJTTasksApi(apiSession, params);
      
      // Handle pagination response - check if API returns pagination data
      if (res.pagination) {
        setPagination(res.pagination);
        setTasks(res.data || []);
      } else if (res.data) {
        // If no pagination data, calculate client-side pagination
        const totalItems = Array.isArray(res.data) ? res.data.length : 0;
        setPagination({
          current_page: currentPage,
          total_pages: Math.ceil(totalItems / perPage) || 1,
          total_items: totalItems,
          per_page: perPage
        });
        setTasks(res.data || []);
      } else {
        setTasks([]);
        setPagination(null);
      }

      if (slugs?.[0] && slugs?.[0] !== "create-Task") {
        const taskListRes = await getOJTTask_ListApi(apiSession, slugs?.[0]);
        setOJT_TaskList(taskListRes.data);
      }
    } catch (error) {
      setnotificationMsg(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to fetch OJT tasks. Please try again."
      );
      setIsErrorNotification(true);
      setNotificationShow(true);
      setTasks([]);
      setPagination(null);
    } finally {
      setLoading(false);
      dispatch(hideLoader());
    }
  };
  // Function to fetch audit trail data
  const fetchAuditTrailData = async (tasklistId) => {
    if (!apiSession || !tasklistId) {
      console.error('❌ No valid session or tasklist ID available for audit trail API calls');
      return;
    }
    
    setAuditTrailLoading(true);
    try {
      const response = await getOJTTaskListAuditTrailApi(apiSession, tasklistId);
      setAuditTrailData(response);
    } catch (error) {
      console.error('Error fetching audit trail data:', error);
      setnotificationMsg(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to fetch audit trail data. Please try again."
      );
      setNotificationShow(true);
      setAuditTrailData([]);
    } finally {
      setAuditTrailLoading(false);
    }
  };

  const deleteSelectedTasks = async () => {
    const selectedIds = selectedTasks?.map((item) => item.slug);
    if (selectedIds.length > 0) {
      try {
        if (!apiSession) {
          console.error('❌ No valid session available for API calls');
          // Close modal first
          closeModal();
          // Then show error
          setnotificationMsg("No valid session available for deletion. Please try again.");
          setIsErrorNotification(true);
          setNotificationShow(true);
          return;
        }
        await deleteOJTTaskApi(apiSession, selectedIds);
        // Only update state and close modal on success
        const remaining = Tasks.filter(
          (item) => !selectedIds.includes(item.slug)
        );
        setnotificationMsg(
          `${selectedIds.length} OJT task(s) deleted successfully`
        );
        setIsErrorNotification(false);
        setNotificationShow(true);
        dispatch(setTasksInStore([])); // clear selection after delete
        setTasks(remaining);
        setSelectedTasks([]);
        closeModal();
      } catch (err) {
        console.error("❌ Delete failed:", err);
        
        // Extract error message - handle different error formats
        let errorMessage = "Failed to delete selected OJT Tasks. Please try again.";
        
        // Check API response first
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
              : "Not able to delete selected tasks";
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
        errorMessage = errorMessage.replace(/^\d+\s*tasks?\s*/i, '').trim();
        
        // Close modal IMMEDIATELY - must happen first
        closeModal();
        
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
  const handleSelectAll = (e) => {
    // const { checked } = e.target.checked;
    // if (checked) {
    //   const allids = Tasks?.map((task) => task.id);
    //   setSelectedTasks([...allids]);
    // } else {
    //   setSelectedTasks([]);
    // }
    const check = e.target.checked;
    if (check) {
      setSelectedTasks(Tasks);
    } else {
      setSelectedTasks([]);
    }
  };
  function viewClicked(id) {
    console.log("view clicked " + id);
    router.push("./tasks"); // or wherever
  }

  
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
      <div className="conty_header_ar mb-4">
        <div className="conty_header_left" style={{ minWidth: "29%" }}>
          <div className="flex space-x-2 items-start">
            <span className="bg-[#C0E0F6] px-4 rounded-full text-center text-[#3685C0] mr-2 self-center">
              {OJT_TaskList?.custom_id || OJT_TaskList?.id}
            </span>
            <span
              className="pr-[15px] block pr-5px max-w-[330px] truncate"
              title={OJT_TaskList?.title || ""}
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {OJT_TaskList?.title}
            </span>
            {(OJT_TaskList?.learner_published || OJT_TaskList?.instructor_published) && (
              <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs font-medium flex items-center">
                <i className="fas fa-info-circle mr-1"></i>
                Has Published Packages
              </span>
            )}
          </div>
        </div>
        <div className="conty_header_right conty_header_right2sec">
          <div
            className="flex gap-x-2 gap-y-2"
            style={{
              overflow: "visible",
              rowGap: "0.5rem",
            }}
          >
            <>
              {!isNaN(slugs?.[0]) && (
                <Button
                  // disabled={selectedQuestions?.length === 0}
                  onClicked={() => {
                    router.push("/dashboard/OJTTask-List/" + slugs?.[0]);
                  }}
                  classList="button_gen"
                  id="openModalBtn"
                  icon={<i className="far fa-edit"></i>}
                  text={"Edit"}
                  tooltip="Edit OJT Task List details"
                ></Button>
              )}

              {slugs?.[0] !== "create-Task" ? (
                <>
                  <Button
                    onClicked={() => {
                        dispatch(deleteOJTFormData());
                      router.push(
                        `/dashboard/OJTTask/create/${slugs?.[0]}-add`
                      );
                    }}
                    classList="button_gen"
                    id="openModalBtn"
                    icon={<i className="far fa-plus"></i>}
                    text={"Create a task"}
                    tooltip="Create a new OJT Task"
                  ></Button>
                  <div
                    title={
                      totalTaskCount === 0
                        ? "Add at least one task before publishing this OJT Task List."
                        : OJT_TaskList?.status === "inactive"
                        ? "Cannot publish an inactive OJT Task List."
                        : "Publish OJT Task List for Learner or Instructor packages"
                    }
                  >
                    <DropDownButton
                      buttonText="Publish"
                      disabled={isPublishDisabled}
                      menu={[
                        {
                          label: "Learner Package",
                          icon: OJT_TaskList?.learner_published ? "fa-check-circle text-green-600" : "fa-circle text-gray-400",
                          disabled: OJT_TaskList?.learner_published || OJT_TaskList?.status === "inactive"
                        },
                        {
                          label: "Instructor Package", 
                          icon: OJT_TaskList?.instructor_published ? "fa-check-circle text-green-600" : "fa-circle text-gray-400",
                          disabled: OJT_TaskList?.instructor_published || OJT_TaskList?.status === "inactive"
                        }
                      ]}
                      onClickMenu={async (value) => {
                        if (totalTaskCount === 0) {
                          setnotificationMsg(
                            "Add at least one task before publishing this OJT Task List."
                          );
                          setIsErrorNotification(true);
                          setNotificationShow(true);
                          return;
                        }
                        // Don't allow publishing if status is inactive
                        if (OJT_TaskList?.status === "inactive") {
                          setnotificationMsg("Cannot publish an inactive OJT Task List. Please activate it first.");
                          setNotificationShow(true);
                          return;
                        }
                        
                        // Don't allow publishing if already published
                        if (value.disabled) {
                          setnotificationMsg(`${value.label} is already published!`);
                          setNotificationShow(true);
                          return;
                        }
                        
                        try {
                          dispatch(showLoader());
                          const packageType = value.label === "Learner Package" ? "learner" : "instructor";
                          await publishOJT(apiSession, slugs?.[0], packageType, OJT_TaskList.custom_id);
                          setnotificationMsg(`OJT Tasklist published successfully for ${value.label}!`);
                          setNotificationShow(true);
                          // Refresh the data to get updated status
                          getOJTTasksData();
                        } catch (error) {
                          setnotificationMsg(
                            error?.response?.data?.message ||
                              error?.message ||
                              `Failed to publish OJT Tasklist for ${value.label}. Please try again.`
                          );
                          setNotificationShow(true);
                        } finally {
                          dispatch(hideLoader());
                        }
                      }}
                    ></DropDownButton>
                  </div>
                  <Button
                    onClicked={() => {
                      router.push(`/dashboard/OJT-Import?tasklist_id=${slugs?.[0]}`);
                    }}
                    classList="button_gen"
                    id="OJTTrackerBtn"
                    icon={<i className="fas fa-file-download"></i>}
                    text={"Import"}
                    tooltip="Import OJT Tasks from file"
                  ></Button>
                  <Button
                    text={"Export"}
                    onClicked={async () => {
                      if (!apiSession) {
                        setnotificationMsg("No valid session available for export. Please try again.");
                        setNotificationShow(true);
                        return;
                      }
                      
                      try {
                        dispatch(showLoader());
                        
                        // Prepare export parameters with selected task IDs
                        const exportParams = {
                          ojt_task_group_ids: selectedTasks?.length > 0 ? selectedTasks.map(t => t.group_id).join(',') : undefined,
                          language: selectedLanguage || undefined,
                          search: searchString || undefined
                        };
                        console.log('tasklist id', slugs?.[0], OJT_TaskList);
                        await exportOJTTaskList(apiSession, slugs?.[0], exportParams, OJT_TaskList.custom_id);
                        setnotificationMsg("OJT Task List exported successfully!");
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
                    classList="button_gen"
                    tooltip="Export OJT Task List to file"
                  ></Button>
                  <VerticleLine />
                  <Button
                    onClicked={() => {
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
                              Do you really want to delete selected OJT Task(s)?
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
                              onClicked={deleteSelectedTasks}
                              classList="flex  bg-red-500 gap-x-4 bg-[#d7000f]"
                              id="deleteBtn"
                              icon={<i className="fas fa-trash"></i>}
                              text={"Delete"}
                              tooltip="Confirm deletion of selected tasks"
                            ></Button>
                          </div>
                        </div>
                      );
                    }}
                    classList={`button_gen_dark ${
                      selectedTasks?.length > 0
                        ? "!bg-[#d7000f]"
                        : "pointer-events-none"
                    }`}
                    id="openModalBtn"
                    icon={<i className="fas fa-trash"></i>}
                    text={"Delete"}
                    tooltip={selectedTasks?.length > 0 ? `Delete ${selectedTasks.length} selected task(s)` : "Select tasks to delete"}
                  ></Button>
                </>
              ) : (
                <>
                  <VerticleLine />
                  <Button
                    onClicked={() => {
                      router.back();
                    }}
                    classList="button_gen_dark"
                    id="cancelBtn"
                    text={"Cancel"}
                    tooltip="Cancel and go back"
                  ></Button>
                </>
              )}
            </>
          </div>
        </div>
      </div>
      
      
      
      {/* Publishing Information */}
      {/* {!slugs?.[0]?.includes("create") && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
          <div className="flex items-start">
            <i className="fas fa-info-circle text-blue-600 mt-1 mr-2"></i>
            <div className="text-sm text-blue-800">
              <p className="font-medium mb-1">Publishing Options:</p>
              <ul className="text-xs space-y-1">
                <li><strong>Publish Both:</strong> Publishes the OJT Tasklist for both Learner and Instructor packages simultaneously.</li>
                <li><strong>Publish Package:</strong> Choose to publish only the Learner Package or Instructor Package individually.</li>
                <li>Published packages will be available to users in the respective roles.</li>
              </ul>
            </div>
          </div>
        </div>
      )} */}
      <div className="flex justify-between space-x-3 mb-4 flex-wrap gap-2">
        <div className="bg-white rounded-xl w-full py-2 pl-5 px-2">
          <strong className="text-sm">Description :</strong>
          <p className="text-s " style={{ overflowY: "auto", maxHeight: "60px" }}>{OJT_TaskList?.description}</p>
        </div>
        <div className="flex space-x-2 gap-2">
        <div className="bg-white rounded-xl w-40 md:w-60 p-2">
          <strong className="text-sm">Tags :</strong>
          <div
            className="mt-2 flex space-x-2 flex-wrap space-y-0.5"
            style={{
              overflowY: "auto",
              maxHeight: "60px",
            }}
          >
            {OJT_TaskList?.tags?.split(",")?.map((tag, index) => (
              <div
                key={`tag_${index}`}
                className="bg-[#00847E] text-sm px-2 rounded-xl text-white uppercase text-[12px] py-0.5"
              >
                {tag}
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white rounded-xl w-40 md:w-60 p-2">
          <strong className="text-sm">Language :</strong>
          <div className=" flex space-x-2 flex-wrap space-y-0.5" style={{ overflowY: "auto", maxHeight: "60px" }}>
            {OJT_TaskList?.languages && (
              <div className="flex space-x-2 flex-wrap">
                {(() => {
                  // Find the max task_count among all languages
                  const total_tasks = Math.max(
                    ...(OJT_TaskList?.languages?.map((l) => l.task_count || 0) || [0])
                  );
                  return OJT_TaskList.languages.map((l, langIndex) => {
                    let color = "text-red-700";
                    if (l.task_count === total_tasks && l.task_count !== 0) {
                      color = "text-[#00847E]";
                    } else if (l.task_count < total_tasks && l.task_count > 0) {
                      color = "text-[#FFA500]";
                    }
                    return (
                      <span
                        key={`${l.code}_${langIndex}`}
                        className={`text-sm uppercase ${color} mr-2`}
                      >
                        {l.code}
                        {langIndex < OJT_TaskList.languages.length - 1 && <span className="text-black">, </span>}
                      </span>
                    );
                  });
                })()}
              </div>
            )}
          </div>
        </div>

        </div>
        {/* Audit Trail Section - Only show when OJT_TaskList exists and user is super_admin */}
      {OJT_TaskList?.id && isSuperAdmin && (
        <div className="flex items-start">
         
          <div className="w-60 border border-gray-200 p-4 rounded-md bg-gray-50 flex items-center justify-center h-full">
            <Button
              onClicked={() => {
                setAuditTrailModalOpen(true);
                // Fetch audit trail data when modal opens
                if (OJT_TaskList?.id) {
                  fetchAuditTrailData(OJT_TaskList.id);
                }
              }}
              classList="button_gen"
              id="auditTrail"
              text={"View Audit Trail"}
              tooltip="View audit trail history for this OJT Task List (Super Admin only)"
            />
          </div>
        </div>
      )}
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
        ></NotificationBar>
      )}
      <div className="question_dashboard" style={{ overflowY: "auto" , height: "calc(100vh - 150px)", paddingRight: "10px"}}>
        <div className="flex flex-row xl:flex-row xl:items-center xl:justify-between gap-4 mb-4">
          <div className="conty_header_ar items-center justify-center xl:mr-5">
            {slugs?.[0] === "create-Task" ? (
              "Add"
            ) : slugs?.length == 2 ? (
              <></>
            ) : (
              <div className="conty_header_search_ar w-full max-w-[360px] flex-shrink">
                <span className="ch_search_icon">
                  <i className="far fa-search"></i>
                </span>
                <input
                  value={searchString || ""}
                  onChange={(e) => {
                    const searchvalue = e.target.value;
                    // Always update searchString, even when cleared (empty string)
                    setSearchString(searchvalue?.trim() || "");
                  }}
                  type="text"
                  placeholder="Search in OJT Task"
                  className="!bg-white conty_header_search_input !rounded-xl w-full min-w-[300px]"
                />
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 xl:gap-6 2xl:gap-10 flex-1 justify-end">
            {!listView && (
              <label className="flex items-center">
                <input
                  type="checkbox"
                  id="selectAll"
                  className="mr-2 cursor-pointer"
                  // checked={
                  //   Tasks.length > 0 && selectedTasks.length === Tasks.length
                  // }
                checked={selectedTasks.length === Tasks.length && Tasks.length > 0}

                  onChange={handleSelectAll}
                />
                <span className="text-gray-800 font-medium">Select All</span>
              </label>
            )}
            <ViewToggle listView={listView} setListView={setListView} />

            <div className="flex items-center gap-2">
              <label className="text-sm font-semibold text-gray-700">
                Sort By
              </label>
              <div className="w-50">
                <CustomSelectDropdown
                forceDirection="down"
                  options={SortData?.map((option) => ({
                    value: option.code,
                    code: option.code,
                    name: option.name,
                    label: option.name,
                  })) || []}
                  value={selectedSortCode || ""}
                  onChange={(e) => {
                    const v = e.target.value;
                    setSelectedSortCode(v);
                    if (v === "asc" || v === "desc") {
                      setSelectedOrder(v);
                      setOrder_by("title");
                    } else if (v === "created_at") {
                      setSelectedOrder("desc"); // Most recent first
                      setOrder_by("created_at");
                    } else {
                      setSelectedOrder("");
                      setOrder_by("");
                    }
                  }}
                  // placeholder="Select sort option"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-semibold text-gray-700">
                Language
              </label>
              <div className="w-40">
                <CustomSelectDropdown 
                forceDirection="down"
                  options={[
                    { value: "", code: "", name: "All Languages", label: "All Languages" },
                    ...(languages?.map((lang) => ({
                      value: lang.code,
                      code: lang.code,
                      name: lang.name,
                      label: lang.name,
                    })) || [])
                  ]}
                  value={selectedLanguage || ""}
                  onChange={(e) => {
                    setSelectedLanguage(e.target.value);
                  }}
                  placeholder="Select Language"
                />
              </div>
            </div>
          </div>
        </div>
      <div className="question_dashboard" style={{ overflowY: "auto" , height: "calc(100vh - 400px)", paddingRight: "10px"}}>
        {loading ? (
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
              <p className="mt-4 text-gray-600">Loading OJT Tasks...</p>
            </div>
          </div>
        ) : Tasks.length === 0 ? (
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <p className="text-gray-600 text-lg">No Data Found</p>
            </div>
          </div>
        ) : (
          <>
        {
          listView ? (
            <TableWithFilters
              onCheckboxChenge={(selectedRows) => {
                setSelectedTasks(selectedRows);
                dispatch(setTasksInStore(selectedRows));
                console.log(
                  selectedRows,
                  "selectedTasksFromStore ",
                  selectedTasks
                );
              }}
              selectedRowIds={selectedTasks?.map(row => row.id)} 
              data={Tasks}
              customPagination={true}
              footerContent={
                pagination && (
                  <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <span>
                        Showing {((pagination.current_page - 1) * pagination.per_page) + 1} to {Math.min(pagination.current_page * pagination.per_page, pagination.total_items || pagination.total_questions || 0)} of {pagination.total_items || pagination.total_questions || 0} OJT tasks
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
                  label: "ID",
                  value: "custom_id",
                  width: "10",
                },
                {
                  label: "Title",
                  width: "57",

                  renderCell: (row, index) => {
                    return (
                      <div
                        className="cursor-pointer truncate whitespace-nowrap overflow-hidden"
                        data-title={row.title}
                        title={row.title}
                        onClick={() => {
                          console.log("====================", row);
                          dispatch(deleteOJTFormData());
                          router.push(
                            `/dashboard/OJTTask/${row.id}/${slugs?.[0]}-add`
                          );
                          // router.push(`/dashboard/OJTTask/create/${slugs?.[0]}-add`);
                        }}
                      >
                        {row.title}
                      </div>
                    );
                  },
                },
                {
                  label: "Language",
                  value: "language",
                  renderCell: (row, index) => {
                    const languages = [
                      row.language,
                      ...row.translated?.map((item) => item.language),
                    ];
                    return (
                      <div className="text-[#00847E] uppercase">
                        {languages.toString().replace(/,/g, ", ")}
                      </div>
                    );
                  },
                  width: "28",
                },
              ]}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {Tasks?.length > 0 ? (
                Tasks?.map((task, i) => {
                  const languages = [
                    task.language,
                    ...task.translated?.map((item) => item.language),
                  ];
                  return (
                    <InfoCard
                      key={task.slug}
                      id={"card_" + i}
                      data={task}
                      subHeaderdata={subHeaderdata}
                      isCheckBox={true}
                      renderLanguages={() => {
                        // Use same conditions as table language cell:
                        return (
                          <div className="text-[#00847E] uppercase">
                        {languages.toString().replace(/,/g, ", ")}
                      </div>
                        );
                      }}
                      buttonClicked={viewClicked}
                      titleLink={`/dashboard/OJTTask/${task.id}`}
                      isSelected={selectedTasks.some((r) => r.id === task.id)}
                      onCheckboxChenge={() => {
                        setSelectedTasks((prev) => {
                          const exists = prev.some((r) => r.id === task.id);
                          return exists
                            ? prev.filter((r) => r.id !== task.id)
                            : [...prev, task];
                        });
                      }}
                    ></InfoCard>
                  );
                })
              ) : null}
            </div>
          )
        }
        
        {/* Pagination Controls - Show below grid view */}
        {pagination && !listView && (
          <div className="flex flex-col sm:flex-row justify-between items-center mt-6 pt-4 border-t border-gray-200 gap-4">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <span>
                Showing {((pagination.current_page - 1) * pagination.per_page) + 1} to {Math.min(pagination.current_page * pagination.per_page, pagination.total_items || pagination.total_questions || 0)} of {pagination.total_items || pagination.total_questions || 0} OJT tasks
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
         {/* Preview Button */}
         {!loading && Tasks.length > 0 && (
          <div className="mt-2 flex justify-end">
            <Button
              onClicked={() => {
                // Preview functionality for all tasks
                openModal(
                  <OJTTaskPreview 
                    tasks={Tasks} 
                    onClose={closeModal} 
                  />
                );
              }}
              classList="button_gen"
              id="previewBtn"
              text={`Preview`}
              tooltip="Preview all OJT Tasks"
            />
          </div>
        )}
       
      </div>
      
      {/* Audit Trail Modal */}
      <AuditTrailModalOJT
        isOpen={auditTrailModalOpen}
        auditEvents={auditTrailData}
        maintext="OJT Task"
        subtext="Task"
        loading={auditTrailLoading}
        onClose={() => setAuditTrailModalOpen(false)}
      /> 
    </div>
  );
}

"use client";
import Button from "@/components/Button";
import DropdownWithTags from "@/components/DropdownWithTags";
import InputBox from "@/components/InputBox";
import { getlanguage } from "@/modules/global/api";
import {
  createOJTTask_ListApi,
  getOJTTask_ListApi,
  updateOJTTask_ListApi,
  NewUpdateOJTTask_ListApi
} from "@/modules/OJTTask_List/api";

import { getAllOJTTasksApi } from "@/modules/OJTTask/api";
import {
  hideLoader,
  setBackNavigation,
  showLoader,
} from "@/store/slices/global";
import { setTasksInStore } from "@/store/slices/task";
import { 
  setTaskListDetailsInStore, 
  setTempOJTTaskList, 
  clearTempOJTTaskList 
} from "@/store/slices/taskList";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useModal } from "@/lib/ModalProvider";
const TITLE_CHAR_LIMIT = 255;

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
  const { slug } = React.use(params);
  const [isEdit, setIsEdit] = useState(false);
  const [task, setTask] = useState(null);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [isSubmit, setIsSubmit] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const { selectedTasks } = useSelector((state) => state?.task);
  const taskListState = useSelector((state) => state?.tasklist || {});
  const { selectedTaskListDetails, tempOJTTaskList } = taskListState;
  const router = useRouter();
  const dispatch = useDispatch();
  const { languages } = useSelector((state) => state?.global);
  const { openModal, closeModal } = useModal();

  // Update apiSession whenever authentication data changes
  useEffect(() => {
    const session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo]);

  useEffect(() => {
    dispatch(setBackNavigation({ isBackEnable: true, label:slug === "create" ?"OJT Task Lists" : "Back" }));
    if (slug === "create") {
      setIsEdit(false);
      // Initialize task with default status "active" when creating
      if (!tempOJTTaskList?.title && !task) {
        setTask({
          title: "",
          description: "",
          tags: "",
          status: "active",
        });
      }
    } else {
      setIsEdit(true);
      // Call getTaskDetails when we have apiSession and it's edit mode
      if (apiSession && slug !== "create") {
        console.log('🔄 Calling getTaskDetails for edit mode, slug:', slug);
        getTaskDetails();
      }
    }

    // Use Redux store instead of localStorage
    if (tempOJTTaskList?.title) {
      setTask({
        title: tempOJTTaskList.title,
        id: tempOJTTaskList.id,
        languages: tempOJTTaskList.languages,
        description: tempOJTTaskList.description,
        tags: tempOJTTaskList.tags,
        status: tempOJTTaskList.status || "active",
      });

      console.log(tempOJTTaskList, "tempOJTTaskList ", tempOJTTaskList, task);
    }
    console.log(
      selectedTaskListDetails,
      "selectedTasks == ",
      selectedTasks,
      task
    );
  }, [isAuthenticated, userInfo, tempOJTTaskList, apiSession, slug]);
  useEffect(() => {}, [isSubmit]);

  // Validation function
  const validateFields = () => {
    const errors = {};
    
    const trimmedTitle = task?.title?.trim();
    if (!trimmedTitle) {
      errors.title = "Title is required";
    } else if (trimmedTitle.length > TITLE_CHAR_LIMIT) {
      errors.title = `Title must be ${TITLE_CHAR_LIMIT} characters or less`;
    }
    
    if (!task?.description?.trim()) {
      errors.description = "Description is required";
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const getTaskDetails = async () => {
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      return;
    }
    
    dispatch(showLoader());
    try {
      // Get OJT Task List details
      const res = await getOJTTask_ListApi(apiSession, slug);
      console.log("edit page response:", res);
      
      // Set task data from API response
      setTask({
        title: res?.data?.title,
        id: res?.data?.id,
        languages: res?.data?.languages,
        description: res?.data?.description,
        tags: res?.data?.tags || "",
        status: res?.data?.status || "active",
      });
      
      // Get associated OJT tasks
      const res1 = await getAllOJTTasksApi(apiSession, {
        tasklist_id: res?.data?.id,
      });
      console.log("OJT tasks response:", res1);
      
      // Store tasks in Redux
      dispatch(setTasksInStore(res1.data));
      
    } catch (error) {
      console.error('❌ Failed to fetch task details:', error);
    } finally {
      dispatch(hideLoader());
    }
  };

  const createNewTask = async () => {
    console.log(task, "task ----------");
    
    // Validate fields first
    setIsSubmit(true);
    if (!validateFields()) {
      console.log("❌ Validation failed - missing required fields");
      return;
    }

    dispatch(showLoader());
    let msgStr = "";
    try {
      const normalizedTask = {
        ...task,
        title: task?.title?.trim(),
        description: task?.description?.trim(),
      };
      if (isEdit && !isDuplicate) {
        const payload = {
          ...normalizedTask,
          tags: normalizedTask.tags?.toString(),
          task_ids: selectedTasks?.map((l) => l.id),
          status: normalizedTask.status || "active",
          languages: normalizedTask.languages,
        };
        const newPayLoad = {
          title: normalizedTask.title,
          description: normalizedTask.description,
          tags: normalizedTask.tags?.toString(),
         
        }
        if (!apiSession) {
          console.error('❌ No valid session available for API calls');
          return;
        }
        await NewUpdateOJTTask_ListApi(apiSession, task?.id, newPayLoad);
        msgStr = "OJT Task list update successfully";
      } else {
        const payload = { 
          ...normalizedTask, 
          id: null, 
          task_ids: selectedTasks?.map((l) => l.id), 
          languages: normalizedTask.languages,
          status: normalizedTask.status || "active",
        };
       
        console.log(payload, "payload")
        if (!apiSession) {
          console.error('❌ No valid session available for API calls');
          return;
        }
        await createOJTTask_ListApi(apiSession, payload);
        msgStr = "OJT Task list Created successfully";
      }
      console.log(
        isEdit,
        "slug =",
        slug,
        isDuplicate,
        selectedTasks?.map((l) => l.id)
      );
      dispatch(hideLoader());
      // Use Redux store instead of localStorage
      dispatch(clearTempOJTTaskList());

      if (isEdit && isDuplicate == false) {
        router.push(`/dashboard/OJTTask/list/${slug}?msg= ${msgStr}`);
      } else {
        router.push(`/dashboard/OJTTask-List/list?msg= ${msgStr}`);
      }
    } catch (error) {
      console.error("Error submitting OJT Task List:", error);
      dispatch(hideLoader());
      // Show error notification if needed
      alert(error?.response?.data?.message || error?.message || "Failed to save OJT. Please try again.");
    }
  };
  
  const handleCancel = () => {
    // Clear temp data before navigating
    dispatch(clearTempOJTTaskList());
    if (isEdit && !isDuplicate) {
      router.push(`/dashboard/OJTTask/list/${slug}`);
    } else {
      router.push(`/dashboard/OJTTask-List/list`);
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
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.location.href = '/login';
              }
            }}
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
      <div className="bg-white rounded-lg p-6 min-h-screen">
        <div className="flex items-center p-4">
          {isEdit && !isDuplicate && slug && (
            <span className=" bg-[#C0E0F6] text-[#3685C0] px-4 py-1 mr-2 rounded-full text-sm font-medium">
              {task?.id}
            </span>
          )}

          <h2 className="text-xl font-medium">
            {isEdit ? task?.title : "Create New OJT Task List"}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 p-6">
          {/* Title on its own row */}
          <div>
            <InputBox
              labelText="Title"
              type="text"
              inputText={task?.title}
              mandatory = "true"
              charLimit={TITLE_CHAR_LIMIT}

              placeholder="Enter OJT Title"
              onChangeValue={(e) => {
                setTask((prev) => ({ ...prev, title: e.target.value }));
                // Clear validation error when user starts typing
                if (validationErrors.title) {
                  setValidationErrors({ ...validationErrors, title: null });
                }
              }}
            />
            {(isSubmit && !task?.title?.trim()) || validationErrors.title ? (
              <p className="text-red-500 text-xs mt-1">{validationErrors.title || "Title is required"}</p>
            ) : null}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
<div>

          {/* Description and Tags in two columns on the same row */}
            <InputBox
              labelText="Description"
              type="text"
              placeholder="Description"
              inputText={task?.description}
              onChangeValue={(value) => {
                setTask((prev) => ({ ...prev, description: value }));
                // Clear validation error when user starts typing
                if (validationErrors.description) {
                  setValidationErrors({ ...validationErrors, description: null });
                }
              }}
              multiline
              mandatory = "true"
              noOfLines={5}
            />
            {(isSubmit && !task?.description?.trim()) || validationErrors.description ? (
              <p className="text-red-500 text-xs mt-1">{validationErrors.description || "Description is required"}</p>
            ) : null}
</div>
            <InputBox
              labelText="Tags (comma-separated)"
              type="text"
              placeholder="Enter tags, separated by commas"
              inputText={task?.tags}
              onChangeValue={(e) => {
                setTask((prev) => ({ ...prev, tags: e.target.value }));
              }}
            />
          </div>
        </div>

        <div className="flex justify-end space-x-2">
          <Button
            type="reset"
            onClicked={handleCancel}
            classList="button_gen_dark"
            id="cancelBtn"
            text={"Cancel"}
            tooltip="Cancel and discard unsaved changes"
          ></Button>
          {/* {isEdit && !isDuplicate && (
            <Button
              onClicked={async (e) => {
                e.preventDefault();
                setIsDuplicate(true);
              }}
              classList="button_gen"
              id="duplicateBtn"
              text={"Duplicate"}
            ></Button>
          )} */}
          <Button
            onClicked={() => {
              createNewTask();
            }}
            type="submit"
            classList="button_gen"
            id="createBtn"
            icon={
              <i className={`${isEdit ? "fas fa-save" : "far fa-plus"}`}></i>
            }
            text={isEdit ? "Save" : "Create"}
            tooltip={isEdit ? "Save changes to OJT Task List" : "Create new OJT Task List"}
          ></Button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";

import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorMessage from "@/components/ErrorMessage";
import DropDownButton from "@/components/DropDownButton";
import NotificationBar from "@/components/NotificationBar";
import OJTTimeSpentChart from "@/components/OJTTimeSpentChart";
import OJTCompletionChart from "@/components/OJTCompletionChart";
import { getOJTDashboard, downloadOJTDashboardReport } from "@/modules/report/api";
import { setBackNavigation } from "@/store/slices/global";
import { useDispatch } from "react-redux";

export default function OJTDetailPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();
  
  // Use unified authentication method detection
  const {
    authMethod,
    isAuthenticated,
    isLoading,
    error: authError,
    userInfo,
    isNextAuth,
    isWorkday,
    nextAuthSession,
    workdayAuth,
    workdayUserInfo,
    workdayRefreshSession
  } = useAuthMethod();
  
  const [ojtItem, setOjtItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [ojtTaskId, setOjtTaskId] = useState(null);
  const [isDummyData, setIsDummyData] = useState(false);
  const [taskDetailsSearchTerm, setTaskDetailsSearchTerm] = useState("");
  const [learnerAssignedSearchTerm, setLearnerAssignedSearchTerm] = useState("");
  const [notificationShow, setNotificationShow] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState("");
  const [isErrorNotification, setIsErrorNotification] = useState(false);
  const dispatch = useDispatch();

  const showNotification = useCallback((message, isError = false) => {
    if (!message) return;
    setNotificationMsg(message);
    setIsErrorNotification(isError);
    setNotificationShow(true);
  }, []);

  useEffect(() => {
    if (!notificationShow) return;
    const timer = setTimeout(() => {
      setNotificationShow(false);
      setNotificationMsg("");
      setIsErrorNotification(false);
    }, 5000);
    return () => clearTimeout(timer);
  }, [notificationShow]);

  useEffect(() => {
    dispatch(setBackNavigation({ 
      isBackEnable: true, 
      label: "Back  OJT Report"
    }));
    const fetchOJTDetails = async () => {
      try {
        setLoading(true);
        setError(null);

        const ojtId = params.id;
        console.log('=== OJT DETAIL PAGE DEBUG ===');
        console.log('Fetching OJT details for ID:', ojtId);
        console.log('Session available:', !!session?.accessToken);

        if (!session?.accessToken) {
          throw new Error('No authentication token available');
        }

        // Get date parameters from URL query params
        const startDate = searchParams?.get('startDate') || null;
        const endDate = searchParams?.get('endDate') || null;
        
        const dateParams = {};
        if (startDate) {
          dateParams.start_date = startDate;
        }
        if (endDate) {
          dateParams.end_date = endDate;
        }
        
        console.log('Date parameters:', dateParams);

        // Call the real OJT Dashboard API
        console.log('Calling getOJTDashboard API with tasklistId:', ojtId);
        const response = await getOJTDashboard(session, ojtId, dateParams);
        
        if (response.success) {
          console.log('=== OJT DASHBOARD API SUCCESS ===');
          console.log('OJT Dashboard response:', response.data);
          
          // Get the data from API response
          const apiData = response.data.data;
          
          // Check if data is empty or null
          if (!apiData || (!apiData.tasklist && !apiData.overall_kpis && !apiData.charts && !apiData.task_details && !apiData.learner_assigned)) {
            // No data found, show API message if available
            const apiMessage = response.data?.message || apiData?.message || 'No OJT data found.';
            console.log('No data found, showing API message:', apiMessage);
            setError(apiMessage);
            setOjtItem(null);
            setIsDummyData(false);
          } else {
            // Set the OJT item data from API response
            setOjtItem(apiData);
            setOjtTaskId(ojtId);
            setIsDummyData(false);
          }
        } else {
          console.log('=== OJT DASHBOARD API ERROR ===');
          console.log('API Error:', response.error);
          console.log('API Details:', response.details);
          
          // Check if it's a 404 error or if response indicates not found
          const is404 = response.status === 404 || 
                       response.details?.status === 404 || 
                       response.error?.includes('404') ||
                       response.error?.includes('not found') ||
                       response.error?.includes('Not Found') ||
                       response.error?.toLowerCase().includes('404');
          
          if (is404) {
            // DUMMY DATA COMMENTED OUT - Using actual API data only
            // console.log('404 Error detected - Using dummy data');
            // setIsDummyData(true);
            // setOjtTaskId(ojtId);
            // 
            // // Create dummy data structure matching the expected format
            // const dummyOjtItem = {
            //   id: ojtId,
            //   tasklist: {
            //     id: ojtId,
            //     title: "Sample OJT Task List",
            //     name: "Sample OJT Task List"
            //   },
            //   name: "Sample OJT Task List",
            //   title: "Sample OJT Task List",
            //   overall_kpis: {
            //     total_targeted_students: 150,
            //     average_completion_time_hours: 48.5,
            //     total_completed: 120,
            //     total_incomplete: 30
            //   },
            //   charts: {
            //     time_spent_per_task: [
            //       { task_name: "Task 1", average_time: 12.5 },
            //       { task_name: "Task 2", average_time: 15.3 },
            //       { task_name: "Task 3", average_time: 10.8 },
            //       { task_name: "Task 4", average_time: 9.9 }
            //     ],
            //     completion_rate_donut: {
            //       completed: 120,
            //       incomplete: 30
            //     }
            //   },
            //   task_details: [
            //     {
            //       id: 1,
            //       title: "Safety Protocol Training",
            //       task_lists_name: "Sample OJT Task List",
            //       completed: 120,
            //       incomplete: 30,
            //       accepted: 115,
            //       rejected: 5
            //     },
            //     {
            //       id: 2,
            //       title: "Equipment Operation",
            //       task_lists_name: "Sample OJT Task List",
            //       completed: 118,
            //       incomplete: 32,
            //       accepted: 112,
            //       rejected: 6
            //     },
            //     {
            //       id: 3,
            //       title: "Quality Control Procedures",
            //       task_lists_name: "Sample OJT Task List",
            //       completed: 110,
            //       incomplete: 40,
            //       accepted: 105,
            //       rejected: 5
            //     }
            //   ],
            //   learner_assigned: []
            // };
            // 
            // setOjtItem(dummyOjtItem);
            // setError(null); // Clear error since we're using dummy data
            // Show error for 404 instead of dummy data
            setError('OJT task list not found (404)');
            setIsDummyData(false);
          } else {
            // For other errors, show API message if available
            const apiMessage = response.data?.message || response.details?.message || response.error || 'Failed to load OJT dashboard data';
            setError(apiMessage);
            setIsDummyData(false);
          }
        }
      } catch (err) {
        console.error('Error fetching OJT details:', err);
        
        // Check if it's a 404 error
        const is404 = err.response?.status === 404 || 
                     err.message?.includes('404') ||
                     err.message?.includes('not found') ||
                     err.message?.includes('Not Found');
        
        if (is404) {
          // DUMMY DATA COMMENTED OUT - Using actual API data only
          // console.log('404 Error caught - Using dummy data');
          // setIsDummyData(true);
          // setOjtTaskId(params.id);
          // 
          // // Create dummy data structure matching the expected format
          // const dummyOjtItem = {
          //   id: params.id,
          //   tasklist: {
          //     id: params.id,
          //     title: "Sample OJT Task List",
          //     name: "Sample OJT Task List"
          //   },
          //   name: "Sample OJT Task List",
          //   title: "Sample OJT Task List",
          //   overall_kpis: {
          //     total_targeted_students: 150,
          //     average_completion_time_hours: 48.5,
          //     total_completed: 120,
          //     total_incomplete: 30
          //   },
          //   charts: {
          //     time_spent_per_task: [
          //       { task_name: "Task 1", average_time: 12.5 },
          //       { task_name: "Task 2", average_time: 15.3 },
          //       { task_name: "Task 3", average_time: 10.8 },
          //       { task_name: "Task 4", average_time: 9.9 }
          //     ],
          //     completion_rate_donut: {
          //       completed: 120,
          //       incomplete: 30
          //     }
          //   },
          //   task_details: [
          //     {
          //       id: 1,
          //       title: "Safety Protocol Training",
          //       task_lists_name: "Sample OJT Task List",
          //       completed: 120,
          //       incomplete: 30,
          //       accepted: 115,
          //       rejected: 5
          //     },
          //     {
          //       id: 2,
          //       title: "Equipment Operation",
          //       task_lists_name: "Sample OJT Task List",
          //       completed: 118,
          //       incomplete: 32,
          //       accepted: 112,
          //       rejected: 6
          //     },
          //     {
          //       id: 3,
          //       title: "Quality Control Procedures",
          //       task_lists_name: "Sample OJT Task List",
          //       completed: 110,
          //       incomplete: 40,
          //       accepted: 105,
          //       rejected: 5
          //     }
          //   ],
          //   learner_assigned: []
          // };
          // 
          // setOjtItem(dummyOjtItem);
          // setError(null); // Clear error since we're using dummy data
          // Show error for 404 instead of dummy data
          setError('OJT task list not found (404)');
          setIsDummyData(false);
        } else {
          // For other errors, show API message if available
          const apiMessage = err.response?.data?.message || err.message || 'Failed to load OJT details. Please try again.';
          setError(apiMessage);
          setIsDummyData(false);
        }
      } finally {
        setLoading(false);
      }
    };

    if (params.id && session?.accessToken) {
      fetchOJTDetails();
    }
  }, [params.id, session?.accessToken, searchParams]);

  const handleBackToOJTReports = () => {
    router.push('/dashboard/reports/ojt');
  };

  const handleInstructorTaskTracker = () => {
    // Navigate to instructor task tracker
    const tasklistId = ojtItem.tasklist?.id || ojtItem.id;
    const queryParams = new URLSearchParams();
    queryParams.set('ojtIds', ojtTaskId);
    const startDate = searchParams?.get('startDate');
    const endDate = searchParams?.get('endDate');
    if (startDate) {
      queryParams.set('startDate', startDate);
    }
    if (endDate) {
      queryParams.set('endDate', endDate);
    }
    console.log('Query parameters:', queryParams.toString());
    router.push(`/dashboard/reports/ojt-tracker/${ojtTaskId}?${queryParams.toString()}`);
  };

  const handleAddReportToSchedule = () => {
    // Navigate to email scheduler
    const tasklistId = ojtItem.tasklist?.id || ojtItem.id;
    const queryParams = new URLSearchParams();
    queryParams.set('ojtIds', ojtTaskId);
    
    // Add start and end date from URL params if available
    const startDate = searchParams?.get('startDate');
    const endDate = searchParams?.get('endDate');
    if (startDate) {
      queryParams.set('startDate', startDate);
    }
    if (endDate) {
      queryParams.set('endDate', endDate);
    }
    
    router.push(`/dashboard/reports/email-scheduler/ojt?${queryParams.toString()}`);
  };

  const handleExport = useCallback(async (format) => {
    if (!session?.accessToken) {
      showNotification('Unable to export: Missing authentication token.', true);
      return;
    }

    const tasklistId = ojtItem?.tasklist?.id || ojtItem?.id || params.id;
    if (!tasklistId) {
      showNotification('Unable to determine OJT tasklist to export.', true);
      return;
    }

    try {
      console.log('=== EXPORTING OJT TASKLIST REPORT ===');
      console.log('Tasklist ID:', tasklistId);
      console.log('Export format:', format);
      const startDate = searchParams?.get('startDate') || null;
      const endDate = searchParams?.get('endDate') || null;
      const dateParams = {};
      if (startDate) {
        dateParams.start_date = startDate;
      } else {
        dateParams.start_date = null;
      }
      if (endDate) {
        dateParams.end_date = endDate;
      } else {
        dateParams.end_date = null;
      }
      const dateParamsStr = JSON.stringify(dateParams);
      console.log('Date parameters (string):', dateParamsStr);
      const response = await downloadOJTDashboardReport(session, ojtTaskId, format, dateParamsStr);
      console.log('OJT export response:', response);

      if (response.success && response.data) {
        let mimeType = 'application/pdf';
        let fileExtension = 'pdf';

        switch (format.toLowerCase()) {
          case 'csv':
            mimeType = 'text/csv';
            fileExtension = 'csv';
            break;
          case 'xlsx':
            mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
            fileExtension = 'xlsx';
            break;
          case 'pdf':
          default:
            mimeType = 'application/pdf';
            fileExtension = 'pdf';
            break;
        }

        if (typeof window === 'undefined' || typeof document === 'undefined') {
          throw new Error('Browser APIs are not available. This function must be called from the client side.');
        }
        
        const blob = new Blob([response.data], { type: mimeType });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `ojt-tasklist-${tasklistId}-report.${fileExtension}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);

        showNotification(`OJT tasklist report exported as ${format.toUpperCase()}.`, false);
      } else {
        const apiErrorMessage = response.details?.message || response.details?.error || response.error;
        showNotification(apiErrorMessage || 'Failed to export OJT tasklist report. Please try again.', true);
      }
    } catch (err) {
      console.error('Error exporting OJT tasklist report:', err);
      const apiMessage = err.response?.data?.message || err.response?.data?.error || err.message;
      showNotification(apiMessage || 'An error occurred while exporting the report.', true);
    }
  }, [session?.accessToken, ojtItem, params.id, showNotification]);

  // Filter task details based on search term
  const filteredTaskDetails = ojtItem?.task_details?.filter((task) => {
    if (!taskDetailsSearchTerm.trim()) return true;
    
    const searchLower = taskDetailsSearchTerm.toLowerCase();
    return (
      task.id?.toString().toLowerCase().includes(searchLower) ||
      task.title?.toLowerCase().includes(searchLower) ||
      task.task_lists_name?.toLowerCase().includes(searchLower) ||
      task.customid?.toLowerCase().includes(searchLower)
    );
  }) || [];

  // Filter learner assigned based on search term
  const filteredLearnerAssigned = ojtItem?.learner_assigned?.filter((learner) => {
    if (!learnerAssignedSearchTerm.trim()) return true;
    
    const searchLower = learnerAssignedSearchTerm.toLowerCase();
    const learnerName = learner.learner_name || learner.name || '';
    const taskListsName = learner.task_lists_name || '';
    const assignDate = learner.assign_date || learner.assignDate || '';
    const startDate = learner.start_date || learner.startDate || '';
    const endDate = learner.end_date || learner.endDate || '';
    const learnerStatus = learner.status || learner.learnerStatus || '';
    const instructorStatus = learner.evaluation || learner.instructorStatus || '';
    
    return (
      learner.id?.toString().toLowerCase().includes(searchLower) ||
      learnerName.toLowerCase().includes(searchLower) ||
      taskListsName.toLowerCase().includes(searchLower) ||
      assignDate.toLowerCase().includes(searchLower) ||
      startDate.toLowerCase().includes(searchLower) ||
      endDate.toLowerCase().includes(searchLower) ||
      learnerStatus.toLowerCase().includes(searchLower) ||
      instructorStatus.toLowerCase().includes(searchLower)
    );
  }) || [];

  // Show loading while checking authentication
  if (isLoading || status === "loading" || loading) {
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
  if (!isAuthenticated || (!session && !userInfo)) {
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

  // Show error if there's an error (no dummy data fallback)
  if (error) {
    return (
      <div className="p-6 bg-gray-50 min-h-screen flex items-center justify-center">
        <div className="text-center">
          {/* <div className="text-red-500 text-2xl font-semibold mb-4">Error loading OJT data</div> */}
          <div className="text-red-600 text-lg mb-6 font-medium">{error || 'Failed to load OJT dashboard data'}</div>
          <button
            onClick={handleBackToOJTReports}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Back to OJT Reports
          </button>
        </div>
      </div>
    );
  }

  if (!ojtItem) {
    return (
      <div className="p-6 bg-gray-50 min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-gray-400 text-6xl mb-4">❌</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">OJT Task List Not Found</h3>
          <p className="text-gray-500 mb-4">The requested OJT task list could not be found.</p>
          <button
            onClick={handleBackToOJTReports}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Back to OJT Reports
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 bg-gray-50 " style={{ overflowY: "auto" , height: "calc(100vh - 100px)", paddingRight: "10px"}}>
      <div className=" mx-auto pr-6 pl-6">
        {notificationShow && (
          <NotificationBar
            text={notificationMsg}
            bgColor={isErrorNotification ? "red" : "green"}
            onclicked={() => {
              setNotificationShow(false);
              setNotificationMsg("");
              setIsErrorNotification(false);
            }}
          />
        )}
        {/* Dummy Data Notice - COMMENTED OUT - Using actual API data only */}
        {/* {isDummyData && (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-6 rounded">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-yellow-700 font-medium">
                  <strong>Note:</strong> This is dummy data. The OJT task list with ID "{ojtTaskId || params.id}" was not found (404 error). The data displayed below is for demonstration purposes only.
                </p>
              </div>
            </div>
          </div>
        )} */}
        
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div className="flex flex-wrap gap-2 items-center space-x-4">
            <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium">
              {ojtItem.tasklist?.id || ojtItem.id}
            </span>
            <div>
              <h1 className="text-xl font-bold text-gray-800 truncate max-w-xs" title={ojtItem.tasklist?.title || ojtItem.name || ojtItem.title}>
                {ojtItem.tasklist?.title || ojtItem.name || ojtItem.title}
              </h1>
              {/* {ojtItem.tasklist?.description && (
                <p className="text-gray-600 mt-1 truncate max-w-md" title={ojtItem.tasklist.description}>
                  {ojtItem.tasklist.description}
                </p>
              )} */}
              {/* {ojtItem.instructor && (
                <p className="text-sm text-gray-500 mt-1 truncate max-w-md" title={`Instructor: ${ojtItem.instructor.name} (${ojtItem.instructor.email})`}>
                  Instructor: {ojtItem.instructor.name} ({ojtItem.instructor.email})
                </p>
              )} */}
              {/* {ojtItem.tasklist?.status && (
                <div className="flex items-center mt-2">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    ojtItem.tasklist.status === 'active' 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    Status: {ojtItem.tasklist.status}
                  </span>
                  {ojtItem.tasklist.publish_status && (
                    <span className={`px-2 py-1 rounded text-xs font-medium ml-2 ${
                      ojtItem.tasklist.publish_status === 'published' 
                        ? 'bg-blue-100 text-blue-800' 
                        : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {ojtItem.tasklist.publish_status}
                    </span>
                  )}
                </div>
              )} */}
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <button
              onClick={handleInstructorTaskTracker}
              className="button_gen flex items-center"
              style={{backgroundColor: "#00847E"}}
              title="View instructor task tracker for this OJT task list"
            >
              <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              Instructor Task Tracker
              <svg className="h-4 w-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            
            <button
              onClick={handleAddReportToSchedule}
              className="button_gen"
              title="Schedule this OJT report to be sent via email"
            >
              Add Report to Schedule
            </button>
            
            <DropDownButton
              buttonText={"Export"}
              menu={["PDF", "CSV", "XLSX"]}
              onClickMenu={(value) => {
                console.log("Export clicked", value);
                handleExport(value);
              }}
            />
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <div className="text-4xl font-bold mb-2" style={{ color: "#00847E" }}>
              {ojtItem.overall_kpis?.total_targeted_students || 0}
            </div>
            <div className="text-gray-600 font-medium">Total Targeted Students</div>
          </div>
          
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <div className="text-4xl font-bold mb-2" style={{ color: "#3685C0" }}>
              {ojtItem.overall_kpis?.average_completion_time_hours ? `${ojtItem.overall_kpis.average_completion_time_hours} hrs` : '0 hrs'}
            </div>
            <div className="text-gray-600 font-medium">Avg. Completion Time</div>
          </div>
          
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <div className="text-4xl font-bold mb-2" style={{ color: "#00847E" }}>
              {ojtItem.overall_kpis?.total_completed || 0}
            </div>
            <div className="text-gray-600 font-medium">Total Completed</div>
          </div>
          
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <div className="text-4xl font-bold mb-2" style={{ color: "#E66300" }}>
              {ojtItem.overall_kpis?.total_incomplete || 0}
            </div>
            <div className="text-gray-600 font-medium">Total Incomplete</div>
          </div>
        </div>

        {/* Charts Section */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            {/* <h2 className="text-xl font-semibold text-gray-800">OJT Analytics</h2> */}
            {/* {ojtItem.charts && (
              <span className="text-sm text-green-600 bg-green-100 px-3 py-1 rounded-full">
                <i className="fas fa-check-circle mr-1"></i>
                Live Data
              </span>
            )} */}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              {/* <h3 className="text-lg font-semibold mb-4 text-gray-800">Time Spent Per Task</h3> */}
              {ojtItem.charts?.time_spent_per_task ? (
                <OJTTimeSpentChart 
                  data={ojtItem.charts.time_spent_per_task} 
                />
              ) : (
                <div className="bg-gray-50 rounded-lg p-8 text-center">
                  <i className="fas fa-chart-line text-gray-400 text-4xl mb-4"></i>
                  <p className="text-gray-500">No time spent data available</p>
                </div>
              )}
            </div>
            
            <div>
              {/* <h3 className="text-lg font-semibold mb-4 text-gray-800">Completion Rate</h3> */}
              {ojtItem.charts?.completion_rate_donut ? (
                <OJTCompletionChart 
                  completed={ojtItem.overall_kpis?.total_completed || 0}
                  incomplete={ojtItem.overall_kpis?.total_incomplete || 0}
                  chartData={ojtItem.charts.completion_rate_donut}
                />
              ) : (
                <div className="bg-gray-50 rounded-lg p-8 text-center">
                  <i className="fas fa-chart-pie text-gray-400 text-4xl mb-4"></i>
                  <p className="text-gray-500">No completion data available</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Task Details Section */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-800">Task Details</h2>
            <div className="relative">
              <input
                type="text"
                placeholder="Search"
                value={taskDetailsSearchTerm}
                onChange={(e) => setTaskDetailsSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <svg className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-medium text-gray-700">ID</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Title</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Task Lists Name</th>
                  <th className="text-right py-3 px-4 font-medium text-gray-700">Learner Complete</th>
                  <th className="text-right py-3 px-4 font-medium text-gray-700">Learner Incomplete</th>
                  <th className="text-right py-3 px-4 font-medium text-gray-700">Instructor Complete</th>
                  <th className="text-right py-3 px-4 font-medium text-gray-700">Instructor Incomplete</th>
                </tr>
              </thead>
              <tbody>
                {filteredTaskDetails.length > 0 ? (
                  filteredTaskDetails.map((task, index) => (
                      <tr key={`task-${task.id || 'unknown'}-${index}`} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 text-gray-800" title={String(task.id || '')}>{task.id}</td>
                      <td className="py-3 px-4 text-gray-800 truncate max-w-xs" title={task.title || ''}>{task.title}</td>
                      <td className="py-3 px-4 text-gray-800 truncate max-w-xs" title={task.task_lists_name || ''}>{task.task_lists_name}</td>
                      <td className="py-3 px-4 text-right text-gray-800" title={String(task.completed || 0)}>{task.completed}</td>
                      <td className="py-3 px-4 text-right text-gray-800" title={String(task.incomplete || 0)}>{task.incomplete}</td>
                      <td className="py-3 px-4 text-right text-gray-800" title={String(task.accepted || 0)}>{task.accepted}</td>
                      <td className="py-3 px-4 text-right text-gray-800" title={String(task.rejected || 0)}>{task.rejected}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="py-8 px-4 text-center text-gray-500">
                      {taskDetailsSearchTerm ? "No tasks found matching your search." : "No task details available."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Learner Assigned Section */}
        <div className="bg-white rounded-lg shadow-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-800">Learner Assigned</h2>
            <div className="relative">
              <input
                type="text"
                placeholder="Search"
                value={learnerAssignedSearchTerm}
                onChange={(e) => setLearnerAssignedSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <svg className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-medium text-gray-700">ID</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Learner Name</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Task Lists Name</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Assign Date</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Start Date</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">End Date</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Learner Status</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Instructor Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredLearnerAssigned.length > 0 ? (
                  filteredLearnerAssigned.map((learner, index) => {
                    // Map API field names to display values
                    const learnerName = learner.learner_name || learner.name || '';
                    const assignDate = learner.assign_date || learner.assignDate || '';
                    const startDate = learner.start_date || learner.startDate || '';
                    const endDate = learner.end_date || learner.endDate || '-';
                    const learnerStatus = learner.status || learner.learnerStatus || '';
                    const instructorStatus = learner.evaluation || learner.instructorStatus || '';
                    
                    return (
                      <tr key={`learner-${learner.id || 'unknown'}-${index}`} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-3 px-4 text-gray-800" title={String(learner.id || '')}>{learner.id}</td>
                        <td className="py-3 px-4">
                          {learnerName ? (
                            <button
                              onClick={() => {
                                const startDate = searchParams?.get('startDate') || '';
                                const endDate = searchParams?.get('endDate') || '';
                                
                                // Encode param as a query string, NOT an object string
                                let paramString = '';
                                if (startDate || endDate) {
                                  const params = [];
                                  if (startDate) params.push(`start_date=${encodeURIComponent(startDate)}`);
                                  if (endDate) params.push(`end_date=${encodeURIComponent(endDate)}`);
                                  paramString = params.join('&');
                                }
                                
                                router.push(
                                  `/dashboard/reports/learner/${learner.id}/ojt/${ojtTaskId || ojtItem.id}?title=${encodeURIComponent(ojtItem.tasklist?.title || ojtItem.name || ojtItem.title)}&source=ojt&param=${encodeURIComponent(paramString)}`
                                );
                              }}
                              className="text-blue-600 hover:text-blue-800 hover:underline font-medium truncate max-w-xs block"
                              title={learnerName || "View learner details"}
                            >
                              {learnerName}
                            </button>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-gray-800 truncate max-w-xs" title={learner.task_lists_name || ojtItem.tasklist?.title || ojtItem.name || ojtItem.title || ''}>{learner.task_lists_name || ojtItem.tasklist?.title || ojtItem.name || ojtItem.title}</td>
                        <td className="py-3 px-4 text-gray-800" title={assignDate || ''}>{assignDate || '-'}</td>
                        <td className="py-3 px-4 text-gray-800" title={startDate || ''}>{startDate || '-'}</td>
                        <td className="py-3 px-4 text-gray-800" title={endDate === '-' ? '' : endDate}>{endDate === '-' ? '-' : endDate}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            learnerStatus === 'Completed' || learnerStatus === 'completed'
                              ? 'bg-green-100 text-green-800' 
                              : learnerStatus === 'In Progress' || learnerStatus === 'In progress' || learnerStatus === 'in progress'
                              ? 'bg-orange-100 text-orange-800'
                              : learnerStatus
                              ? 'bg-gray-100 text-gray-800'
                              : 'bg-gray-100 text-gray-400'
                          }`}>
                            {learnerStatus || '-'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            instructorStatus === 'Completed' || instructorStatus === 'Accepted' || instructorStatus === 'completed' || instructorStatus === 'accepted'
                              ? 'bg-green-100 text-green-800' 
                              : instructorStatus === 'Pending' || instructorStatus === 'In Progress' || instructorStatus === 'In progress' || instructorStatus === 'pending'
                              ? 'bg-orange-100 text-orange-800'
                              : instructorStatus
                              ? 'bg-gray-100 text-gray-800'
                              : 'bg-gray-100 text-gray-400'
                          }`}>
                            {instructorStatus || '-'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="8" className="py-8 px-4 text-center text-gray-500">
                      {learnerAssignedSearchTerm ? "No learners found matching your search." : "No learners assigned."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

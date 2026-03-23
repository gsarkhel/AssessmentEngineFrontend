"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";

import { setBackNavigation } from "@/store/slices/global";
import { useDispatch } from "react-redux";
import LoadingSpinner from "@/components/LoadingSpinner";
import Button from "@/components/Button";
import DropDownButton from "@/components/DropDownButton";
import NotificationBar from "@/components/NotificationBar";
import TableWithFilters from "@/app/dashboard/components/TableWithFilters";
import { getOJTLearnerDashboard, downloadLearnerOJTReport } from "@/modules/report/api";

export default function LearnerOJTDetailPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();
  const dispatch = useDispatch();
  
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
  
  const learnerId = params.id;
  const ojtTaskId = params.ojtTaskId;
  const ojtTaskTitle = searchParams?.get('title') || 'OJT Task';
  const source = searchParams?.get('source') || 'ojt'; // 'ojt' or 'learner'
  
  const [ojtData, setOjtData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredTasks, setFilteredTasks] = useState([]);
  const [notificationShow, setNotificationShow] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState("");
  const [isErrorNotification, setIsErrorNotification] = useState(false);

  // DUMMY DATA FUNCTION COMMENTED OUT - Using actual API data only
  // const getDummyOJTData = () => {
  //   return {
  //     learner_overview: {
  //       profile: {
  //         id: learnerId,
  //         name: "John Doe",
  //         user_id: "STU0001",
  //         joined_date: "Jan 15, 2023",
  //         email: "john.doe@example.com"
  //       },
  //       ojt_metrics: {
  //         completion_rate: "85%",
  //         average_score: "78/100",
  //         ojt_taken: 4
  //       },
  //       assessment_metrics: {
  //         completion_rate: "78%",
  //         average_score: "72/100",
  //         assessments_taken: 12
  //       }
  //     },
  //     current_ojt_details: {
  //       id: `OJTT${String(ojtTaskId).padStart(4, '0')}`,
  //       title: ojtTaskTitle || "Sample OJT Task",
  //       assigned_date: "2025-01-15",
  //       start_date: "2025-01-16",
  //       end_date: "2025-02-15",
  //       total_tasks: 4,
  //       completed_tasks: 4,
  //       status: "Completed",
  //       instructor_name: "Jane Smith",
  //       instructor_email: "jane.smith@example.com"
  //     },
  //     ojt_tasks: [
  //       {
  //         id: 1,
  //         customid: "OJTT0001",
  //         title: "OLT Prerequisites & Review",
  //         description: "Review the Managing Usage module of the Inventory Management course.",
  //         learner_status: "Completed",
  //         instructor_status: "Approved",
  //         completion_date: "2025-01-20",
  //         time_spent: "2 hours"
  //       },
  //       {
  //         id: 2,
  //         customid: "OJTT0002",
  //         title: "Gather Reference Documents",
  //         description: "Gather the following documents: PSM_InvMgmt_Applying Material Usage in Oracle",
  //         learner_status: "Completed",
  //         instructor_status: "Approved",
  //         completion_date: "2025-01-22",
  //         time_spent: "1 hour"
  //       },
  //       {
  //         id: 3,
  //         customid: "OJTT0003",
  //         title: "Review Reference Documents",
  //         description: "Read the following: PSM_InvMgmt_Applying Material Usage in Oracle",
  //         learner_status: "Completed",
  //         instructor_status: "Approved",
  //         completion_date: "2025-01-25",
  //         time_spent: "3 hours"
  //       },
  //       {
  //         id: 4,
  //         customid: "OJTT0004",
  //         title: "Safety",
  //         description: "Follow all safety guidelines, including the use of the required Personal Protective Equipment (PPE): - Hard hat - Safety/steel-toed shoes or boots - Safety glasses or protective eyewear - Hearing protection - Protective gloves",
  //         learner_status: "Completed",
  //         instructor_status: "Approved",
  //         completion_date: "2025-01-28",
  //         time_spent: "1 hour"
  //       }
  //     ],
  //     ojt_task_list_overview: [
  //       {
  //         id: "OJTTL0001",
  //          title: "OJT Task Lists A",
  //          assigned_date: "2024-07-15",
  //          training_start_date: "2024-07-15",
  //          training_end_date: "2024-07-15",
  //          instructor_completed_tasks: 2,
  //          instructor_in_progress_tasks: 12,
  //          instructor_status: "Completed"
  //       },
  //       {
  //         id: "OJTTL0002",
  //          title: "OJT Task Lists B",
  //          assigned_date: "2024-07-15",
  //          training_start_date: "2024-07-15",
  //          training_end_date: "2024-07-15",
  //          instructor_completed_tasks: null,
  //          instructor_in_progress_tasks: null,
  //          instructor_status: "In Progress"
  //       },
  //       {
  //         id: "OJTTL0003",
  //          title: "OJT Task Lists C",
  //          assigned_date: "2024-07-15",
  //          training_start_date: "2024-07-15",
  //          training_end_date: "2024-07-15",
  //          instructor_completed_tasks: 0,
  //          instructor_in_progress_tasks: 20,
  //          instructor_status: "Completed"
  //        },
  //        {
  //          id: "OJTTL0004",
  //          title: "OJT Task Lists D",
  //          assigned_date: "2024-07-15",
  //          training_start_date: "2024-07-15",
  //          training_end_date: "2024-07-15",
  //          instructor_completed_tasks: 3,
  //          instructor_in_progress_tasks: 16,
  //          instructor_status: "Completed"
  //        },
  //        {
  //          id: "OJTTL0005",
  //          title: "OJT Task Lists E",
  //          assigned_date: "2024-07-15",
  //          training_start_date: "2024-07-15",
  //          training_end_date: "2024-07-15",
  //          instructor_completed_tasks: 1,
  //          instructor_in_progress_tasks: 8,
  //          instructor_status: "Completed"
  //       }
  //     ],
  //     assessment_performance_overview: [
  //       {
  //         id: "ASM0001",
  //          title: "Assessment Alpha",
  //          attempts_made: "1/2",
  //          attempt_date: "2024-07-15",
  //          score_achieved: 85,
  //          status: "Pass"
  //       },
  //       {
  //         id: "ASM0002",
  //          title: "Assessment B",
  //          attempts_made: "1/2",
  //          attempt_date: "2024-07-15",
  //          score_achieved: 85,
  //          status: "Pass"
  //       },
  //       {
  //         id: "ASM0003",
  //          title: "Assessment C",
  //          attempts_made: "2/2",
  //          attempt_date: "2024-07-15",
  //          score_achieved: 85,
  //          status: "Pass"
  //        },
  //        {
  //          id: "ASM0004",
  //          title: "Assessment D",
  //         attempts_made: "1/3",
  //          attempt_date: "2024-07-15",
  //          score_achieved: 85,
  //          status: "Pass"
  //        },
  //        {
  //          id: "ASM0005",
  //          title: "Assessment E",
  //          attempts_made: "2/3",
  //          attempt_date: "2024-07-15",
  //          score_achieved: 85,
  //          status: "Pass"
  //       }
  //     ],
  //     performance_summary: {
  //       completion_rate: 100,
  //       tasks_completed: 4,
  //       total_tasks: 4,
  //       time_taken: "7 hours",
  //       status: "completed"
  //     }
    // };
  // };

  // Notification helper
  const showNotification = useCallback((message, isError = false) => {
    if (!message) return;
    setNotificationMsg(message);
    setIsErrorNotification(isError);
    setNotificationShow(true);
  }, []);

  // Auto-hide notification after 5 seconds
  useEffect(() => {
    if (notificationShow) {
      const timer = setTimeout(() => {
        setNotificationShow(false);
        setNotificationMsg("");
        setIsErrorNotification(false);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [notificationShow]);

  // Fetch OJT data
  const fetchOJTData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (!session?.accessToken) {
        throw new Error('No authentication token available');
      }

      console.log('Fetching learner OJT data for:', { learnerId, ojtTaskId, source });
      // Call the OJT learner dashboard API
      console.log('Using getOJTLearnerDashboard API');
      
      // Support legacy "param" query containing encoded start_date/end_date
      let startDate = searchParams?.get('startDate');
      let endDate = searchParams?.get('endDate');
      const paramString = searchParams?.get('param');

      // Try to parse param for date range if provided (priority)
      if (paramString && (!startDate || !endDate)) {
        try {
          // Format: "start_date=2025-07-10&end_date=2026-01-07"
          const paramPairs = decodeURIComponent(paramString)
            .split('&')
            .map(part => part.split('='));

          const paramObj = {};
          for (const [key, val] of paramPairs) {
            if (key) paramObj[key] = val;
          }
          // Use these if not already supplied directly
          if (!startDate && paramObj.start_date) startDate = paramObj.start_date;
          if (!endDate && paramObj.end_date) endDate = paramObj.end_date;
        } catch (err) {
          console.error('Failed to parse param:', err);
        }
      }

      const dateParams = {};
      if (startDate) {
        dateParams.start_date = startDate;
      }
      if (endDate) {
        dateParams.end_date = endDate;
      }

      console.log('Date parameters:', dateParams);
      
      const response = await getOJTLearnerDashboard(session, ojtTaskId, learnerId, dateParams);
      
      if (response.success) {
        console.log('Full API response:', response);
        console.log('Response data:', response.data);
        console.log('Nested data:', response.data?.data);
        
        // The API response structure from the backend is: { message: "...", data: { ... } }
        // But the API function returns: { success: true, data: res.data }
        // So response.data is the backend response: { message: "...", data: { ... } }
        // We need to access response.data.data
        const apiData = response.data.data;
        console.log('Setting OJT data to:', apiData);
        
        // Check if API data exists and has content, otherwise use dummy data
        if (apiData && (apiData.ojt_tasks?.length > 0 || apiData.task_details?.length > 0 || apiData.current_ojt_details || apiData.learner_overview)) {
          setOjtData(apiData);
          
          // Initialize filtered tasks with all tasks
          const initialTasks = apiData?.task_details ?? apiData?.ojt_tasks ?? [];
          setFilteredTasks(initialTasks);
        } else {
          console.log('No data from API');
          // No data found, show API message if available
          const errorMsg = response.data?.message || apiData?.message || 'No OJT data found for this learner and tasklist.';
          showNotification(errorMsg, true);
          setOjtData(null);
          setFilteredTasks([]);
        }
      } else {
        console.log('API failed');
        const errorMsg = response.error || response.data?.message || 'Failed to load learner OJT data.';
        showNotification(errorMsg, true);
        setOjtData(null);
        setFilteredTasks([]);
      }
    } catch (err) {
      console.error('Error fetching learner OJT data:', err);
      const errorMsg = err.response?.data?.message || err.message || 'An error occurred while loading learner OJT data.';
      showNotification(errorMsg, true);
      setOjtData(null);
      setFilteredTasks([]);
    } finally {
      setLoading(false);
    }
  }, [learnerId, ojtTaskId, session?.accessToken, source, showNotification]);

  useEffect(() => {
    dispatch(setBackNavigation({ 
      isBackEnable: true, 
      label: source === 'ojt' ? "OJT Report" : "Learner Performance Report",
      backUrl: source === 'ojt' 
        ? `/dashboard/reports/ojt/${ojtTaskId}` 
        : `/dashboard/reports/learner/${learnerId}`
    }));

    if (learnerId && ojtTaskId && session?.accessToken) {
      fetchOJTData();
    }
  }, [learnerId, ojtTaskId, session?.accessToken, dispatch, source, fetchOJTData]);

  // Handle search functionality
  const tasks = useMemo(() => {
    return ojtData?.task_details ?? ojtData?.ojt_tasks ?? [];
  }, [ojtData]);

  useEffect(() => {
    if (!tasks?.length) {
      setFilteredTasks([]);
      return;
    }

    if (!searchTerm.trim()) {
      setFilteredTasks(tasks);
      return;
    }

    const normalizedSearch = searchTerm.toLowerCase();

    const filtered = tasks.filter(task =>
      task.title?.toLowerCase().includes(normalizedSearch) ||
      task.customid?.toLowerCase().includes(normalizedSearch) ||
      task.description?.toLowerCase().includes(normalizedSearch) ||
      task.id?.toString().toLowerCase().includes(normalizedSearch) ||
      task.task_lists_name?.toLowerCase().includes(normalizedSearch)
    );

    setFilteredTasks(filtered);
  }, [tasks, searchTerm]);

  const handleSearch = useCallback((searchValue) => {
    setSearchTerm(searchValue);
  }, []);

  // Handle back to reports
  const handleBackToReports = useCallback(() => {
    if (source === 'ojt') {
      router.push(`/dashboard/reports/ojt/${ojtTaskId}`);
    } else {
      router.push(`/dashboard/reports/learner/${learnerId}`);
    }
  }, [router, source, ojtTaskId, learnerId]);

  // Get today's date in YYYY-MM-DD format
  const getTodayDate = useCallback(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Reset time to avoid timezone issues
    return today.toISOString().split('T')[0];
  }, []);

  // Handle add report to schedule
  const handleAddReportToSchedule = useCallback(() => {
    const queryParams = new URLSearchParams();
    queryParams.set('learnerId', learnerId);
    queryParams.set('ojtTaskId', ojtTaskId);
    
    // Get start and end date from URL params first
    let startDate = searchParams?.get('startDate');
    let endDate = searchParams?.get('endDate');
    
    // If dates not in URL params, try to get from OJT data
    if (!startDate || !endDate) {
      if (!startDate && ojtData?.current_ojt_details?.start_date) {
        startDate = ojtData.current_ojt_details.start_date;
      } else if (!startDate && ojtData?.current_ojt_details?.assigned_date) {
        startDate = ojtData.current_ojt_details.assigned_date;
      }
      
      if (!endDate && ojtData?.current_ojt_details?.end_date) {
        endDate = ojtData.current_ojt_details.end_date;
      } else if (!endDate) {
        // Use current date as fallback for end date
        endDate = getTodayDate();
      }
    }
    
    // Always set dates if we have them
    if (startDate) {
      queryParams.set('startDate', startDate);
    }
    if (endDate) {
      queryParams.set('endDate', endDate);
    }
    
    const url = `/dashboard/reports/email-scheduler/learner-ojt${queryParams.toString() ? '?' + queryParams.toString() : ''}`;
    router.push(url);
  }, [router, learnerId, ojtTaskId, searchParams, ojtData, getTodayDate]);

  // Handle export functionality
  const handleExport = useCallback(async (format) => {
    if (!session?.accessToken || !ojtTaskId || !learnerId) {
      showNotification('Unable to export: Missing authentication or required parameters.', true);
      return;
    }
    
    try {
      console.log('=== EXPORTING LEARNER OJT REPORT ===');
      console.log('OJT Task ID:', ojtTaskId);
      console.log('Learner ID:', learnerId);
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
      const response = await downloadLearnerOJTReport(session, ojtTaskId, learnerId, format, dateParamsStr);
      console.log('Export API response:', response);
      
      if (response.success && response.data) {
        // Create blob and download
        let mimeType, fileExtension;
        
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
        link.download = `learner-${learnerId}-ojt-${ojtTaskId}-report.${fileExtension}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        
        console.log(`Learner OJT report downloaded successfully as ${format}`);
        showNotification(`Learner OJT report exported as ${format.toUpperCase()}.`, false);
      } else {
        console.error('Failed to export learner OJT report:', response.error);
        console.error('Response details:', response.details);
        console.error('Response status:', response.status);
        const errorMessage = response.details?.message || response.error || 'Failed to export learner OJT report. Please try again.';
        showNotification(errorMessage, true);
      }
    } catch (err) {
      console.error('Error exporting learner OJT report:', err);
      console.error('Error details:', err.response?.data);
      console.error('Error status:', err.response?.status);
      const apiMessage = err.response?.data?.message || err.response?.data?.error || err.message || 'An error occurred while exporting the report.';
      showNotification(apiMessage, true);
    }
  }, [session?.accessToken, learnerId, ojtTaskId, showNotification]);

  if (loading) {
    
  // Show loading while checking authentication
  if (isLoading || status === "loading") {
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

  return (
      <div className="p-6 bg-gray-50 min-h-screen">
        <div className=" mx-auto pr-6 pl-6">
          <LoadingSpinner message="Loading OJT details..." />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-gray-50 min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-2xl font-semibold mb-4">Error loading OJT data</div>
          <div className="text-red-600 text-lg mb-6 font-medium">{error}</div>
          <button
            onClick={() => {
              if (source === 'ojt') {
                router.push(`/dashboard/reports/ojt/${ojtTaskId}`);
              } else {
                router.push(`/dashboard/reports/learner/${learnerId}`);
              }
            }}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Back to {source === 'ojt' ? 'OJT Report' : 'Learner Report'}
          </button>
        </div>
      </div>
    );
  }

  if (!ojtData) {
    return (
      <div className="p-6 bg-gray-50 min-h-screen">
        <div className="mx-auto pr-6 pl-6">
          <div className="text-center py-12">
            <div className="text-gray-400 text-6xl mb-4">❌</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">OJT Task Not Found</h3>
            <p className="text-gray-500 mb-4">The requested OJT task could not be found.</p>
            <button
              onClick={() => router.back()}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Back to Learner Report
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 bg-gray-50  " style={{ overflowY: "auto" , height: "calc(100vh - 100px)", paddingRight: "10px"}}>
      <div className="mx-auto pr-6 pl-6">
        {/* Notification Bar */}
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

        {/* Back Button and Action Buttons */}
        <div className="mb-4 flex items-center justify-between">
          {/* <button
            onClick={handleBackToReports}
            className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 text-sm font-medium"
          >
            ← Back to {source === 'ojt' ? 'OJT Report' : 'Learner Report'}
          </button> */}
          
          
        </div>

        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xl font-bold text-gray-800 mb-2">Learner Performance Report</p>
            <p className="text-gray-600">Comprehensive overview of learner performance metrics.</p>
          </div>
          {ojtData && (
            <div className="flex gap-2 mt-4 sm:mt-0 sm:ml-4">
            <button
              onClick={handleAddReportToSchedule}
              className="button_gen"
              title="Schedule this learner OJT report to be sent via email"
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
          )}
        </div>

        {/* Learner Overview */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Learner Overview</h2>
          <div className="flex gap-6">
            {/* Left Section - Profile (flex: 1) */}
            <div className="flex-1 flex items-center space-x-4">
              <div className="w-16 h-16 bg-gray-300 rounded-full flex items-center justify-center">
                <svg className="w-8 h-8 text-gray-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold mb-1" style={{ color: '#222' }}>{ojtData?.learner_overview?.profile?.name || 'John Doe'}</h3>
                <p className="text-sm mb-1" style={{ color: '#666' }}><strong>User ID:</strong> {ojtData?.learner_overview?.profile?.user_id || 'STU0001'}</p>
                <p className="text-sm" style={{ color: '#666' }}><strong>Joined:</strong> {ojtData?.learner_overview?.profile?.joined_date || 'Jan 15, 2023'}</p>
              </div>
            </div>

            {/* Right Section - Stats (flex: 3) */}
            <div className="flex-[3] border-l border-gray-200 pl-6">
              {/* OJT Section - Row 1 */}
              <div className="mb-6">
                {/* OJT Button and Metrics in One Row */}
                <div className="flex items-stretch gap-0">
                <div className="relative flex items-center text-white font-bold text-xs px-4 py-1.5 rounded-l-md 
    after:content-[''] after:absolute after:top-1/2 after:-right-2 after:-translate-y-1/2
    after:border-t-[8px] after:border-b-[8px] after:border-l-[8px] after:border-t-transparent after:border-b-transparent after:border-l-teal-700"
    style={{ backgroundColor: '#00847E', minWidth: "100px", maxHeight: "36px", marginRight: "20px" }}>
                  OJT
                </div>
                  
                  {/* OJT Metrics with Dividers */}
                  <div className="flex flex-col justify-center items-start text-left px-4 py-3 border-l border-gray-200 flex-1">
                    <span className="text-sm mb-1" style={{ color: '#888' }}>Completion Rate</span>
                    <span className="font-semibold text-lg" style={{ color: '#3685C0' }}>{ojtData?.learner_overview?.ojt_metrics?.completion_rate }</span>
                  </div>
                  {/* <div className="flex flex-col justify-center items-start text-left px-4 py-3 border-l border-gray-200 flex-1">
                    <span className="text-sm mb-1" style={{ color: '#888' }}>Average Score</span>
                    <span className="font-semibold text-lg" style={{ color: '#3685C0' }}>{ojtData?.learner_overview?.ojt_metrics?.average_score }</span>
                  </div> */}
                  <div className="flex flex-col justify-center items-start text-left px-4 py-3 border-l border-gray-200 flex-1">
                    <span className="text-sm mb-1" style={{ color: '#888' }}>OJT Taken</span>
                    <span className="font-semibold text-lg" style={{ color: '#3685C0' }}>{ojtData?.learner_overview?.ojt_metrics?.ojt_taken }</span>
                  </div>
                </div>
              </div>

            
            </div>
          </div>
        </div>

        {/* OJT Overview Card */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
        {/* OJT Header Card */}
<div className="bg-blue-50 border border-blue-100 rounded-lg p-4 mb-6">
  {/* Top Row - Title and Approved Tasks */}
  <div className="flex items-center justify-between mb-4">
    {/* Left Side - ID and Title */}
    <div className="flex items-center gap-3">
      <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-xs font-medium">
                {ojtData?.current_ojt_details?.custom_id || ojtData?.current_ojt_details?.id || `OJTT${String(ojtTaskId).padStart(4, '0')}`}
              </span>
      <h2 className="text-lg font-semibold text-gray-800">
                {ojtData?.current_ojt_details?.title || ojtTaskTitle}
              </h2>
            </div>
            
    {/* Right Side - Total Tasks Approved */}
    <div className="text-right flex gap-2 items-center">
      <div className="text-sm text-gray-600 mb-1">Total Tasks Approved</div>
      <div className="bg-teal-600 text-white px-6 py-1 rounded-md  font-semibold inline-block">
        {ojtData?.current_ojt_details?.completed_tasks || 0}
              </div>
            </div>
          </div>
          
  {/* Bottom Section - Dates and Assigned Tasks */}
  <div className="flex items-center justify-between">
    {/* Left Side - Dates */}
    <div className="flex gap-40">
            <div>
        <span className="text-sm text-gray-600">Date of Assign: </span>
        <span className="text-sm font-medium text-gray-800">
          {ojtData?.current_ojt_details?.assigned_date || "N/A"}
        </span>
            </div>
            <div>
        <span className="text-sm text-gray-600">Start Date: </span>
        <span className="text-sm font-medium text-gray-800">
          {ojtData?.current_ojt_details?.start_date || ojtData?.current_ojt_details?.started_date || "N/A"}
        </span>
            </div>
            <div>
        <span className="text-sm text-gray-600">End Date: </span>
        <span className="text-sm font-medium text-gray-800">
          {ojtData?.current_ojt_details?.end_date || ojtData?.current_ojt_details?.completed_date || "N/A"}
              </span>
            </div>
          </div>
    
    {/* Right Side - Tasks Assigned */}
    <div className="text-right">
      <span className="text-sm text-gray-600">Tasks assigned: </span>
      <span className="text-sm font-medium text-gray-800">
        {ojtData?.current_ojt_details?.total_tasks ?? tasks.length ?? 0}
      </span>
    </div>
  </div>
</div>


          {/* Quick Stats */}
          {/* {(ojtData?.current_ojt_details?.completion_rate ||
            ojtData?.current_ojt_details?.status ||
            ojtData?.current_ojt_details?.total_time_spent) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className="border border-gray-200 rounded-lg p-4 bg-white">
                <p className="text-xs uppercase tracking-wide text-gray-500">Completion Rate</p>
                <p className="text-2xl font-semibold text-gray-800">
                  {ojtData?.current_ojt_details?.completion_rate || 'N/A'}
                </p>
              </div>
              <div className="border border-gray-200 rounded-lg p-4 bg-white">
                <p className="text-xs uppercase tracking-wide text-gray-500">Total Time Spent</p>
                <p className="text-2xl font-semibold text-gray-800">
                  {ojtData?.current_ojt_details?.total_time_spent || 'N/A'}
                </p>
              </div>
              <div className="border border-gray-200 rounded-lg p-4 bg-white">
                <p className="text-xs uppercase tracking-wide text-gray-500">Status</p>
                <p className="text-2xl font-semibold text-gray-800 capitalize">
                  {ojtData?.current_ojt_details?.status || 'N/A'}
                </p>
              </div>
            </div>
          )} */}

          {/* Search */}
          {/* <div className="flex items-center justify-end mb-6">
            <div className="relative w-full max-w-xs">
              <input
                type="text"
                placeholder="Search tasks"
                value={searchTerm}
                onChange={(e) => handleSearch(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 pl-10 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <svg
                className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
          </div> */}

          {/* Tasks Table */}
          <div>
            {/* <h2 className="text-lg font-semibold text-gray-800 mb-4">
              OJT Tasks {filteredTasks.length > 0 && `(${filteredTasks.length})`}
            </h2>
           */}
              <TableWithFilters
                data={filteredTasks}
                columns={[
                  {
                    label: "ID",
                    value: "id",
                    width: "12",
                    renderCell: (row, index) => {
                      return row.custom_id || row.id || `OJTT${String(index + 1).padStart(4, '0')}`;
                    }
                  },
                  {
                    label: "Title",
                    value: "title",
                    width: "20",
                    renderCell: (row) => {
                      return <span className="font-medium">{row.title || 'N/A'}</span>;
                    }
                  },
                  {
                    label: "Task List",
                    value: "task_lists_name",
                    width: "15",
                    renderCell: (row) => row.task_lists_name || 'N/A'
                  },
                   {
                     label: "Description",
                     width: "20",
                     renderCell: (row) => {
                       return (
                          <div className="max-w-md">
                           <p className="text-sm whitespace-normal break-words">{row.description || 'No description available'}</p>
                          </div>
                       );
                     }
                   },
                  {
                    label: "Difficulty",
                    value: "difficulty",
                    width: "10",
                    renderCell: (row) => row.difficulty || 'N/A'
                  },
                  {
                    label: "Learner Status",
                    width: "12",
                    renderCell: (row) => {
                      const learnerStatus = row.learner_status || row.status;
                      return (
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                          learnerStatus === 'Completed'
                              ? 'bg-green-100 text-green-800' 
                            : learnerStatus === 'In Progress'
                              ? 'bg-orange-100 text-orange-800'
                            : learnerStatus === 'Not Started'
                              ? 'bg-gray-100 text-gray-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}>
                          {learnerStatus || 'N/A'}
                          </span>
                      );
                    }
                  },
                  {
                    label: "Instructor Status",
                    width: "12",
                    renderCell: (row) => {
                      return (
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                          row.instructor_status === 'Approved' || row.instructor_status === 'Completed'
                              ? 'bg-green-100 text-green-800' 
                            : row.instructor_status === 'Pending' || row.instructor_status === 'In Progress'
                              ? 'bg-orange-100 text-orange-800'
                            : row.instructor_status === 'Rejected'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}>
                          {row.instructor_status || 'N/A'}
                          </span>
                      );
                    }
                  },
                  {
                    label: "Time Taken",
                    value: "time_taken",
                    width: "10",
                    renderCell: (row) => row.time_taken || row.time_spent || 'N/A'
                  },
                  {
                    label: "Submitted At",
                    value: "submitted_at",
                    width: "15",
                    renderCell: (row) => row.submitted_at || 'N/A'
                  }
                ]}
                isCheckBox={false}
                pageSize={10}
              />
          </div>
        </div>

        {/* Performance Metrics */}
        {/* {ojtData?.performance_metrics && (
          <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">Performance Metrics</h2>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 text-center">
              <div className="border border-gray-100 rounded-lg p-4">
                <p className="text-sm text-gray-500">Approval Rate</p>
                <p className="text-2xl font-semibold text-gray-800">{ojtData.performance_metrics.approval_rate || 'N/A'}</p>
              </div>
              <div className="border border-gray-100 rounded-lg p-4">
                <p className="text-sm text-gray-500">Rejection Rate</p>
                <p className="text-2xl font-semibold text-gray-800">{ojtData.performance_metrics.rejection_rate || 'N/A'}</p>
              </div>
              <div className="border border-gray-100 rounded-lg p-4">
                <p className="text-sm text-gray-500">Pending Tasks</p>
                <p className="text-2xl font-semibold text-gray-800">{ojtData.performance_metrics.pending_tasks ?? 0}</p>
              </div>
              <div className="border border-gray-100 rounded-lg p-4">
                <p className="text-sm text-gray-500">Approved Tasks</p>
                <p className="text-2xl font-semibold text-gray-800">{ojtData.performance_metrics.approved_tasks ?? 0}</p>
              </div>
              <div className="border border-gray-100 rounded-lg p-4">
                <p className="text-sm text-gray-500">Rejected Tasks</p>
                <p className="text-2xl font-semibold text-gray-800">{ojtData.performance_metrics.rejected_tasks ?? 0}</p>
              </div>
            </div>
          </div>
        )} */}

        {/* OJT Task List Overview */}
        {ojtData?.ojt_task_list_overview && (
          <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">OJT Task List Overview</h2>
             
             <TableWithFilters
               data={ojtData.ojt_task_list_overview}
               columns={[
                 {
                   label: "ID",
                   value: "custom_id",
                   width: "10",
                   renderCell: (row, index) => {
                     return row.custom_id || row.id || 'N/A';
                   }
                 },
                 {
                   label: "Title",
                   value: "title",
                   width: "20",
                   renderCell: (row, index) => {
                     return <span className="font-medium cursor-pointer" onClick={()=>{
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
                        `/dashboard/reports/learner/${ojtData.learner_overview.profile.id}/ojt/${row.id}?title=${encodeURIComponent(row.title || row.name || ojtItem.title)}&source=ojt&param=${encodeURIComponent(paramString)}`
                      );

                     }}>{row.title || 'N/A'}</span>;
                   }
                 },
                 {
                   label: "Assigned Date",
                   value: "assigned_date",
                   width: "12",
                   renderCell: (row, index) => {
                     return row.assigned_date || 'N/A';
                   }
                 },
                 {
                   label: "Training Start Date",
                   value: "training_start_date",
                   width: "12",
                   renderCell: (row, index) => {
                     return row.training_start_date || row.start_date || 'N/A';
                   }
                 },
                 {
                   label: "Training End Date",
                   value: "training_end_date",
                   width: "12",
                   renderCell: (row, index) => {
                     return row.training_end_date || row.end_date || 'N/A';
                   }
                 },
                 {
                   label: "Number of Tasks Instructor Completed",
                   value: "instructor_completed_tasks",
                   width: "15",
                   renderCell: (row, index) => {
                    if (row.instructor_completed_tasks !== undefined && row.instructor_completed_tasks !== null) {
                      return row.instructor_completed_tasks;
                    }

                    if (row.number_of_tasks_instructor_completed !== undefined && row.number_of_tasks_instructor_completed !== null) {
                      return row.number_of_tasks_instructor_completed;
                    }

                    return '-';
                   }
                 },
                 {
                   label: "Number of Tasks Instructor In Progress",
                   value: "instructor_in_progress_tasks",
                   width: "15",
                   renderCell: (row, index) => {
                    if (row.instructor_in_progress_tasks !== undefined && row.instructor_in_progress_tasks !== null) {
                      return row.instructor_in_progress_tasks;
                    }

                    if (row.number_of_tasks_instructor_in_progress !== undefined && row.number_of_tasks_instructor_in_progress !== null) {
                      return row.number_of_tasks_instructor_in_progress;
                    }

                    return '-';
                   }
                 },
                 {
                   label: "Instructor Status",
                   value: "instructor_status",
                   width: "14",
                   renderCell: (row, index) => {
                     return (
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                         row.instructor_status === 'Completed' || row.instructor_status === 'completed'
                            ? 'bg-green-100 text-green-800' 
                           : row.instructor_status === 'In Progress' || row.instructor_status === 'in_progress'
                            ? 'bg-orange-100 text-orange-800'
                           : row.instructor_status === 'Pending' || row.instructor_status === 'pending'
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                         {row.instructor_status || 'N/A'}
                        </span>
                     );
                   }
                 }
               ]}
               isCheckBox={false}
               pageSize={10}
             />
          </div>
        )}

        {/* Assessment Performance Overview */}
        {ojtData?.assessment_performance_overview && (
          <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">Assessment Performance Overview</h2>
            
            <TableWithFilters
              data={ojtData.assessment_performance_overview}
              columns={[
                {
                  label: "ID",
                  value: "custom_id",
                  width: "12",
                  renderCell: (row, index) => {
                    return row.custom_id || row.id || 'N/A';
                  }
                },
                {
                  label: "Title",
                  value: "title",
                  width: "25",
                  renderCell: (row, index) => {
                    return <span className="font-medium cursor-pointer" onClick={()=>{

                      const assessmentTitle = row.title || 'Assessment';
                      // Dates may come from either explicit query params (`startDate`/`endDate`)
                      // OR a legacy `param` query that contains an encoded date range.
                      let startDate = searchParams?.get('startDate') || null;
                      let endDate = searchParams?.get('endDate') || null;

                      const paramString = searchParams?.get('param');
                      if (paramString && (!startDate || !endDate)) {
                        try {
                          const decoded = decodeURIComponent(paramString);

                          // Legacy style: "start_date=YYYY-MM-DD&end_date=YYYY-MM-DD"
                          if (decoded.includes('start_date=') || decoded.includes('end_date=')) {
                            const paramPairs = decoded
                              .split('&')
                              .map(part => part.split('='));

                            const paramObj = {};
                            for (const [key, val] of paramPairs) {
                              if (key) paramObj[key] = val;
                            }

                            if (!startDate && paramObj.start_date) startDate = paramObj.start_date;
                            if (!endDate && paramObj.end_date) endDate = paramObj.end_date;
                          } else {
                            // JSON style: {"start_date":"YYYY-MM-DD","end_date":"YYYY-MM-DD"}
                            const paramObj = JSON.parse(decoded);
                            if (!startDate && paramObj.start_date) startDate = paramObj.start_date;
                            if (!endDate && paramObj.end_date) endDate = paramObj.end_date;
                          }
                        } catch (err) {
                          console.error('Failed to parse date range from param:', err);
                        }
                      }

                      const dateParams = {};
                      if (startDate) {
                        dateParams.start_date = startDate;
                      }
                      if (endDate) {
                        dateParams.end_date = endDate;
                      }

                      // `URLSearchParams` will handle encoding; don't double-encode here.
                      const dateParamsStr = JSON.stringify(dateParams);
                      
                      // Build query parameters
                      const queryParams = new URLSearchParams();
                      queryParams.set('title', assessmentTitle);
                      queryParams.set('source', 'assessment');
                      queryParams.set('param', dateParamsStr);
                      if (startDate) {
                        queryParams.set('startDate', startDate);
                      }
                      if (endDate) {
                        queryParams.set('endDate', endDate);
                      }
                      
                      router.push(`/dashboard/reports/learner/${ojtData.learner_overview.profile.id}/assessment/${row.id}?${queryParams.toString()}`);
                  
                    }}>{row.title || 'N/A'}</span>;
                  }
                },
                {
                  label: "Attempts Made",
                  value: "attempts_made",
                  width: "15",
                  renderCell: (row, index) => {
                    return row.attempts_made || 'N/A';
                  }
                },
                {
                  label: "Attempt Date",
                  value: "attempt_date",
                  width: "15",
                  renderCell: (row, index) => {
                    return row.attempt_date || 'N/A';
                  }
                },
                {
                  label: "Score Achieved",
                  value: "score_achieved",
                  width: "15",
                  renderCell: (row, index) => {
                    return row.score_achieved || 'N/A';
                  }
                },
                {
                  label: "Status",
                  value: "status",
                  width: "18",
                  renderCell: (row, index) => {
                    return (
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                        row.status === 'Pass' || row.status === 'pass' || row.status === 'completed'
                          ? 'bg-teal-100 text-teal-800' 
                          : row.status === 'Fail' || row.status === 'fail' || row.status === 'failed'
                            ? 'bg-red-100 text-red-800'
                          : row.status === 'In Progress' || row.status === 'in_progress'
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                        {row.status || 'N/A'}
                        </span>
                    );
                  }
                }
              ]}
              isCheckBox={false}
              pageSize={10}
            />
          </div>
        )}
      </div>
    </div>
  );
}
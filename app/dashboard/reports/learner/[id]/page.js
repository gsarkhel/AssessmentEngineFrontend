"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";

import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorMessage from "@/components/ErrorMessage";
import AverageScoreTrendChart from "@/components/AverageScoreTrendChart";
import Button from "@/components/Button";
import DropDownButton from "@/components/DropDownButton";
import DropDownList from "@/components/DropDownList";
import InputBox from "@/components/InputBox";
import NotificationBar from "@/components/NotificationBar";
import { getLearnerDashboard , addAssessmentLearnerAttempts, downloadLearnerDashboardReport } from "@/modules/report/api";
import { setBackNavigation } from "@/store/slices/global";
import { useDispatch } from "react-redux";
import TableWithFilters from "@/app/dashboard/components/TableWithFilters";
export default function LearnerPerformanceReportPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();
  const learnerId = params.id;
  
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
  const [learnerData, setLearnerData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [additionalAttempts, setAdditionalAttempts] = useState({
    selectedAssessment: '',
    numberOfAttempts: ''
  });
  const [selectedAssessmentRows, setSelectedAssessmentRows] = useState([]);
  const [selectedOjtRows, setSelectedOjtRows] = useState([]);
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
      label: "Back to Learner Reports"
    }));
  }, []);
  useEffect(() => {
    const fetchLearnerData = async () => {
      try {
        setLoading(true);
        setError(null);

        console.log('Fetching learner performance data for ID:', learnerId);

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

        // Call the real API
        const response = await getLearnerDashboard(session, learnerId, dateParams);
        
        if (response.success) {
          console.log('Learner performance data loaded:', response.data.data);
          setLearnerData(response.data.data);
        } else {
          throw new Error(response.error || 'Failed to fetch learner data');
        }
      } catch (err) {
        console.error('Error fetching learner performance data:', err);
        const errorMsg = err.message || 'Failed to load learner performance data. Please try again.';
        setError(errorMsg);
        showNotification(errorMsg, true);
      } finally {
        setLoading(false);
      }
    };

    if (params.id && session?.accessToken) {
      fetchLearnerData();
    }
  }, [params.id, session?.accessToken, searchParams, showNotification]);

  const handleBackToReports = () => {
    router.push('/dashboard/reports/learner');
  };

  // Get today's date in YYYY-MM-DD format
  const getTodayDate = useCallback(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Reset time to avoid timezone issues
    return today.toISOString().split('T')[0];
  }, []);

  const handleAddReportToSchedule = useCallback(() => {
    const queryParams = new URLSearchParams();
    queryParams.set('learnerId', learnerData?.id || learnerId);
    
    // Get start and end date from URL params first
    let startDate = searchParams?.get('startDate');
    let endDate = searchParams?.get('endDate');
    
    // If dates not in URL params, try to get from learner data
    if (!startDate || !endDate) {
      if (!startDate && learnerData?.learner_overview?.learner_profile?.joined_date) {
        // Use joined_date as start date
        const joinedDate = new Date(learnerData.learner_overview.learner_profile.joined_date);
        if (!isNaN(joinedDate.getTime())) {
          startDate = joinedDate.toISOString().split('T')[0];
        }
      }
      
      if (!endDate) {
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
    
    const url = `/dashboard/reports/email-scheduler/learner${queryParams.toString() ? '?' + queryParams.toString() : ''}`;
    router.push(url);
  }, [router, learnerData, learnerId, searchParams, getTodayDate]);

  const handleExport = useCallback(async (format) => {
    if (!session?.accessToken || !learnerId) {
      showNotification('Unable to export: Missing authentication or learner information.', true);
      return;
    }

    try {
      console.log('=== EXPORTING LEARNER DASHBOARD REPORT ===');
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
      const response = await downloadLearnerDashboardReport(session, learnerId, format, dateParamsStr);
      console.log('Learner export response:', response);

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
        link.download = `learner-${learnerId}-dashboard-report.${fileExtension}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);

        showNotification(`Learner performance report exported as ${format.toUpperCase()}.`, false);
      } else {
        const errorMsg = response.details?.message || response.error || 'Failed to export learner performance report. Please try again.';
        showNotification(errorMsg, true);
      }
    } catch (err) {
      console.error('Error exporting learner performance report:', err);
      const apiMessage = err.response?.data?.message || err.response?.data?.error || err.message || 'An error occurred while exporting the report.';
      showNotification(apiMessage, true);
    }
  }, [session?.accessToken, learnerId, showNotification]);

  const handleAdditionalAttemptsSubmit = () => {
    console.log('Submitting additional attempts:', additionalAttempts);
    // Handle additional attempts submission

    
    // If you want to call addAssessmentLearnerAttempts here (on assessment change), you need session, learnerId, and attemptsData.
    // Typically, you would call it on submit, but if you want to call here, you could do something like:
    
    if (additionalAttempts.selectedAssessment && additionalAttempts.numberOfAttempts) {
      const attemptsData = { attempts: Number(additionalAttempts.numberOfAttempts) };
      console.log('attemptsData', learnerId);
      addAssessmentLearnerAttempts(
        session,
        additionalAttempts.selectedAssessment,
        learnerId,
        {
          additional_attempts: Number(additionalAttempts.numberOfAttempts),
          reason: "Technical issues during assessment"
        }
      )
        .then(response => {
          if (response.success) {
            // Optionally update UI or notify user
            console.log('Additional attempts submitted successfully');
            showNotification('Additional attempts submitted successfully', false);
            
          } else {
            // Handle error
            console.log('Additional attempts submitted failed');
          }
        });
    }
    
    console.log(`Additional attempts submitted: ${additionalAttempts.selectedAssessment} - ${additionalAttempts.numberOfAttempts} attempts`);
  };

  const handleAssessmentChange = (value) => {
    
    setAdditionalAttempts(prev => ({ ...prev, selectedAssessment: value }));
  };

  const handleCheckboxChange = (value) => {
    // TableWithFilters returns full selected row objects
    setSelectedAssessmentRows(value);
  };

  const handleOjtCheckboxChange = (value) => {
    // TableWithFilters returns full selected row objects
    setSelectedOjtRows(value);
  };

  const handleAttemptsChange = (value) => {
    // Allow empty string for clearing
    if (value === '' || value === null || value === undefined) {
      setAdditionalAttempts(prev => ({ ...prev, numberOfAttempts: '' }));
      return;
    }
    
    // Remove any non-numeric characters
    const numericValue = value.toString().replace(/[^0-9]/g, '');
    
    // If empty after cleaning, allow it
    if (numericValue === '') {
      setAdditionalAttempts(prev => ({ ...prev, numberOfAttempts: '' }));
      return;
    }
    
    // Limit to maximum 2 digits - truncate if more than 2 digits
    if (numericValue.length > 2) {
      // Take only first 2 digits
      const truncated = numericValue.substring(0, 2);
      const numValue = parseInt(truncated) || 0;
      if (numValue > 99) {
        // If truncated value is still > 99, set to 99
        setAdditionalAttempts(prev => ({ ...prev, numberOfAttempts: '99' }));
      } else {
        setAdditionalAttempts(prev => ({ ...prev, numberOfAttempts: truncated }));
      }
      return;
    }
    
    // Check if numeric value exceeds 99
    const numValue = parseInt(numericValue) || 0;
    if (numValue > 99) {
      // Don't update if exceeding 99
      return;
    }
    
    setAdditionalAttempts(prev => ({ ...prev, numberOfAttempts: numericValue }));
  };

  const handleAssessmentClick = (assessmentId, assessmentTitle) => {
    // Navigate to detailed assessment page with source parameter
    router.push(`/dashboard/reports/learner/${params.id}/assessment/${assessmentId}?title=${encodeURIComponent(assessmentTitle)}&source=learner`);
  };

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
        <div className="mx-auto pr-6 pl-6">
          <LoadingSpinner message="Loading learner performance report..." />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-gray-50 min-h-screen">
        <div className="mx-auto pr-6 pl-6">
          <ErrorMessage message={error} />
          <button
            onClick={handleBackToReports}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Back to Learner Reports
          </button>
        </div>
      </div>
    );
  }

  if (!learnerData) {
    return (
      <div className="p-6 bg-gray-50 min-h-screen">
        <div className="mx-auto pr-6 pl-6">
          <div className="text-center py-12">
            <div className="text-gray-400 text-6xl mb-4">❌</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">Learner Not Found</h3>
            <p className="text-gray-500 mb-4">The requested learner could not be found.</p>
            <button
              onClick={handleBackToReports}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Back to Learner Reports
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Sample learner performance data for the chart
  const learnerScoreData = [
    { month: "Jan", score: 68 },
    { month: "Feb", score: 72 },
    { month: "Mar", score: 75 },
    { month: "Apr", score: 79 },
    { month: "May", score: 76 },
    { month: "Jun", score: 84 }
  ];

  const formatDate = (value) => {
    if (!value) return 'N/A';
    const date = new Date(value);
    return isNaN(date.getTime()) ? 'N/A' : date.toLocaleDateString();
  };

  // Normalize status to lowercase for consistent handling
  const normalizeStatus = (status) => {
    if (!status) return 'N/A';
    return status.toLowerCase().replace(/\s+/g, '_');
  };

  const assessmentPerformanceData = (learnerData.assessment_performance_overview || []).map((assessment, index) => {
    return {
      // TableWithFilters selection relies on `row.id` (or `row.tempId`)
      // Use `assessment_id` as a stable id so select/deselect works reliably.
      id: (assessment.assessment_id ?? `ASM-${index + 1}`).toString(),
      custom_id: assessment.custom_id ?? `ASM-${index + 1}`,
      assessment_id: assessment.assessment_id ?? `ASM-${index + 1}`,
      title: assessment.title || 'N/A',
      attempts_made: assessment.attempts_made || 'N/A',
      attempt_date: formatDate(assessment.attempt_date),
      score_achieved: assessment.score_achieved !== null && assessment.score_achieved !== undefined ? assessment.score_achieved : 'N/A',
      status: normalizeStatus(assessment.status),
    };
  });

  const ojtTaskListData = (learnerData.ojt_task_list_overview || []).map((task, index) => {
    const rawId = task.id ?? task.tasklist_id ?? `OJT-${index + 1}`;
    const id = rawId?.toString?.() ?? String(rawId);
    return {
      // TableWithFilters selection relies on `row.id` (or `row.tempId`)
      id,
      custom_id: id,
      title: task.title || 'N/A',
      assigned_date: formatDate(task.assigned_date),
      training_start_date: formatDate(task.training_start_date),
      training_end_date: formatDate(task.training_end_date),
      instructor_completed: task.instructor_completed ?? task.total_tasks_approved ?? 'N/A',
      instructor_in_progress: task.instructor_in_progress ?? task.total_tasks_rejected ?? 'N/A',
      instructor_status: normalizeStatus(task.instructor_status || task.status),
    };
  });

  return (
    <div className="p-6 bg-gray-50  " style={{ overflowY: "auto" , height: "calc(100vh - 100px)", paddingRight: "10px"}}>
      <div className="mx-auto pr-6 pl-6">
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

        {/* Header with Back Button */}
        {/* <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center">
            <button
              onClick={handleBackToReports}
              className="flex items-center text-blue-600 hover:text-blue-800 mr-4"
            >
              <svg className="h-5 w-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back
            </button>
            <h1 className="text-2xl font-bold text-gray-800">Learner Report</h1>
          </div>
        </div> */}

        {/* Learner Performance Report Header */}
        <div className="mb-6">
          <h1 className="text-xl font-bold text-gray-800 mb-2">Learner Performance Report</h1>
          <p className="text-gray-600 mb-4">Comprehensive overview of learner performance metrics.</p>
          
          <div className="flex items-center justify-end space-x-3">
            <button
              onClick={handleAddReportToSchedule}
              className="button_gen "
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

        {/* Combined Learner Overview and Performance Metrics */}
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
                <h3 className="text-lg font-semibold mb-1" style={{ color: '#222' }}>
                  {learnerData?.learner_overview?.learner_profile?.name || 'N/A'}
                </h3>
                <p className="text-sm mb-1" style={{ color: '#666' }}>
                  <strong>User ID:</strong> {learnerData?.learner_overview?.learner_profile?.custom_id || learnerData?.learner_overview?.learner_profile?.id || 'N/A'}
                </p>
                <p className="text-sm" style={{ color: '#666' }}>
                  <strong>Joined:</strong>{" "}
                  {learnerData?.learner_overview?.learner_profile?.joined_date}
                </p>
              </div>
            </div>

            {/* Right Section - Stats (flex: 3) */}
            <div className="flex-[3] border-l border-gray-200 pl-6">
              {/* Assessment Section - Row 1 */}
              <div className="mb-6">
                {/* Assessment Button and Metrics in One Row */}
                <div className="flex items-stretch gap-0">
                  <div
                    className="relative flex items-center text-white font-bold text-xs px-4 py-1.5 rounded-l-md 
    after:content-[''] after:absolute after:top-1/2 after:-right-2 after:-translate-y-1/2
    after:border-t-[8px] after:border-b-[8px] after:border-l-[8px] after:border-t-transparent after:border-b-transparent after:border-l-blue-600"
                    style={{
                      backgroundColor: '#3685C0',
                      minWidth: "100px",
                      maxHeight: "36px",
                      marginRight: "20px"
                    }}
                  >
                    Assessment
                  </div>
                  {/* Assessment Metrics with Dividers */}
                  <div className="flex flex-col justify-center items-start text-left px-4 py-3 border-l border-gray-200 flex-1">
                    <span className="text-sm mb-1" style={{ color: '#888' }}>Completion Rate</span>
                    <span className="font-semibold text-lg" style={{ color: '#3685C0' }}>
                      {learnerData?.learner_overview?.assessment_metrics?.completion_rate + "%" || '0%'}
                    </span>
                  </div>
                  <div className="flex flex-col justify-center items-start text-left px-4 py-3 border-l border-gray-200 flex-1">
                    <span className="text-sm mb-1" style={{ color: '#888' }}>Average Score</span>
                    <span className="font-semibold text-lg" style={{ color: '#3685C0' }}>
                      {(typeof learnerData?.learner_overview?.assessment_metrics?.average_score === 'string'
                        ? learnerData.learner_overview.assessment_metrics.average_score.replace('%', '')
                        : learnerData?.learner_overview?.assessment_metrics?.average_score) || '0/100'}
                    </span>
                  </div>
                  <div className="flex flex-col justify-center items-start text-left px-4 py-3 border-l border-gray-200 flex-1">
                    <span className="text-sm mb-1" style={{ color: '#888' }}>Assessments Taken</span>
                    <span className="font-semibold text-lg" style={{ color: '#3685C0' }}>
                      {learnerData?.learner_overview?.assessment_metrics?.assessments_taken || 0}
                    </span>
                  </div>
                </div>
              </div>

              {/* OJT Section - Row 2 */}
              <div>
                {/* OJT Button and Metrics in One Row */}
                <div className="flex items-stretch gap-0">
                  <div
                    className="relative flex items-center text-white font-bold text-xs px-4 py-1.5 rounded-l-md 
    after:content-[''] after:absolute after:top-1/2 after:-right-2 after:-translate-y-1/2
    after:border-t-[8px] after:border-b-[8px] after:border-l-[8px] after:border-t-transparent after:border-b-transparent after:border-l-teal-700"
                    style={{
                      backgroundColor: '#00847E',
                      minWidth: "100px",
                      maxHeight: "36px",
                      marginRight: "20px"
                    }}
                  >
                    OJT
                  </div>
                  {/* OJT Metrics with Dividers */}
                  <div className="flex flex-col justify-center items-start text-left px-4 py-3 border-l border-gray-200 flex-1">
                    <span className="text-sm mb-1" style={{ color: '#888' }}>Completion Rate</span>
                    <span className="font-semibold text-lg" style={{ color: '#3685C0' }}>
                      {learnerData?.learner_overview?.ojt_metrics?.completion_rate || '0%'}
                    </span>
                  </div>
                  {/* <div className="flex flex-col justify-center items-start text-left px-4 py-3 border-l border-gray-200 flex-1">
                    <span className="text-sm mb-1" style={{ color: '#888' }}>Average Score</span>
                    <span className="font-semibold text-lg" style={{ color: '#3685C0' }}>
                      {learnerData?.learner_overview?.ojt_metrics?.average_score || '0/100'}
                    </span>
                  </div> */}
                  <div className="flex flex-col justify-center items-start text-left px-4 py-3 border-l border-gray-200 flex-1">
                    <span className="text-sm mb-1" style={{ color: '#888' }}>OJT Taken</span>
                    <span className="font-semibold text-lg" style={{ color: '#3685C0' }}>
                      {learnerData?.learner_overview?.ojt_metrics?.ojt_taken || 0}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Add Additional Attempts Section */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
  <div className="flex items-center justify-between w-full gap-4">
    {/* Title (30%) */}
    <h2 className="text-lg font-semibold whitespace-nowrap basis-[20%]">
      Add Additional Attempts
    </h2>

    {/* Select Assessment (40%) */}
    <div className="flex items-center gap-2 basis-[40%]">
      <label className="text-sm font-medium text-gray-700 whitespace-nowrap">
        Select Assessment
      </label>
      <DropDownList
        wrapperClass="w-full"
        options={
          learnerData.assessment_performance_overview?.map((assessment) => ({
            value: assessment.assessment_id?.toString() || "",
            label:
              assessment.title ||
              `Assessment ${assessment.assessment_id || "Unknown"}`,
          })) || []
        }
        value={additionalAttempts.selectedAssessment}
        onChange={handleAssessmentChange}
        placeholder="Select Assessment"
        classList="w-full bg-white"
      />
    </div>

    {/* Number of Attempts (15%) */}
    <div className="flex items-center gap-2 basis-[15%]">
      <label className="text-sm font-medium text-gray-700 whitespace-nowrap">
        Attempts
      </label>
      <InputBox
        type="number"
        inputText={additionalAttempts.numberOfAttempts}
        onChangeValue={handleAttemptsChange}
        placeholder="Enter value"
        classList="w-full"
        needValue={true}
        maxValue={99}
        min={0}
      />
    </div>

    {/* Submit Button (15%) */}
    <div className="basis-[10%]">
      <Button
        text="Submit"
        onClicked={handleAdditionalAttemptsSubmit}
        classList="button_gen w-full"
      />
    </div>
  </div>
</div>





        {/* Detailed Dashboard Section */}
        <div className="grid grid-cols-1  gap-6">
          {/* Left Column - Tables */}
          <div className="lg:col-span-2 space-y-6">
            {/* Assessment Performance Overview */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">Assessment Performance Overview</h2>
              
              <div className="overflow-x-auto">
                <div>
                  <TableWithFilters
                    data={assessmentPerformanceData}
                    enableSearch
                    searchPlaceholder="Search assessments"
                    isCheckBox={false}
                    selectedRowIds={selectedAssessmentRows.map((row) => row.id)}

                    onCheckboxChenge={handleCheckboxChange}
                    columns={[
                      {
                        label: "ID",
                        value: "custom_id",
                      },
                      {
                        label: "Title",
                        // value: "title",
                        renderCell: (row, index) => {
                          if (!row.assessment_id || row.assessment_id === 'N/A') {
                            return <span className="text-gray-400">N/A</span>;
                          }
                          const handleAssessmentClick = (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            try {
                              const assessmentId = String(row.assessment_id || '').trim();
                              const title = String(row.title || 'Assessment').trim();
                              const startDate = searchParams?.get('startDate') || null;
                              const endDate = searchParams?.get('endDate') || null;
                              const dateParams = {};
                              if (startDate) {
                                dateParams.start_date = startDate;
                              }
                              if (endDate) {
                                dateParams.end_date = endDate;
                              }
                              if (assessmentId && assessmentId !== 'N/A') {
                                // Instead of encoding a date string, send the whole dateParams object as JSON
                                const paramStr = encodeURIComponent(JSON.stringify(dateParams));
                                const url = `/dashboard/reports/learner/${params.id}/assessment/${encodeURIComponent(assessmentId)}?title=${encodeURIComponent(title)}&source=learner&param=${paramStr}`;
                                router.push(url);
                              }
                            } catch (error) {
                              console.error('Error navigating to assessment:', error);
                            }
                          };
                          return (
                            <div
                              onClick={handleAssessmentClick}
                              className="cursor-pointer truncate whitespace-nowrap overflow-hidden"
                              title={row.title}
                              data-title={row.title}
                            >
                              {row.title}
                            </div>
                          );
                        },

                      },
                      {
                        label: "Attempts Made",
                        value: "attempts_made",
                      },
                      {
                        label: "Attempt Date",
                        value: "attempt_date",
                      },
                      {
                        label: "Score Achieved",
                        value: "score_achieved",
                      },
                      {
                        label: "Status",
                        value: "status",
                        renderCell: (row, index) => {
                          if (!row.status || row.status === 'N/A') {
                            return <span className="text-gray-400">N/A</span>;
                          }
                          let color;
                          const statusLower = row.status.toLowerCase();
                          switch (statusLower) {
                            case 'completed':
                              color = '#00847E';
                              break;
                            case 'failed':
                              color = '#EF4444';
                              break;
                            case 'in_progress':
                            case 'inprogress':
                              color = '#F59E0B';
                              break;
                            default:
                              color = '#6B7280';
                          }
                          const statusText = row.status.replace(/_/g, ' ').toUpperCase();
                          return (
                            <span
                              className="px-2 py-1 rounded text-xs font-medium inline-block whitespace-nowrap"
                              style={{ color }}
                              title={statusText}
                            >
                              {statusText}
                            </span>
                          );
                        },
                      },
                    ]}
                  />
                </div>



              </div>
            </div>

            {/* OJT Task List Overview */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">OJT Task List Overview</h2>
              
              <div className="overflow-x-auto">
                <div>
                  <TableWithFilters
                    enableSearch
                    searchPlaceholder="Search OJT tasks"
                    data={ojtTaskListData}
                    isCheckBox={false}
                    selectedRowIds={selectedOjtRows.map((row) => row.id)}
                    onCheckboxChenge={handleOjtCheckboxChange}
                    columns={[
                      {
                        label: "ID",
                        // value: "id",
                        value: "custom_id",

                      },
                      {
                        label: "Title",
                        // value: "title",
                        renderCell: (row, index) => {
                          return (
                            <span
                              className="font-medium cursor-pointer"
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
                                  `/dashboard/reports/learner/${learnerData?.learner_overview?.learner_profile?.id}/ojt/${row.id}?title=${encodeURIComponent(row.title || row.name || row.title)}&source=ojt&param=${encodeURIComponent(paramString)}`
                                );
                              }}
                            >
                              {row.title || 'N/A'}
                            </span>
                          );
                        }
                      },
                      {
                        label: "Assigned Date",
                        value: "assigned_date",
                      },
                      {
                        label: "Training Start Date",
                        value: "training_start_date",
                      },
                      {
                        label: "Training End Date",
                        value: "training_end_date",
                      },
                      {
                        label: "Number of Tasks Instructor Completed",
                        value: "instructor_completed",
                      },
                      {
                        label: "Number of Tasks Instructor In Progress",
                        value: "instructor_in_progress",
                      },
                      {
                        label: "Instructor Status",
                        value: "instructor_status",
                        renderCell: (row) => {
                          if (!row.instructor_status || row.instructor_status === 'N/A') {
                            return <span className="text-gray-400">N/A</span>;
                          }
                          let bgClass = '';
                          let textClass = '';
                          const statusLower = row.instructor_status.toLowerCase();
                          switch (statusLower) {
                            case 'completed':
                              bgClass = 'bg-green-100';
                              textClass = 'text-green-800';
                              break;
                            case 'in_progress':
                            case 'inprogress':
                              bgClass = 'bg-orange-100';
                              textClass = 'text-orange-800';
                              break;
                            default:
                              bgClass = 'bg-gray-100';
                              textClass = 'text-gray-800';
                          }
                          return (
                            <span className={`px-2 py-1 rounded text-xs font-medium ${bgClass} ${textClass}`}>
                              {row.instructor_status.replace(/_/g, ' ').toUpperCase()}
                            </span>
                          );
                        }
                      },
                    ]}
                  />
                </div>
              </div>
            
              </div>
            </div>
          </div>

      </div>
    </div>
  );
}
"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";

import { setBackNavigation } from "@/store/slices/global";
import { useDispatch } from "react-redux";
import LoadingSpinner from "@/components/LoadingSpinner";
import Button from "@/components/Button";
import DropDownButton from "@/components/DropDownButton";
import InputBox from "@/components/InputBox";
import DropDownList from "@/components/DropDownList";
import NotificationBar from "@/components/NotificationBar";
import { getAssessmentLearnerDashboard, getAssessmentLearnerDashboardByAttempt, downloadLearnerAssessmentReport, addAssessmentLearnerAttempts } from "@/modules/report/api";

export default function LearnerAssessmentDetailPage() {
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
  const assessmentId = params.assessmentId;
  const assessmentTitle = searchParams?.get('title') || 'Assessment';
  const source = searchParams?.get('source') || 'learner'; // 'learner' or 'assessment'
  const [additionalAttempts, setAdditionalAttempts] = useState({
    selectedAssessment: assessmentId,
    numberOfAttempts: 0
  });
  
  const [assessmentData, setAssessmentData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedAttempt, setSelectedAttempt] = useState('Attempt 1');
  const [selectedAttemptId, setSelectedAttemptId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredQuestions, setFilteredQuestions] = useState([]);
  const searchInputRef = useRef(null);
  const [notificationShow, setNotificationShow] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState("");
  const [isErrorNotification, setIsErrorNotification] = useState(false);

  const showNotification = useCallback((message, isError = false) => {
    if (!message) return;
    setNotificationMsg(message);
    setIsErrorNotification(isError);
    setNotificationShow(true);
  }, []);

  // Fetch attempt-specific data (shared logic for both manual selection and auto-load)
  const fetchAttemptData = useCallback(async (attemptNumber, showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      }
      setError(null);
      
      if (!session?.accessToken) {
        throw new Error('No authentication token available');
      }

      console.log('Fetching data for attempt:', attemptNumber);
      console.log('Assessment ID:', assessmentId);
      console.log('Learner ID:', learnerId);
      
      // Call API with attempt_id
      const response = await getAssessmentLearnerDashboardByAttempt(
        session, 
        assessmentId, 
        learnerId, 
        attemptNumber
      );
      
      if (response.success) {
        console.log('Attempt-specific API response:', response);
        
        // The API response structure: { message: "...", data: { ... } }
        const apiData = response.data?.data || response.data;
        console.log('Setting attempt-specific assessment data:', apiData);
        
        // Update assessment data with attempt-specific data
        if (apiData && (apiData.questions?.length > 0 || apiData.current_assessment_details || apiData.attempt_info)) {
          // Merge the attempt-specific data while preserving other data like learner_overview
          setAssessmentData(prevData => ({
            ...prevData,
            ...apiData,
            // Ensure questions are updated
            questions: apiData.questions || prevData?.questions || [],
            current_assessment_details: apiData.current_assessment_details || prevData?.current_assessment_details,
            // Store attempt_info for marks and correct answers
            attempt_info: apiData.attempt_info || prevData?.attempt_info,
          }));
          
          // Update filtered questions with new attempt's questions
          if (apiData.questions && apiData.questions.length > 0) {
            // Apply current search filter if any
            if (searchTerm.trim()) {
              const filtered = apiData.questions.filter(question => 
                question.question?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                question.customid?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                question.id?.toString().includes(searchTerm.toLowerCase())
              );
              setFilteredQuestions(filtered);
            } else {
              setFilteredQuestions(apiData.questions);
            }
          } else {
            setFilteredQuestions([]);
          }
        }
        if (!apiData || (!apiData.questions?.length && !apiData.current_assessment_details && !apiData.attempt_info)) {
          showNotification(response.data?.message || 'No attempt data available for this selection.', true);
        }
        
        setSelectedAttempt(`Attempt ${attemptNumber}`);
        setSelectedAttemptId(attemptNumber.toString());
      } else {
        console.error('Failed to fetch attempt-specific data:', response.error);
        showNotification(response.error || 'Failed to load attempt data.', true);
        setError(response.error || 'Failed to load attempt data');
      }
    } catch (err) {
      console.error('Error fetching attempt-specific data:', err);
      showNotification(err.message || 'An error occurred while loading attempt data.', true);
      setError(err.message || 'An error occurred while loading attempt data');
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  }, [session?.accessToken, assessmentId, learnerId, showNotification]);

  // Fetch assessment data
  const fetchAssessmentData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (!session?.accessToken) {
        throw new Error('No authentication token available');
      }

      console.log('Fetching learner assessment data for:', { learnerId, assessmentId, source });
      
      // Use the working learnerAssessmentDashboard API for both scenarios
      // The AssessmentlearnerDashboard endpoint returns 404, so we use the working one
      console.log('Using learnerAssessmentDashboard API (working endpoint)');
      // Get date parameters from URL query params
      // Robustly parse date parameters from either 'startDate'/'endDate' or legacy 'param' format in URL
      let startDate = searchParams?.get('startDate');
      let endDate = searchParams?.get('endDate');
      const paramString = searchParams?.get('param');

      // If param is set, try to parse it (should be JSON-encoded string for this dashboard)
      if (paramString && (!startDate || !endDate)) {
        try {
          // Try to decode param as JSON: e.g. {"start_date":"2024-05-01","end_date":"2024-05-31"}
          const paramObj = JSON.parse(decodeURIComponent(paramString));
          if (!startDate && paramObj.start_date) startDate = paramObj.start_date;
          if (!endDate && paramObj.end_date) endDate = paramObj.end_date;
        } catch (err) {
          // If not valid JSON, fallback to ampersand split (for legacy param style)
          try {
            const paramPairs = decodeURIComponent(paramString)
              .split('&')
              .map(part => part.split('='));
            const paramObj = {};
            for (const [key, val] of paramPairs) {
              if (key) paramObj[key] = val;
            }
            if (!startDate && paramObj.start_date) startDate = paramObj.start_date;
            if (!endDate && paramObj.end_date) endDate = paramObj.end_date;
          } catch (err2) {
            console.error('Failed to parse date param:', err, err2);
          }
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

      const response = await getAssessmentLearnerDashboard(session, assessmentId, learnerId, dateParams);
      
      if (response.success) {
        console.log('Full API response:', response);
        console.log('Response data:', response.data);
        console.log('Nested data:', response.data?.data);
        
        // The API response structure from the backend is: { message: "...", data: { ... } }
        // But the API function returns: { success: true, data: res.data }
        // So response.data is the backend response: { message: "...", data: { ... } }
        // We need to access response.data.data
        const apiData = response.data.data;
        console.log('Setting assessment data to:', apiData);
        
        // Check if API data exists and has content
        if (apiData && (apiData.questions?.length > 0 || apiData.current_assessment_details || apiData.learner_overview)) {
          setAssessmentData(apiData);
          
          // Determine the last attempt number
          let lastAttemptNumber = null;
          
          if (apiData.current_assessment_details?.current_attempt) {
            // Use current_attempt from assessment details
            lastAttemptNumber = apiData.current_assessment_details.current_attempt;
          } else if (apiData.attempt_history && apiData.attempt_history.length > 0) {
            // Find the current attempt marked as is_current, or the highest attempt number
            const currentAttempt = apiData.attempt_history.find(a => a.is_current);
            if (currentAttempt) {
              lastAttemptNumber = currentAttempt.attempt_number;
            } else {
              // Find the highest attempt number
              const sortedAttempts = [...apiData.attempt_history].sort((a, b) => b.attempt_number - a.attempt_number);
              lastAttemptNumber = sortedAttempts[0]?.attempt_number;
            }
          }
          
          // If we have a last attempt number, automatically fetch its data
          if (lastAttemptNumber) {
            console.log('Auto-fetching last attempt data:', lastAttemptNumber);
            setSelectedAttempt(`Attempt ${lastAttemptNumber}`);
            setSelectedAttemptId(lastAttemptNumber.toString());
            
            // Fetch the last attempt's detailed data (without showing loading spinner)
            // This will update the questions and assessment details with attempt-specific data
            fetchAttemptData(lastAttemptNumber, false).catch(err => {
              console.error('Error auto-fetching last attempt data:', err);
              // If attempt-specific fetch fails, still show the dashboard data
              if (apiData?.questions) {
                setFilteredQuestions(apiData.questions);
              }
            });
          } else {
            // No attempt history, just use the dashboard data as-is
            if (apiData?.questions) {
              setFilteredQuestions(apiData.questions);
            }
          }
        } else {
          // No data found, show API message if available
          const errorMessage = response.data?.message || apiData?.message || 'No assessment attempts found for this learner for the specified assessment.';
          showNotification(errorMessage, true);
          setError(errorMessage);
          setAssessmentData(null);
          setFilteredQuestions([]);
        }
      } else {
        const errorMessage = response.error || response.data?.message || 'Failed to load learner assessment data.';
        console.error('API failed:', errorMessage);
        showNotification(errorMessage, true);
        setError(errorMessage);
        setAssessmentData(null);
        setFilteredQuestions([]);
      }
    } catch (err) {
      console.error('Error fetching learner assessment data:', err);
      // Show API message if available, otherwise show default error
      const errorMessage = err.response?.data?.message || err.message || 'Unable to load learner assessment data.';
      showNotification(errorMessage, true);
      setError(errorMessage);
      setAssessmentData(null);
      setFilteredQuestions([]);
    } finally {
      setLoading(false);
    }
  }, [learnerId, assessmentId, session?.accessToken, source, showNotification, fetchAttemptData]);

  useEffect(() => {
    dispatch(setBackNavigation({ 
      isBackEnable: true, 
      label: source === 'assessment' ? "Assessment Report" : "Learner Performance Report",
      backUrl: source === 'assessment' 
        ? `/dashboard/reports/assessment/${assessmentId}` 
        : `/dashboard/reports/learner/${learnerId}`
    }));

    if (learnerId && assessmentId && session?.accessToken) {
      fetchAssessmentData();
    }
  }, [learnerId, assessmentId, session?.accessToken, dispatch, source, fetchAssessmentData]);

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

  // Handle search functionality
  const handleAdditionalAttemptsSubmit = async() => {
    console.log('Submitting additional attempts:', additionalAttempts);
    // Handle additional attempts submission

    if (additionalAttempts.numberOfAttempts) {
      try {
        let response = await addAssessmentLearnerAttempts(session, additionalAttempts.selectedAssessment, learnerId, {
          additional_attempts: additionalAttempts.numberOfAttempts,
          reason: "Technical issues during assessment"
        });
        console.log('Response:', response);
        if (response.success) {
          console.log('Additional attempts submitted successfully');
          showNotification(`Successfully added ${additionalAttempts.numberOfAttempts} additional attempt(s) for this assessment to learner ${learnerId}.`, false);
          // Reset the number of attempts input
          setAdditionalAttempts({ ...additionalAttempts, numberOfAttempts: 0 });
          // Refresh assessment data to show updated attempts
          fetchAssessmentData();
        } else {
          console.log('Additional attempts submitted failed');
          showNotification(response.error || 'Failed to add additional attempts. Please try again.', true);
        }
      } catch (err) {
        console.error('Error adding additional attempts:', err);
        showNotification(err.message || 'An error occurred while adding additional attempts. Please try again.', true);
      }
    } else {
      console.log('No number of attempts provided');
      showNotification('Please enter the number of attempts to add.', true);
    }
  };

  const handleSearch = useCallback((searchValue) => {
    setSearchTerm(searchValue);
    
    if (!assessmentData?.questions) {
      setFilteredQuestions([]);
      return;
    }

    if (!searchValue.trim()) {
      setFilteredQuestions(assessmentData.questions);
      return;
    }

    const filtered = assessmentData.questions.filter(question => 
      question.question?.toLowerCase().includes(searchValue.toLowerCase()) ||
      question.customid?.toLowerCase().includes(searchValue.toLowerCase()) ||
      question.id?.toString().includes(searchValue.toLowerCase())
    );
    
    setFilteredQuestions(filtered);
  }, [assessmentData?.questions]);

  // Handle attempt change - fetch data for selected attempt
  const handleAttemptChange = useCallback(async (attemptValue) => {
    // Extract attempt number from "Attempt 1", "Attempt 2", etc.
    const attemptNumber = attemptValue.replace('Attempt ', '').trim();
    await fetchAttemptData(attemptNumber, true);
  }, [fetchAttemptData]);

  // Handle question click
  const handleQuestionClick = useCallback((questionId, questionSlug, selectedAttemptId) => {
    console.log('Question ID:', questionId);
    console.log('Question Slug:', questionSlug);
    console.log('Assessment ID:', assessmentId);
    console.log('Assessment Title:', assessmentTitle);
    console.log('Learner ID:', learnerId);
    // Get the attempt id and send it to param
    // The selectedAttemptId should have the attempt id (string or number)
   
    // If you ever want to include more params, add here

  const attemptId = selectedAttemptId || selectedAttempt;
    router.push(`/dashboard/reports/learner/${learnerId}/question/${questionId}?questionSlug=${questionSlug}&assessmentId=${assessmentId}&title=${encodeURIComponent(assessmentTitle)}&attemptId=${attemptId}`);
  }, [router, learnerId, assessmentId]);

  // Handle back to reports
  const handleBackToReports = useCallback(() => {
    if (source === 'assessment') {
      router.push(`/dashboard/reports/assessment/${assessmentId}`);
    } else {
      router.push(`/dashboard/reports/learner/${learnerId}`);
    }
  }, [router, source, assessmentId, learnerId]);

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
    queryParams.set('assessmentId', assessmentId);
    
    // Get start and end date from URL params first
    let startDate = searchParams?.get('startDate');
    let endDate = searchParams?.get('endDate');
    
    // If dates not in URL params, try to get from assessment data
    if (!startDate || !endDate) {
      if (!startDate && assessmentData?.current_assessment_details?.attempted_date) {
        // Use attempted_date as start date
        const attemptedDate = new Date(assessmentData.current_assessment_details.attempted_date);
        if (!isNaN(attemptedDate.getTime())) {
          startDate = attemptedDate.toISOString().split('T')[0];
        }
      } else if (!startDate && assessmentData?.attempt_info?.attempted_date) {
        // Fallback to attempt_info attempted_date
        const attemptedDate = new Date(assessmentData.attempt_info.attempted_date);
        if (!isNaN(attemptedDate.getTime())) {
          startDate = attemptedDate.toISOString().split('T')[0];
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
    
    const url = `/dashboard/reports/email-scheduler/learner-assessment${queryParams.toString() ? '?' + queryParams.toString() : ''}`;
    router.push(url);
  }, [router, learnerId, assessmentId, searchParams, assessmentData, getTodayDate]);

  // Handle export functionality
  const handleExport = useCallback(async (format) => {
    if (!session?.accessToken || !assessmentId || !learnerId) {
      showNotification('Unable to export: Missing authentication or required parameters.', true);
      return;
    }
    
    try {
      console.log('=== EXPORTING LEARNER ASSESSMENT REPORT ===');
      console.log('Assessment ID:', assessmentId);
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
      const response = await downloadLearnerAssessmentReport(session, assessmentId, learnerId, format, dateParamsStr);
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
        
        const blob = new Blob([response.data], { type: mimeType });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `learner-${learnerId}-assessment-${assessmentId}-report.${fileExtension}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        
        console.log(`Learner assessment report downloaded successfully as ${format}`);
        showNotification(`Learner assessment report exported as ${format.toUpperCase()}.`, false);
      } else {
        console.error('Failed to export learner assessment report:', response.error);
        console.error('Response details:', response.details);
        console.error('Response status:', response.status);
        const apiErrorMessage = response.details?.message || response.details?.error || response.error;
        showNotification(apiErrorMessage || 'Failed to export learner assessment report. Please try again.', true);
      }
    } catch (err) {
      console.error('Error exporting learner assessment report:', err);
      console.error('Error details:', err.response?.data);
      console.error('Error status:', err.response?.status);
      const apiMessage = err.response?.data?.message || err.response?.data?.error || err.message;
      showNotification(apiMessage || 'An error occurred while exporting the report.', true);
    }
  }, [session?.accessToken, learnerId, assessmentId, showNotification]);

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

  if (loading) {
    return (
      <div className="p-6 bg-gray-50 min-h-screen">
        <div className="mx-auto pr-6 pl-6">
          <LoadingSpinner message="Loading assessment details..." />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-gray-50 min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-2xl font-semibold mb-4">Error loading assessment data</div>
          <div className="text-red-600 text-lg mb-6 font-medium">{error}</div>
          <button
            onClick={() => {
              if (source === 'assessment') {
                router.push(`/dashboard/reports/assessment/${assessmentId}`);
              } else {
                router.push(`/dashboard/reports/learner/${learnerId}`);
              }
            }}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Back to {source === 'assessment' ? 'Assessment Report' : 'Learner Report'}
          </button>
        </div>
      </div>
    );
  }

  if (!assessmentData) {
    return (
      <div className="p-6 bg-gray-50 min-h-screen">
        <div className="mx-auto pr-6 pl-6">
          <div className="text-center py-12">
            <div className="text-gray-400 text-6xl mb-4">❌</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">Assessment Not Found</h3>
            <p className="text-gray-500 mb-4">The requested assessment could not be found.</p>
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
            ← Back to {source === 'assessment' ? 'Assessment Report' : 'Learner Report'}
          </button> */}
          
          
        </div>

        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xl font-bold text-gray-800 mb-2">Learner Performance Report</p>
            <p className="text-gray-600">Comprehensive overview of learner performance metrics.</p>
          </div>
          {assessmentData && (
            <div className="flex gap-2 mt-4 sm:mt-0 sm:ml-4">
              <button
                onClick={handleAddReportToSchedule}
                className="button_gen"
                title="Schedule this learner assessment report to be sent via email"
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
                  <h3 className="text-lg font-semibold mb-1" style={{ color: '#222' }}>{assessmentData?.learner_overview?.profile?.name }</h3>
                <p className="text-sm mb-1" style={{ color: '#666' }}><strong>User ID:</strong> {assessmentData?.learner_overview?.profile?.user_id }</p>
                <p className="text-sm" style={{ color: '#666' }}><strong>Joined:</strong> {assessmentData?.learner_overview?.profile?.joined_date }</p>
              </div>
            </div>

            {/* Right Section - Stats (flex: 3) */}
            <div className="flex-[3] border-l border-gray-200 pl-6">
              {/* Assessment Section - Row 1 */}
              <div className="mb-6">
                {/* Assessment Button and Metrics in One Row */}
                <div className="flex items-stretch gap-0">
                <div className="relative flex items-center text-white font-bold text-xs px-4 py-1.5 rounded-l-md 
    after:content-[''] after:absolute after:top-1/2 after:-right-2 after:-translate-y-1/2
    after:border-t-[8px] after:border-b-[8px] after:border-l-[8px] after:border-t-transparent after:border-b-transparent after:border-l-blue-700"
    style={{ backgroundColor: '#3685C0', minWidth: "100px", maxHeight: "36px", marginRight: "20px" }}>
                  Assessment
                </div>
                  
                  {/* Assessment Metrics with Dividers */}
                  <div className="flex flex-col justify-center items-start text-left px-4 py-3 border-l border-gray-200 flex-1">
                    <span className="text-sm mb-1" style={{ color: '#888' }}>Attempt Left</span>
                    <span className="font-semibold text-lg" style={{ color: '#3685C0' }}>{Number(assessmentData?.current_assessment_details?.max_attempts || assessmentData?.current_assessment_details?.original_attempt_limit) - (assessmentData?.attempt_info?.attempt_number || 0)}</span>
                  </div>
                  <div className="flex flex-col justify-center items-start text-left px-4 py-3 border-l border-gray-200 flex-1">
                    <span className="text-sm mb-1" style={{ color: '#888' }}>Average Score</span>
                    
                    <span className="font-semibold text-lg" style={{ color: '#3685C0' }}>{
                    (typeof assessmentData?.learner_overview?.assessment_metrics?.average_score === 'string'
                        ? assessmentData.learner_overview.assessment_metrics.average_score.replace('%', '')
                        : assessmentData?.learner_overview?.assessment_metrics?.average_score) || '0/100'}</span>
                  </div>
                  <div className="flex flex-col justify-center items-start text-left px-4 py-3 border-l border-gray-200 flex-1">
                    <span className="text-sm mb-1" style={{ color: '#888' }}>Assessments Taken</span>
                    <span className="font-semibold text-lg" style={{ color: '#3685C0' }}>{assessmentData?.learner_overview?.assessment_metrics?.assessments_taken }</span>
                  </div>
                </div>
              </div>

              
            </div>
          </div>
        </div>

       

        {/* Assessment Overview Card */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
        {/* Assessment Header Card */}
         {/* Notification Bar */}
  
<div className="bg-blue-50 border border-blue-100 rounded-lg p-4 mb-6 grid w-full gap-5">
  <div className="flex">

  {/* Left Section - ID Badge */}
  <div className="flex gap-2  flex-col">
    <div className="flex gap-2">

    <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-xs font-medium">
      {assessmentData?.current_assessment_details?.custom_id || assessmentData?.current_assessment_details?.id || `ASM${String(assessmentId).padStart(4, '0')}`}
    </span>
    <h2 className=" text-center mb-1">
      {assessmentData?.current_assessment_details?.title || assessmentTitle}
    </h2>
    </div>
    <p>
        Attempted Date:{" "}
        <span className="font-semibold">
          {assessmentData?.attempt_info?.attempted_date ?? assessmentData?.current_assessment_details?.attempted_date ?? "N/A"}
        </span>
      </p>
  </div>

   {/* Middle Section - Title + Details */}
   <div className="flex-1 px-6 flex items-end justify-center">
       <p>
         Total Questions:{" "}
         <span className="font-semibold">
           {assessmentData?.current_assessment_details?.total_questions ||
             assessmentData?.questions?.length ||
             0}
         </span>
       </p>
   </div>

  {/* Right Section - Marks */}
  <div className="grid text-right gap-2">
    <div className="flex gap-2">

      <span>Marks Obtained</span>
    <div className="bg-teal-600 text-white px-4 py-1.5 rounded-md text-sm font-semibold inline-block">
      {assessmentData?.attempt_info?.marks_obtained ?? assessmentData?.current_assessment_details?.marks_obtained ?? 0}
    </div>
    </div>
    <div className="flex gap-2">

    <p className="text-sm text-gray-700 mt-1">
      Correct Answers:{" "}
      <span className="text-teal-600 font-medium">
        {assessmentData?.attempt_info?.correct_answers ?? assessmentData?.current_assessment_details?.correct_answers ?? 0}
      </span>
    </p>
    </div>
  
  </div>
  </div>
  <div className="flex">

          <div className="flex items-end space-x-4 gap-8">
          <h2 className="text-lg font-semibold mb-4">Add Additional Attempts</h2>
            
            
            <div className="flex gap-2 items-center">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Number of Attempts
              </label>
              <InputBox
                type="number"
                 inputText={additionalAttempts.numberOfAttempts}
                 onChangeValue={(value) => {
                   // Allow empty string for clearing
                   if (value === '' || value === null || value === undefined) {
                     setAdditionalAttempts({ ...additionalAttempts, numberOfAttempts: '' });
                     return;
                   }
                   
                   // Remove any non-numeric characters
                   const numericValue = value.toString().replace(/[^0-9]/g, '');
                   
                   // If empty after cleaning, allow it
                   if (numericValue === '') {
                     setAdditionalAttempts({ ...additionalAttempts, numberOfAttempts: '' });
                     return;
                   }
                   
                   // Limit to maximum 2 digits - truncate if more than 2 digits
                   if (numericValue.length > 2) {
                     // Take only first 2 digits
                     const truncated = numericValue.substring(0, 2);
                     const numValue = parseInt(truncated) || 0;
                     if (numValue > 99) {
                       // If truncated value is still > 99, set to 99
                       setAdditionalAttempts({ ...additionalAttempts, numberOfAttempts: '99' });
                     } else {
                       setAdditionalAttempts({ ...additionalAttempts, numberOfAttempts: truncated });
                     }
                     return;
                   }
                   
                   // Check if numeric value exceeds 99
                   const numValue = parseInt(numericValue) || 0;
                   if (numValue > 99) {
                     // Don't update if exceeding 99
                     return;
                   }
                   
                   setAdditionalAttempts({ ...additionalAttempts, numberOfAttempts: numericValue });
                 }}
                placeholder="Enter value"
                classList="w-full"
                needValue={true}
                maxValue={99}
                min={0}
              />
            </div>
            
            <Button
              text="Submit"
               onClicked={() => handleAdditionalAttemptsSubmit()}
              classList="button_gen"
              tooltip="Submit additional attempts for this learner"
            />
          </div>
  </div>
</div>


  {/* Add Additional Attempts Section */}
  {/* <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6"> */}
          
        {/* </div> */}

{/* Controls (Attempts + Search) */}
<div 
  className="flex items-center justify-between mb-6"
  onKeyDown={(e) => {
    if (e.key === 'Enter' && e.target.tagName !== 'INPUT') {
      e.preventDefault();
      e.stopPropagation();
    }
  }}
>
  {/* Attempts Dropdown */}
  <div>
    <label className="block text-sm font-medium text-gray-700 mb-2">Attempt(s)</label>
    <select
      value={selectedAttempt}
      onChange={(e) => handleAttemptChange(e.target.value)}
      className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
    >
      {assessmentData?.attempt_history?.map((attempt) => (
        <option key={attempt.attempt_number} value={`Attempt ${attempt.attempt_number}`}>
          Attempt {attempt.attempt_number}
        </option>
      )) || (
        <>
          <option value="Attempt 1">Attempt 1</option>
          <option value="Attempt 2">Attempt 2</option>
          <option value="Attempt 3">Attempt 3</option>
        </>
      )}
    </select>
  </div>

  {/* Search Input */}
  <form
    onSubmit={(e) => {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }}
    onKeyDown={(e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    }}
    className="relative"
    noValidate
  >
    <input
      ref={searchInputRef}
      type="text"
      placeholder="Search"
      value={searchTerm}
      autoComplete="off"
      role="searchbox"
      name="search"
      onChange={(e) => {
        e.stopPropagation();
        const value = e.target.value;
        handleSearch(value);
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          return false;
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
      }}
      className="border border-gray-300 rounded-md px-3 py-2 pl-10 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
    />
    <svg
      className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400"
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
  </form>
</div>

          {/* Questions Table */}
          <div>
            <h2 className="text-lg font-semibold text-gray-800 mb-4">
              Question Performance {filteredQuestions.length > 0 && `(${filteredQuestions.length})`}
            </h2>
          
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-medium text-gray-700">ID</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Question Text (Preview)</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Overall Difficulty Index</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredQuestions.length > 0 ? (
                    filteredQuestions.map((question, index) => (
                      <tr 
                        key={question.id || index} 
                        className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer"
                        onClick={() => handleQuestionClick(question.id, question.slug, selectedAttemptId)}
                      >
                        <td className="py-3 px-4 text-gray-800">{question.customid || `QL${String(question.id || index + 1).padStart(4, '0')}`}</td>
                        <td className="py-3 px-4 text-gray-800">
                          <div className="max-w-md">
                            <p className="text-sm" dangerouslySetInnerHTML={{ 
                              __html: question.question?.replace(/<[^>]*>/g, '') || 'No question text available'
                            }}></p>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-gray-800">
                          <span className={`px-2 py-1 rounded text-xs font-medium text-weight-bold `}>
                            {question.overall_difficulty_index || 'N/A'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-1 rounded text-xs font-medium text-weight-bold ${
                            question.status === 'Correct'
                              ? ' text-teal-600'
                              : question.status === 'Incorrect'
                              ? ' text-red-600'
                              : question.status === 'Not Answered'
                              ? ' text-amber-400'
                              : ' text-gray-600'
                          }`}>
                            {question.status || 'N/A'}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4" className="py-8 px-4 text-center text-gray-500">
                        {searchTerm ? 'No questions found matching your search.' : 'No questions found for this assessment.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

         {/* Assessment Performance Overview */}
         {assessmentData?.assessment_performance_overview && (
          <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">Assessment Performance Overview</h2>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Assessment ID</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Title</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Attempts Made</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Attempt Date</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Score Achieved</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {assessmentData.assessment_performance_overview.map((assessment, index) => (
                    <tr key={assessment.id || index} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 text-gray-800">{assessment.custom_id || assessment.id || 'N/A'}</td>
                      <td className="py-3 px-4 text-gray-800 cursor-pointer" onClick={() => 

                        {
                          const startDate = searchParams?.get('startDate') || null;
                          const endDate = searchParams?.get('endDate') || null;
                          const dateParams = {};
                          if (startDate) {
                            dateParams.start_date = startDate;
                          }
                          if (endDate) {
                            dateParams.end_date = endDate;
                          }
                          // Serialize dateParams as JSON string before encoding
                          const dateParamsStr = encodeURIComponent(JSON.stringify(dateParams));
                          const queryParams = new URLSearchParams();
                          queryParams.set('title', assessment.title);
                          queryParams.set('source', 'assessment');
                          queryParams.set('param', dateParamsStr);
                          if (startDate) {
                            queryParams.set('startDate', startDate);
                          }
                          if (endDate) {
                            queryParams.set('endDate', endDate);
                          }
                         const learnerId = assessmentData?.learner_overview?.profile?.id; 
                         console.log('🔄 learnerId ---> ', learnerId);
                         console.log('🔄 assessment.id ---> ', assessment.id);
                         console.log('🔄 queryParams ---> ', queryParams.toString());
    router.push(`/dashboard/reports/learner/${learnerId}/assessment/${assessment.id}?${queryParams.toString()}`);

                        }
                      }>{assessment.title || 'N/A'}</td>
                      <td className="py-3 px-4 text-gray-800">{assessment.attempts_made || 'N/A'}</td>
                      <td className="py-3 px-4 text-gray-800">{assessment.attempt_date || 'N/A'}</td>
                      <td className="py-3 px-4 text-gray-800">{assessment.score_achieved || 'N/A'}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-1 rounded text-xs font-medium text-weight-bold ${
                          assessment.status === 'Completed' || assessment.status === 'Pass'
                            ? ' text-teal-600' 
                            : assessment.status === 'Fail'
                            ? ' text-red-600'
                            : assessment.status === 'In_progress'
                            ? ' text-amber-400'
                            : 'text-gray-800'
                        }`}>
                          {assessment.status ? assessment.status.replace('_', ' ').toUpperCase() : 'N/A'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* OJT Task List Overview */}
        {assessmentData?.ojt_task_list_overview  && (
          <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">OJT Task List Overview</h2>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Task ID</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700" >Task Title</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Status</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Completion Date</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Score</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-700">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {assessmentData.ojt_task_list_overview.map((task, index) => (
                    <tr key={task.id || index} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 text-gray-800">{task.custom_id || task.id || task.task_id || 'N/A'}</td>
                      <td className="py-3 px-4 text-gray-800 cursor-pointer"  onClick={() => {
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
                                  `/dashboard/reports/learner/${assessmentData?.learner_overview?.profile?.id}/ojt/${task.id}?title=${encodeURIComponent(task.title || task.name || task.title)}&source=ojt&param=${encodeURIComponent(paramString)}`
                                );
                              }}>{task.title || task.task_title || 'N/A'}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          task.status === 'completed' 
                            ? 'bg-green-100 text-green-800' 
                            : task.status === 'failed'
                            ? 'bg-red-100 text-red-800'
                            : task.status === 'in_progress'
                            ? 'bg-orange-100 text-orange-800'
                            : task.status === 'pending'
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {task.status ? task.status.replace('_', ' ').toUpperCase() : 'N/A'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-gray-800">{task.completion_date || task.completed_date || 'N/A'}</td>
                      <td className="py-3 px-4 text-gray-800">{task.score || task.score_achieved || 'N/A'}</td>
                      <td className="py-3 px-4 text-gray-800">{task.duration || task.time_taken || 'N/A'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

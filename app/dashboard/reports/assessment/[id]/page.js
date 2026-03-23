"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";

import Button from "@/components/Button";
import DropDownButton from "@/components/DropDownButton";
import AverageScoreTrendChart from "@/components/AverageScoreTrendChart";
import DifficultyAnalysisChart from "@/components/DifficultyAnalysisChart";
import ScoreDistributionChart from "@/components/ScoreDistributionChart";
import TableWithFilters from "@/app/dashboard/components/TableWithFilters";
import { hideLoader, setBackNavigation, showLoader } from "@/store/slices/global";
import { useDispatch } from "react-redux";
import { 
  getAssessmentDashboard, 
  getLearnerPerformanceData, 
  getQuestionsData, 
  getAssessmentChartsData,
  downloadAssessmentReport
} from "@/modules/report/api";

export default function AssessmentDetailPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();
  const assessmentId = params.id;
  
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
  const [assessmentData, setAssessmentData] = useState(null);
  const [learnerPerformanceData, setLearnerPerformanceData] = useState([]);
  const [questionsData, setQuestionsData] = useState([]);
  const [chartsData, setChartsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const dispatch = useDispatch();
  // Function to fetch assessment dashboard data from API
  const fetchAssessmentData = async () => {
    if (!session?.accessToken || !assessmentId) return;
    
    try {
      setLoading(true);
      setError(null);
    dispatch(setBackNavigation({ isBackEnable: true, label: "Back to Assessment Reports" }));

      console.log('=== FETCHING ASSESSMENT DASHBOARD DATA ===');
      console.log('Assessment ID:', assessmentId);
      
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
      
      const response = await getAssessmentDashboard(session, assessmentId, dateParams);
      console.log('Assessment dashboard API response:', response);
      
      if (response.success && response.data) {
        console.log('Assessment data received:', response.data);
        
        // The actual data structure is response.data (not nested in data.data)
        const actualData = response.data.data;
        console.log('Actual data extracted:', actualData);
        
        // Check if data is empty or null
        if (!actualData || (!actualData.assessment && !actualData.kpis && !actualData.charts && !actualData.learner_performance && !actualData.questions_analysis)) {
          // No data found, show API message if available
          const apiMessage = response.data?.message || response.data?.data?.message || 'No assessment data found.';
          console.log('No data found, showing API message:', apiMessage);
          setError(apiMessage);
          setAssessmentData(null);
        } else {
          setAssessmentData(actualData);
          
          // Set charts data from API response
          if (actualData.charts) {
            console.log('Setting charts data from API:', actualData.charts);
            setChartsData(actualData.charts);
          } else {
            console.log('No charts data in API response');
          }
          
          // Set learner performance data from API response
          if (actualData.learner_performance) {
            console.log('Setting learner performance data from API:', actualData.learner_performance);
            setLearnerPerformanceData(actualData.learner_performance);
          } else {
            console.log('No learner performance data in API response');
          }
          
          // Set questions data from API response
          if (actualData.questions_analysis) {
            console.log('Setting questions data from API:', actualData.questions_analysis);
            setQuestionsData(actualData.questions_analysis);
          } else {
            console.log('No questions data in API response');
          }
        }
      } else {
        console.error('Failed to fetch assessment data:', response.error);
        // Show API message if available, otherwise show default error
        const apiMessage = response.data?.message || response.error || 'Failed to fetch assessment data';
        setError(apiMessage);
        
        // DUMMY DATA COMMENTED OUT - Using actual API data only
        // setAssessmentData({
        //   assessment: {
        //     id: assessmentId,
        //     custom_id: `ASM${String(assessmentId).padStart(4, '0')}`,
        //     title: "Assessment Alpha",
        //     is_graded: true,
        //     pass_score_percentage: 50
        //   },
        //   kpis: {
        //     completion_rate: 96,
        //     total_attempts: 120,
        //     top_score: 98,
        //     lowest_score: 45,
        //     success_rate: 85,
        //     average_score: 72.5,
        //     average_completion_time: 55,
        //     drop_off_rate: 12
        //   }
        // });
        setAssessmentData(null); // Set to null if API fails
      }
    } catch (err) {
      console.error('Error fetching assessment data:', err);
      // Show API message if available, otherwise show default error
      const apiMessage = err.response?.data?.message || err.message || 'An unexpected error occurred';
      setError(apiMessage);
      
      // DUMMY DATA COMMENTED OUT - Using actual API data only
      // setAssessmentData({
      //   assessment: {
      //   id: assessmentId,
      //     custom_id: `ASM${String(assessmentId).padStart(4, '0')}`,
      //     title: "Assessment Alpha",
      //     is_graded: true,
      //     pass_score_percentage: 50
      //   },
      //   kpis: {
      //     completion_rate: 96,
      //     total_attempts: 120,
      //     top_score: 98,
      //     lowest_score: 45,
      //     success_rate: 85,
      //     average_score: 72.5,
      //     average_completion_time: 55,
      //     drop_off_rate: 12
      //   }
      // });
      setAssessmentData(null); // Set to null on error
    } finally {
      setLoading(false);
    }
  };

  // Function to fetch learner performance data
  const fetchLearnerPerformanceData = async () => {
    if (!session?.accessToken || !assessmentId) return;
    
    try {
      console.log('=== FETCHING LEARNER PERFORMANCE DATA ===');
      const response = await getLearnerPerformanceData(session, assessmentId);
      console.log('Learner performance API response:', response);
      
      if (response.success && response.data) {
        console.log('Learner performance data received:', response.data);
        setLearnerPerformanceData(response.data);
      } else {
        console.log('Using fallback learner performance data');
        // Keep existing dummy data as fallback
      }
    } catch (err) {
      console.error('Error fetching learner performance data:', err);
      // Keep existing dummy data as fallback
    }
  };

  // Function to fetch questions data
  const fetchQuestionsData = async () => {
    if (!session?.accessToken || !assessmentId) return;
    
    try {
      console.log('=== FETCHING QUESTIONS DATA ===');
      const response = await getQuestionsData(session, assessmentId);
      console.log('Questions API response:', response);
      
      if (response.success && response.data) {
        console.log('Questions data received:', response.data);
        setQuestionsData(response.data);
      } else {
        console.log('Using fallback questions data');
        // Keep existing dummy data as fallback
      }
    } catch (err) {
      console.error('Error fetching questions data:', err);
      // Keep existing dummy data as fallback
    }
  };

  // Function to fetch charts data
  const fetchChartsData = async () => {
    if (!session?.accessToken || !assessmentId) return;
    
    try {
      console.log('=== FETCHING CHARTS DATA ===');
      const response = await getAssessmentChartsData(session, assessmentId);
      console.log('Charts API response:', response);
      
      if (response.success && response.data) {
        console.log('Charts data received:', response.data);
        setChartsData(response.data);
      } else {
        console.log('Using fallback charts data');
        // Keep existing dummy data as fallback
      }
    } catch (err) {
      console.error('Error fetching charts data:', err);
      // Keep existing dummy data as fallback
    }
  };

  useEffect(() => {
    fetchAssessmentData();
  }, [assessmentId, session?.accessToken, searchParams]);

  const handleAddToSchedule = () => {
    // Get current learner IDs from learner performance data if available
    const learnerIds = learnerPerformanceDataToUse.map(learner => learner.id).join(',');
    const queryParams = new URLSearchParams();
    // if (learnerIds) {
    //   queryParams.set('learnerIds', learnerIds);
    // }
    
    // Send assessment id in param
    queryParams.set('assessmentId', assessmentId);
    
    // Add start and end date from URL params if available
    const startDate = searchParams?.get('startDate');
    const endDate = searchParams?.get('endDate');
    if (startDate) {
      queryParams.set('startDate', startDate);
    }
    if (endDate) {
      queryParams.set('endDate', endDate);
    }
    
    const url = `/dashboard/reports/email-scheduler/assessment${queryParams.toString() ? '?' + queryParams.toString() : ''}`;
    router.push(url);
  };

  const handleExport = async (format) => {
    if (!session?.accessToken || !assessmentId) {
      //alert('Unable to export: Missing authentication or assessment ID');
      return;
    }
    
    try {
      console.log('=== EXPORTING ASSESSMENT REPORT ===');
      console.log('Assessment ID:', assessmentId, assessmentData?.assessment?.custom_id);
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
      const response = await downloadAssessmentReport(session, assessmentId, format, dateParamsStr);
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
        link.download = `assessment-${assessmentData?.assessment?.custom_id}-report.${fileExtension}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        
        console.log(`Assessment report downloaded successfully as ${format}`);
      } else {
        console.error('Failed to export assessment report:', response.error);
        //alert('Failed to export assessment report: ' + (response.error || 'Unknown error'));
      }
    } catch (err) {
      console.error('Error exporting assessment report:', err);
      //alert('An error occurred while exporting the report');
    }
  };

  // Charts data - use API data only
  const assessmentScoreTrendData = chartsData?.score_trend ? 
    chartsData.score_trend.map(item => ({
      month: item.month,
      score: item.score || 0
    })) : [];

  // Initialize Difficulty Analysis with zero values for all categories if no data
  const defaultDifficultyCategories = [
    { difficulty: 'Easy', color: "#22c55e" },
    { difficulty: 'Medium', color: "#eab308" },
    { difficulty: 'Hard', color: "#f97316" },
    { difficulty: 'Very Hard', color: "#dc2626" }
  ];

  const assessmentDifficultyData = chartsData?.difficulty_analysis && chartsData.difficulty_analysis.length > 0
    ? chartsData.difficulty_analysis.map(item => ({
        category: item.difficulty,
        value: item.count || 0,
        color: item.difficulty === 'Easy' ? "#22c55e" :
               item.difficulty === 'Medium' ? "#eab308" :
               item.difficulty === 'Hard' ? "#f97316" : 
               item.difficulty === 'Very Hard' ? "#dc2626" : "#ef4444"
      }))
    : defaultDifficultyCategories.map(item => ({
        category: item.difficulty,
        value: 0,
        color: item.color
      }));

  // Initialize Score Distribution with zero values for all ranges if no data
  const defaultScoreRanges = [
    { range: "0-20" },
    { range: "21-40" },
    { range: "41-60" },
    { range: "61-80" },
    { range: "81-100" }
  ];

  const assessmentScoreDistributionData = chartsData?.score_distribution && chartsData.score_distribution.length > 0
    ? chartsData.score_distribution.map(item => ({
        range: item.range.replace('%', ''), // Remove % from "0-20%" to make it "0-20"
        value: item.count || 0,
        color: "#3b82f6"
      }))
    : defaultScoreRanges.map(item => ({
        range: item.range,
        value: 0,
        color: "#3b82f6"
      }));

  // Debug logging for charts data (API data only)
  // console.log('=== CHARTS DATA DEBUG (API ONLY) ===');
  // console.log('Charts data from API:', chartsData);
  // console.log('Score trend data (API only):', assessmentScoreTrendData);
  // console.log('Difficulty analysis data (API only):', assessmentDifficultyData);
  // console.log('Score distribution data (API only):', assessmentScoreDistributionData);
  
  // Check if we have data with zero values
  console.log('=== ZERO VALUE CHECK ===');
  console.log('Score trend has data:', assessmentScoreTrendData.length > 0);
  console.log('Score trend all zeros:', assessmentScoreTrendData.every(item => item.score === 0));
  console.log('Difficulty analysis has data:', assessmentDifficultyData.length > 0);
  console.log('Difficulty analysis all zeros:', assessmentDifficultyData.every(item => item.value === 0));
  console.log('Score distribution has data:', assessmentScoreDistributionData.length > 0);
  console.log('Score distribution all zeros:', assessmentScoreDistributionData.every(item => item.value === 0));
  
  // Check if chartsData exists and has the expected structure
  // console.log('=== CHART RENDERING CONDITIONS ===');
  // console.log('chartsData exists:', !!chartsData);
  // console.log('chartsData.score_trend exists:', !!chartsData?.score_trend);
  // console.log('chartsData.score_trend length:', chartsData?.score_trend?.length);
  // console.log('chartsData.difficulty_analysis exists:', !!chartsData?.difficulty_analysis);
  // console.log('chartsData.difficulty_analysis length:', chartsData?.difficulty_analysis?.length);
  // console.log('chartsData.score_distribution exists:', !!chartsData?.score_distribution);
  // console.log('chartsData.score_distribution length:', chartsData?.score_distribution?.length);
  
  // Additional debugging for the specific API response structure
  if (chartsData) {
    console.log('=== API RESPONSE STRUCTURE DEBUG ===');
    console.log('Score trend from API:', chartsData.score_trend);
    console.log('Difficulty analysis from API:', chartsData.difficulty_analysis);
    console.log('Score distribution from API:', chartsData.score_distribution);
    
    // Show processed data
    console.log('=== PROCESSED CHART DATA (NO DUMMY DATA) ===');
    console.log('Processed score trend:', assessmentScoreTrendData);
    console.log('Processed difficulty analysis:', assessmentDifficultyData);
    console.log('Processed score distribution:', assessmentScoreDistributionData);
  } else {
    console.log('No charts data available from API - charts will show empty state');
  }

  // Learner Performance Summary Data - use API data, fallback to dummy data if no API data
  console.log('=== LEARNER PERFORMANCE DATA DEBUG ===');
  console.log('API learner performance data length:', learnerPerformanceData.length);
  console.log('API learner performance data:', learnerPerformanceData);
  
  // Dummy data as fallback when no API data is available
  const dummyLearnerPerformanceData = [
    {
      id: "1",
      name: "John Doe",
      attemptsMade: "1/2",
      lastAttemptDate: "2025-05-15",
      scoreAchieved: 85,
      percentile: "92%",
      completionTime: "45 mins",
      status: "Pass"
    },
    {
      id: "STU0002",
      name: "Priya Singh",
      attemptsMade: "1/2",
      lastAttemptDate: "2025-05-15",
      scoreAchieved: 92,
      percentile: "92%",
      completionTime: "45 mins",
      status: "Pass"
    },
    {
      id: "STU0003",
      name: "Rohan Mehta",
      attemptsMade: "2/2",
      lastAttemptDate: "2025-05-15",
      scoreAchieved: 70,
      percentile: "92%",
      completionTime: "45 mins",
      status: "Pass"
    },
    {
      id: "STU0004",
      name: "Sneha Patel",
      attemptsMade: "1/2",
      lastAttemptDate: "2025-05-15",
      scoreAchieved: null,
      percentile: null,
      completionTime: "20 mins (In Progress)",
      status: null
    },
    {
      id: "STU0005",
      name: "Vikram Kumar",
      attemptsMade: "1/2",
      lastAttemptDate: "2025-05-15",
      scoreAchieved: 60,
      percentile: "92%",
      completionTime: "45 mins",
      status: "Pass"
    },
    {
      id: "STU0006",
      name: "Karan Gill",
      attemptsMade: "1/2",
      lastAttemptDate: "2025-05-15",
      scoreAchieved: 35,
      percentile: "92%",
      completionTime: "45 mins",
      status: "Fail"
    },
    {
      id: "STU0007",
      name: "Anita Desai",
      attemptsMade: "0/2",
      lastAttemptDate: null,
      scoreAchieved: null,
      percentile: null,
      completionTime: null,
      status: null
    },
    {
      id: "STU0008",
      name: "Aditya Sharma",
      attemptsMade: "1/2",
      lastAttemptDate: "2025-05-15",
      scoreAchieved: 85,
      percentile: "92%",
      completionTime: "45 mins",
      status: "Pass"
    },
    {
      id: "STU0009",
      name: "David Miller",
      attemptsMade: "1/2",
      lastAttemptDate: "2025-05-15",
      scoreAchieved: 85,
      percentile: "92%",
      completionTime: "45 mins",
      status: "Pass"
    },
    {
      id: "STU0010",
      name: "Meera Reddy",
      attemptsMade: "1/2",
      lastAttemptDate: "2025-05-15",
      scoreAchieved: 85,
      percentile: "92%",
      completionTime: "45 mins",
      status: "Pass"
    }
  ];
  
  const learnerPerformanceDataToUse = learnerPerformanceData.length > 0 ? 
    learnerPerformanceData.map(item => ({
      id: `${String(item.id).padStart(4, '0')}`,
      
      name: item.name,
      attemptsMade: `${item.attempts_made}`,
      lastAttemptDate: item.last_attempt_date || null,
      scoreAchieved: item.score_achieved,
      percentile: item.percentile ? `${item.percentile}%` : null,
      completionTime: item.completion_time || null,
      status: item.status
    })) : [];

  // Questions Report Data - use API data only (DUMMY DATA COMMENTED OUT)
  console.log('=== QUESTIONS DATA DEBUG ===');
  console.log('API questions data length:', questionsData.length);
  console.log('API questions data (questions_analysis):', questionsData);
  
  const questionsDataToUse = questionsData.length > 0 ? 
    questionsData.map(item => ({
      
      id: item.id?.toString() || item.custom_id || `Q${String(item.id).padStart(4, '0')}`, // Use actual question ID for routing
      questionId: item.id?.toString(), // Store actual question ID
      custom_id: item.custom_id || `Q${String(item.id).padStart(4, '0')}`,
      slug: item.slug || item.id?.toString(), // Include slug for navigation (prefer slug, fallback to ID)
      question: item.question.replace(/<[^>]*>/g, ''), // Remove HTML tags
      totalAttempts: item.total_attempts || 0,
      correctResponses: { 
        count: item.correct_responses ? parseInt(item.correct_responses.split(' ')[0]) || 0 : 0, 
        percentage: item.correct_responses ? item.correct_responses.split('(')[1]?.replace(')', '') || "0%" : "0%" 
      },
      incorrectResponses: { 
        count: item.incorrect_responses ? parseInt(item.incorrect_responses.split(' ')[0]) || 0 : 0, 
        percentage: item.incorrect_responses ? item.incorrect_responses.split('(')[1]?.replace(')', '') || "0%" : "0%" 
      },
      type: item.type,
      difficultyIndex: item.difficulty_level
    })) : []; // DUMMY DATA COMMENTED OUT - Using actual API data only
  // [
  //   {
  //     id: "QL0001",
  //     question: "Sed ut perspiciatis unde",
  //     totalAttempts: 95,
  //     correctResponses: { count: 30, percentage: "31.6%" },
  //     incorrectResponses: { count: 65, percentage: "68.4%" },
  //     difficultyIndex: "Easy"
  //   },
  //   {
  //     id: "QL0002",
  //     question: "Lorem ipsum dolor sit",
  //     totalAttempts: 90,
  //     correctResponses: { count: 35, percentage: "38.9%" },
  //     incorrectResponses: { count: 55, percentage: "61.1%" },
  //     difficultyIndex: "Medium"
  //   },
  //   {
  //     id: "QL0003",
  //     question: "Sed ut perspiciatis",
  //     totalAttempts: 88,
  //     correctResponses: { count: 40, percentage: "45.5%" },
  //     incorrectResponses: { count: 48, percentage: "54.5%" },
  //     difficultyIndex: "Hard"
  //   },
  //   {
  //     id: "QL0004",
  //     question: "Sed ut perspiciatis unde",
  //     totalAttempts: 92,
  //     correctResponses: { count: 42, percentage: "45.7%" },
  //     incorrectResponses: { count: 50, percentage: "54.3%" },
  //     difficultyIndex: "Medium"
  //   },
  //   {
  //     id: "QL0005",
  //     question: "Sample Q 5",
  //     totalAttempts: 85,
  //     correctResponses: { count: 45, percentage: "52.9%" },
  //     incorrectResponses: { count: 40, percentage: "47.1%" },
  //     difficultyIndex: "Hard"
  //   }
  // ];

  // Debug processed questions data
  console.log('=== PROCESSED QUESTIONS DATA ===');
  console.log('Processed questions data:', questionsDataToUse);
  console.log('Using API data:', questionsData.length > 0 ? 'YES' : 'NO (no data available)');

  // Table columns configuration for TableWithFilters
  const tableColumns = [
    { label: "ID", value: "id", width: 10, headingClass: "text-left" },
    { 
      label: "Name", 
      value: "name", 
      width: 20, 
      headingClass: "text-left",
      renderCell: (row) => (
        <button 
          onClick={() => handleLearnerNameClick(row.id)}
          className="cursor-pointer truncate max-w-full block w-full text-left"
          title={row.name || "View learner details"}
        >
          {row.name}
        </button>
      )
    },
    { label: "Attempts Made", value: "attemptsMade", width: 10, headingClass: "text-left" },
    { label: "Last Attempt Date", value: "lastAttemptDate", width: 15, headingClass: "text-left" },
    { 
      label: "Score Achieved", 
      value: "scoreAchieved", 
      width: 12, 
      headingClass: "text-left",
      renderCell: (row) => row.scoreAchieved
    },
    { 
      label: "Percentile", 
      value: "percentile", 
      width: 12, 
      headingClass: "text-left",
      renderCell: (row) => row.percentile || "0"
    },
    { 
      label: "Completion Time", 
      value: "completionTime", 
      width: 15, 
      headingClass: "text-left",
      renderCell: (row) => row.completionTime 
    },
    { 
      label: "Status", 
      value: "status", 
      width: 16, 
      headingClass: "text-left",
      renderCell: (row) => {
        if (!row.status) return <span className="text-gray-500">N/A</span>;
        return (
          <span className={`font-medium ${
            row.status === 'Pass' ? 'text-green-600' : 
            row.status === 'Fail' ? 'text-red-600' : 
            'text-gray-600'
          }`}>
            {row.status}
          </span>
        );
      }
    }
  ];

  // Handle question click
  const handleQuestionClick = (row) => {
    const questionSlug = row.slug || row.questionId || row.id;
    const questionIdForRoute = row.questionId || row.id || row.custom_id;
    const startDate = searchParams?.get('startDate') || null;
    const endDate = searchParams?.get('endDate') || null;
    const queryParams = new URLSearchParams();
    queryParams.set('slug', questionSlug);
    if (startDate) {
      queryParams.set('startDate', startDate);
    }
    if (endDate) {
      queryParams.set('endDate', endDate);
    }
    router.push(`/dashboard/reports/assessment/${assessmentId}/question/${ row.id }`);
  };

  // Questions table columns configuration
  const questionsTableColumns = [
    
    { 
      label: "ID", 
      value: "custom_id", 
      width: 10, 
      headingClass: "text-left",
      renderCell: (row) => (
        <button 
          // onClick={row.type == "MultipleChoice" ? () => handleQuestionClick(row) : () => {}}
          // className={row.type == "MultipleChoice" ? "cursor-pointer text-blue-600 hover:text-blue-800 hover:underline" : "cursor-not-allowed"}
          // title={row.type == "MultipleChoice" ? "View question details" : "This question is not a multiple choice question"}
        >
          {row.custom_id}
        </button>
      )
    },
    { 
      label: "Question", 
      value: "question", 
      width: 25, 
      headingClass: "text-left",
      renderCell: (row) => (
        <button
          onClick={row.type == "MultipleChoice" ? () => handleQuestionClick(row) : () => {}}
          className={
            row.type == "MultipleChoice"
              ? "cursor-pointer truncate max-w-full block text-left text-blue-600 hover:text-blue-800 hover:underline"
              : "truncate max-w-full block text-left cursor-default"
          }
          // title={row.type == "MultipleChoice" ? "View question details" : "This question is not a multiple choice question"}
          // className="cursor-pointer truncate max-w-full block text-left text-blue-600 hover:text-blue-800 hover:underline"
           title={row.question}
        >
          {row.question}
        </button>
      )
    },
    { label: "Total Attempts", value: "totalAttempts", width: 15, headingClass: "text-left" },
    { 
      label: "Correct Responses", 
      value: "correctResponses", 
      width: 20, 
      headingClass: "text-left",
      renderCell: (row) => (
        <span>{row.correctResponses.count} ({row.correctResponses.percentage})</span>
      )
    },
    { 
      label: "Incorrect Responses", 
      value: "incorrectResponses", 
      width: 20, 
      headingClass: "text-left",
      renderCell: (row) => (
        <span>{row.incorrectResponses.count} ({row.incorrectResponses.percentage})</span>
      )
    },
    { 
      label: "Overall Difficulty Index", 
      value: "difficultyIndex", 
      width: 20, 
      headingClass: "text-left",
      renderCell: (row) => (
        <span 
          className={`font-medium ${
            row.difficultyIndex === 'Easy' ? 'text-green-600' : 
            row.difficultyIndex === 'Medium' ? 'text-orange-600' : 
            row.difficultyIndex === 'Hard' ? 'text-red-600' : 
            row.difficultyIndex === 'Very Hard' ? 'text-red-800' : 
            'text-gray-600'
          }`}
        >
          {row.difficultyIndex}
        </span>
      )
    }
  ];

  const [selectedRows, setSelectedRows] = useState([]);
  const [selectedQuestions, setSelectedQuestions] = useState([]);

  const handleCheckboxChange = (selectedRowsData) => {
    setSelectedRows(selectedRowsData);
  };

  const handleQuestionsCheckboxChange = (selectedQuestionsData) => {
    setSelectedQuestions(selectedQuestionsData);
  };

  const handleLearnerNameClick = (learnerId) => {
    const assessmentTitle = assessmentData?.assessment?.title || 'Assessment';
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
    
    router.push(`/dashboard/reports/learner/${learnerId}/assessment/${assessmentId}?${queryParams.toString()}`);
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
      <div className="p-6 bg-gray-50 min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
        <span className="ml-4 text-gray-600">Loading assessment details...</span>
      </div>
    );
  }

  if (error && !assessmentData) {
    return (
      <div className="p-6 bg-gray-50 min-h-screen flex items-center justify-center">
        <div className="text-center">
          {/* <div className="text-red-500 text-2xl font-semibold mb-4">Error loading assessment data</div> */}
          <div className="text-red-600 text-lg mb-6 font-medium">{error || 'Failed to load assessment dashboard data'}</div>
          <button 
            onClick={() => router.push('/dashboard/reports/assessment')}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Back to Assessment Reports
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 bg-gray-50 " style={{ overflowY: "auto" , height: "calc(100vh - 100px)", paddingRight: "10px"}}>
      <div className=" mx-auto pr-6 pl-6">
        {/* Header */}
        <div className="mb-8 flex flex-wrap gap-2 items-center justify-between">
          <div className="flex items-center space-x-4">
            <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full">
              {assessmentData?.assessment?.custom_id || `ASM${String(assessmentId).padStart(4, '0')}`}
            </span>
            <h1 className="text-xl font-bold text-gray-800">{assessmentData?.assessment?.title || 'Assessment'}</h1>
          </div>
          <div className="flex items-center space-x-3">
            <Button
              text="Add Report to Schedule"
              onClicked={handleAddToSchedule}
              classList="button_gen"
              tooltip="Schedule this assessment report to be sent via email"
            />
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
          {/* Row 1 */}
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <div className="text-4xl font-bold  mb-2" style={{ color: "#00847E" }}>{assessmentData?.kpis?.completion_rate || 0}%</div>
            <div className="text-gray-600 font-medium">Completion Rate</div>
          </div>
          
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <div className="text-4xl font-bold mb-2" style={{ color: "#3685C0" }}>{assessmentData?.kpis?.total_attempts || 0}</div>
            <div className="text-gray-600 font-medium">Total Attempts</div>
          </div>
          
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <div className="text-4xl font-bold mb-2" style={{ color: "#3685C0" }}>{assessmentData?.kpis?.top_score || 0}</div>
            <div className="text-gray-600 font-medium">Top Score Achieved</div>
          </div>
          
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <div className="text-4xl font-bold mb-2" style={{ color: "#E66300" }}>{assessmentData?.kpis?.lowest_score || 0}</div>
            <div className="text-gray-600 font-medium">Lowest Score Recorded</div>
          </div>

          {/* Row 2 */}
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <div className="text-4xl font-bold  mb-2" style={{ color: "#00847E" }}>{assessmentData?.kpis?.success_rate || 0}%</div>
            <div className="text-gray-600 font-medium">Passing Rate</div>
          </div>
          
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <div className="text-4xl font-bold  mb-2"  style={{ color: "#3685C0" }}>{assessmentData?.kpis?.average_score || 0}</div>
            <div className="text-gray-600 font-medium">Average Score</div>
          </div>
          
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <div className="text-4xl font-bold mb-2" style={{ color: "#00847E" }}>{assessmentData?.kpis?.average_completion_time || 0} min</div>
            <div className="text-gray-600 font-medium">Average Completion Time</div>
          </div>
          
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <div className="text-4xl font-bold mb-2"  style={{ color: "#E66300" }}>{assessmentData?.kpis?.drop_off_rate || 0}%</div>
            <div className="text-gray-600 font-medium">Drop-off Rate</div>
          </div>
        </div>

        {/* Charts Section - All Three Charts in One Row */}
        <div className="mb-8">
          {/* <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-800">Assessment Analytics</h2>
            {chartsData && (
              <span className="text-sm text-green-600 bg-green-100 px-3 py-1 rounded-full">
                <i className="fas fa-check-circle mr-1"></i>
                Live Data
              </span>
            )}
          </div> */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div>
              {/* <h3 className="text-lg font-semibold mb-4 text-gray-800">Average Score Trend</h3> */}
              {chartsData?.score_trend ? (
            <AverageScoreTrendChart 
              data={assessmentScoreTrendData}
              title="Average Score Trend"
              width={320}
              height={280}
            />
              ) : (
                <div className="bg-gray-50 rounded-lg p-8 text-center">
                  <i className="fas fa-chart-line text-gray-400 text-4xl mb-4"></i>
                  <p className="text-gray-500">No score trend data available</p>
                </div>
              )}
            </div>
            <div>
              {/* <h3 className="text-lg font-semibold mb-4 text-gray-800">Difficulty Analysis</h3> */}
              <DifficultyAnalysisChart 
                data={assessmentDifficultyData}
                title="Difficulty Analysis"
                width={320}
                height={280}
              />
            </div>
            <div>
              {/* <h3 className="text-lg font-semibold mb-4 text-gray-800">Score Distribution</h3> */}
              <ScoreDistributionChart 
                data={assessmentScoreDistributionData}
                title="Score Distribution"
                width={320}
                height={280}
              />
            </div>
          </div>
        </div>

        {/* Learner Performance Summary Table */}
        <div className="bg-white rounded-lg shadow-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-800">Learner Performance Summary</h2>
            {/* {learnerPerformanceData.length === 0 && (
              <span className="text-sm text-orange-600 bg-orange-100 px-3 py-1 rounded-full">
                <i className="fas fa-info-circle mr-1"></i>
                Demo Data
              </span>
            )} */}
          </div>
          
          <TableWithFilters
          enableSearch
          searchPlaceholder="Search learners"
            columns={tableColumns}
            data={learnerPerformanceDataToUse}
            selectedRowIds={selectedRows.map(row => row.id)}
            onCheckboxChenge={handleCheckboxChange}
            isCheckBox={false}
            pageSize={10}
          />
        </div>

        {/* Questions Report Table */}
        <div className="bg-white rounded-lg shadow-lg p-6 mt-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-800">Questions</h2>
            {questionsData.length === 0 && (
              <span className="text-sm text-orange-600 bg-orange-100 px-3 py-1 rounded-full">
                <i className="fas fa-info-circle mr-1"></i>
                Demo Data
              </span>
            )}
          </div>
          
          <TableWithFilters
            columns={questionsTableColumns}
            data={questionsDataToUse}
            selectedRowIds={selectedQuestions.map(row => row.id)}
            onCheckboxChenge={handleQuestionsCheckboxChange}
            isCheckBox={false}
            pageSize={10}
          />
        </div>
      </div>
    </div>
  );
}

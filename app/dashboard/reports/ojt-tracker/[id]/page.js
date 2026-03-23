"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";

import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorMessage from "@/components/ErrorMessage";
import DropDownButton from "@/components/DropDownButton";
import TableWithFilters from "@/app/dashboard/components/TableWithFilters";
import { getOJTInstructorTaskTracker, getInstructorList, downloadInstructorOJTReport } from "@/modules/report/api";
import { setBackNavigation } from "@/store/slices/global";
import { useDispatch } from "react-redux";


const extractTasklistId = (value) => {
  if (!value) {
    return "";
  }

  const stringValue = String(value);
  if (/^\d+$/.test(stringValue)) {
    return stringValue;
  }

  const match = stringValue.match(/(\d+)/);
  return match ? match[1] : "";
};

export default function InstructorTaskTrackerPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();
  
  // Use unified authentication method detection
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
  const [instructorId, setInstructorId] = useState(null);
  
  // Update apiSession whenever authentication data changes
  useEffect(() => {
    const session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo]);
  
  const [instructorData, setInstructorData] = useState(null);
  const [instructorList, setInstructorList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const dispatch = useDispatch();

  const [hasSearched, setHasSearched] = useState(false);
  const [filters, setFilters] = useState({
    instructor_id: "",
    start_date: "",
    end_date: ""
  });

  const tasklistId = useMemo(() => extractTasklistId(params?.id), [params?.id]);

  // Initialize filters from URL query parameters if not already set
  useEffect(() => {
    if (searchParams) {
      const urlInstructorId = searchParams.get('ojtIds') || searchParams.get('instructorId');
      const urlStartDate = searchParams.get('startDate');
      const urlEndDate = searchParams.get('endDate');

      setFilters(prev => {
        const updated = { ...prev };
        if (!prev.instructor_id && urlInstructorId) {
          updated.instructor_id = urlInstructorId;
        }
        if (!prev.start_date && urlStartDate) {
          updated.start_date = urlStartDate;
        }
        if (!prev.end_date && urlEndDate) {
          updated.end_date = urlEndDate;
        }
        return updated;
      });
    }
  }, [searchParams]);
  useEffect(() => {
    console.log('Instructor ID:', instructorId);
  }, [instructorId]);

  // Fetch instructor list
  useEffect(() => {
    dispatch(setBackNavigation({ 
      isBackEnable: true, 
      label: "Back"
    }));
    const fetchInstructorList = async () => {
      try {
        if (!apiSession?.accessToken || !tasklistId) {
          return;
        }

        console.log('Fetching instructor list');
        const response = await getInstructorList(apiSession, tasklistId);
        
        if (response.success) {
          console.log('Instructor list response:', response);
          const instructors = response.data?.data || response.data || [];
          setInstructorList(instructors);
        } else {
          console.log('Failed to fetch instructor list');
          // DUMMY DATA - For UI testing
          setInstructorList([
            { id: 1, name: "John Doe", email: "john.doe@example.com" },
            { id: 2, name: "Jane Smith", email: "jane.smith@example.com" },
            { id: 3, name: "Mike Johnson", email: "mike.johnson@example.com" },
            { id: 4, name: "Sarah Wilson", email: "sarah.wilson@example.com" },
            { id: 5, name: "David Brown", email: "david.brown@example.com" }
          ]);
        }
      } catch (err) {
        console.error('Error fetching instructor list:', err);
        // DUMMY DATA - For UI testing
        setInstructorList([
          { id: 1, name: "John Doe", email: "john.doe@example.com" },
          { id: 2, name: "Jane Smith", email: "jane.smith@example.com" },
          { id: 3, name: "Mike Johnson", email: "mike.johnson@example.com" },
          { id: 4, name: "Sarah Wilson", email: "sarah.wilson@example.com" },
          { id: 5, name: "David Brown", email: "david.brown@example.com" }
        ]);
      }
    };

    if (apiSession?.accessToken && tasklistId) {
      fetchInstructorList();
    }
  }, [dispatch, apiSession, tasklistId]);

  // Removed automatic data fetching - data will only load after search button click

  // DUMMY DATA FUNCTION - For UI testing
  const getDummyInstructorData = (instructorId) => {
    return {
      id: instructorId,
      name: "John Doe",
      email: "john.doe@example.com",
      summary: {
        totalTasksAssigned: 40,
        totalTasksApproved: 30,
        totalTasksRejected: 10
      },
      tasks: [
        {
          id: "OJTTL0001",
          learnerName: "Alice Johnson",
          taskListsName: "Product Launch Marketing Plan",
          dateAssigned: "12/05/2023",
          dateSubmitted: "2025-05-05",
          dateReviewed: "12/05/2025",
          status: "Approved",
          feedback: "Excellent work, all criteria met."
        },
        {
          id: "OJTTL0002",
          learnerName: "Bob Williams",
          taskListsName: "Product Launch Marketing Plan",
          dateAssigned: "12/05/2023",
          dateSubmitted: "12/09/2023",
          dateReviewed: "12/05/2025",
          status: "Approved",
          feedback: "Good job"
        },
        {
          id: "OJTTL0003",
          learnerName: "Carol Davis",
          taskListsName: "Product Launch Marketing Plan",
          dateAssigned: "12/05/2023",
          dateSubmitted: "12/09/2023",
          dateReviewed: "12/05/2025",
          status: "Rejected",
          feedback: "Section 3.2 incomplete. Please revise."
        },
        {
          id: "OJTTL0004",
          learnerName: "David Miller",
          taskListsName: "Module 2: Reporting Standards",
          dateAssigned: "12/05/2023",
          dateSubmitted: "12/05/2024",
          dateReviewed: "12/05/2025",
          status: "Approved",
          feedback: "Well documented"
        },
        {
          id: "OJTTL0005",
          learnerName: "Eve Wilson",
          taskListsName: "Module 4: Reporting Standards",
          dateAssigned: "12/05/2023",
          dateSubmitted: "12/09/2023",
          dateReviewed: "N/A",
          status: "Pending Review",
          feedback: "Awaiting supervisor review."
        },
        {
          id: "OJTTL0006",
          learnerName: "Frank Smith",
          taskListsName: "Customer Service Excellence",
          dateAssigned: "15/05/2023",
          dateSubmitted: "20/05/2023",
          dateReviewed: "22/05/2025",
          status: "Approved",
          feedback: "Outstanding performance"
        },
        {
          id: "OJTTL0007",
          learnerName: "Grace Lee",
          taskListsName: "Customer Service Excellence",
          dateAssigned: "15/05/2023",
          dateSubmitted: "18/05/2023",
          dateReviewed: "N/A",
          status: "Pending Review",
          feedback: "Under review"
        },
        {
          id: "OJTTL0008",
          learnerName: "Henry Brown",
          taskListsName: "Technical Skills Development",
          dateAssigned: "20/05/2023",
          dateSubmitted: "25/05/2023",
          dateReviewed: "28/05/2025",
          status: "Rejected",
          feedback: "Code quality needs improvement"
        }
      ]
    };
  };

  const handleBackToOJTReports = () => {
    router.push('/dashboard/reports/ojt');
  };

  const handleAddReportToSchedule = () => {
    // Navigate to email scheduler
    // Use instructorData.id if available, otherwise fallback to filters.instructor_id, then URL params
    console.log('Search params:', searchParams);
    const urlOjtId = searchParams?.get('ojt_id');

    const urlInstructorId = searchParams?.get('instructorId')// || searchParams?.get('instructorId');
    const urlStartDate = searchParams?.get('startDate');
    const urlEndDate = searchParams?.get('endDate');
    
    const instructorId = instructorData?.id || filters.instructor_id || urlInstructorId;
    const startDate = filters.start_date || urlStartDate || '';
    const endDate = filters.end_date || urlEndDate || '';
    
    if (!instructorId) {
      console.error('Instructor ID is required to schedule a report');
      alert('Please select an instructor and search before scheduling a report.');
      return;
    }

    const queryParams = new URLSearchParams();
    queryParams.set('instructorId', instructorId);
    if (startDate) {
      queryParams.set('startDate', startDate);
    }
    if (endDate) {
      queryParams.set('endDate', endDate);
    }
    if(urlOjtId){
      queryParams.set('ojt_id', urlOjtId);
    }
    if(urlInstructorId || instructorId){
      queryParams.set('instructorId', urlInstructorId || instructorId);
    }
    
    console.log('Query parameters:', queryParams.toString()); 
    router.push(`/dashboard/reports/email-scheduler/ojt?${queryParams.toString()}`);
  };

  const handleExport = async (format) => {
    try {
      // Get instructor ID from various sources
      const instructorIdToUse = instructorData?.id || filters.instructor_id || searchParams?.get('instructorId') || searchParams?.get('ojtIds');
      
      if (!apiSession?.accessToken) {
        alert('Unable to export: Missing authentication token.');
        return;
      }
      
      if (!instructorIdToUse) {
        alert('Unable to export: Please select an instructor and search before exporting.');
        return;
      }
      
      console.log('=== EXPORTING INSTRUCTOR OJT REPORT ===');
      console.log('Instructor ID:', instructorIdToUse);
      console.log('Export format:', format);
      
      // Prepare date parameters
      const dateParams = {};
      if (filters.start_date) {
        dateParams.start_date = filters.start_date;
      }
      if (filters.end_date) {
        dateParams.end_date = filters.end_date;
      }
      
      console.log('Date parameters:', dateParams);
      
      // Call the API
      const response = await downloadInstructorOJTReport(apiSession, instructorIdToUse, format, dateParams);
      console.log('Export API response:', response);
      
      if (response.success && response.data) {
        // Determine MIME type and file extension based on format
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
        
        // Check if browser APIs are available
        if (typeof window === 'undefined' || typeof document === 'undefined') {
          throw new Error('Browser APIs are not available. This function must be called from the client side.');
        }
        
        // Try to extract filename from response headers
        let filename = `instructor-${instructorIdToUse}-ojt-report.${fileExtension}`;
        if (response.headers?.['content-disposition']) {
          const contentDisposition = response.headers['content-disposition'];
          const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
          if (filenameMatch && filenameMatch[1]) {
            filename = filenameMatch[1].replace(/['"]/g, '');
          }
        }
        
        // Create blob and trigger download
        const blob = new Blob([response.data], { type: mimeType });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.style.display = 'none';
        link.href = url;
        link.download = filename;
        
        // Append to body, click, and remove
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        // Clean up the URL
        window.URL.revokeObjectURL(url);
        
        console.log(`Instructor OJT report downloaded successfully as ${format}`);
        alert(`Instructor OJT report exported as ${format.toUpperCase()}.`);
      } else {
        console.error('Failed to export instructor OJT report:', response.error);
        console.error('Response details:', response.details);
        console.error('Response status:', response.status);
        const errorMessage = response.details?.message || response.error || 'Failed to export instructor OJT report. Please try again.';
        alert(errorMessage);
      }
    } catch (err) {
      console.error('Error exporting instructor OJT report:', err);
      console.error('Error details:', err.response?.data);
      console.error('Error status:', err.response?.status);
      const apiMessage = err.response?.data?.message || err.response?.data?.error || err.message || 'An error occurred while exporting the report.';
      alert(apiMessage);
    }
  };

  const handleSearch = async () => {
    // Handle search functionality with API call
    try {
      console.log('Searching with filters:', filters);
      
      if (!apiSession?.accessToken) {
        console.error('No authentication token available');
        return;
      }

      if (!filters.instructor_id) {
        console.error('Instructor is required to search');
        return;
      }

      setLoading(true);
      setError(null);
      setHasSearched(true);

      // Prepare search parameters according to the API reference
      const searchParams = {
        instructor_id: filters.instructor_id,
        start_date: filters.start_date,
        end_date: filters.end_date
      };

      // Remove empty filters
      Object.keys(searchParams).forEach(key => {
        if (searchParams[key] === '' || searchParams[key] === null || searchParams[key] === undefined) {
          delete searchParams[key];
        }
      });

      console.log('Searching with API parameters:', searchParams);
      console.log('API URL will be: /api/reports/ojt/instructor-task-tracker with params:', searchParams);
      
      const response = await getOJTInstructorTaskTracker(apiSession, searchParams);
      
      if (response.success) {
        console.log('Search API response:', response);
        const apiData = response.data?.data || response.data;
        
        if (apiData) {
          // Check if task_list is empty and use dummy data if so
          const hasTasks = apiData.task_list && apiData.task_list.length > 0;
          
          if (!hasTasks) {
            console.log('Empty task list from API - Using dummy data for UI testing');
            const dummyInstructorData = getDummyInstructorData(params.id);
            setInstructorData(dummyInstructorData);
          } else {
            // Transform API data to match expected format
            const selectedInstructor = instructorList.find(
              (item) => String(item.id) === String(filters.instructor_id)
            );

            const transformedData = {
              id: filters.instructor_id,
              name: apiData.instructor_name || selectedInstructor?.name || "Unknown Instructor",
              email: "instructor@example.com", // Not provided in API response
              summary: {
                totalTasksAssigned: apiData.summary_cards?.total_tasks_assigned || 0,
                totalTasksApproved: apiData.summary_cards?.total_tasks_approved || 0,
                totalTasksRejected: apiData.summary_cards?.total_tasks_rejected || 0
              },
              tasks: apiData.task_list || []
            };
            
            console.log('Search transformed data:', transformedData);
            setInstructorData(transformedData);
          }
        } else {
          console.log('No search results from API - Using dummy data for UI testing');
          const dummyInstructorData = getDummyInstructorData(params.id);
          setInstructorData(dummyInstructorData);
        }
      } else {
        console.error('Search API failed:', response.error);
        setError('Search failed. '+ response.error);
        const dummyInstructorData = getDummyInstructorData(params.id);
        setInstructorData(dummyInstructorData);
      }
    } catch (err) {
      console.error('Error during search:', err);
      setError('Search failed. '+ err.message);
      const dummyInstructorData = getDummyInstructorData(params.id);
      setInstructorData(dummyInstructorData);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (field, value) => {
    if (field === 'instructor_id') {
      setInstructorId(value);
    }
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  // Filter tasks based on search term
  const filteredTasks = instructorData?.tasks?.filter(task => {
    if (!task) return false;
    
    const learnerName = task.learnerName || task.learner_name || '';
    const taskListsName = task.taskListsName || task.task_lists_name || task.task_list_name || '';
    const taskId = task.id || task.tasklist_id || '';
    
    return (
      learnerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      taskListsName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      String(taskId).toLowerCase().includes(searchTerm.toLowerCase())
    );
  }) || [];

  // Show loading while checking authentication
  if (authLoading || status === "loading") {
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
          <LoadingSpinner message="Searching instructor task tracker..." />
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
            onClick={handleBackToOJTReports}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Back to OJT Reports
          </button>
        </div>
      </div>
    );
  }

  // Compute if search button should be disabled
  const isSearchDisabled = !filters.instructor_id || filters.instructor_id === "" || filters.instructor_id === null || filters.instructor_id === undefined;

  return (
    <div className="p-6 bg-gray-50 " style={{ overflowY: "auto" , height: "calc(100vh - 100px)", paddingRight: "10px"}}>
      <div className="mx-auto pr-6 pl-6">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-800">Instructor Task Tracker</h1>
          
          <div className="flex items-center space-x-3">
            <button
              onClick={handleAddReportToSchedule}
                // disabled={instructorId? false : true}
                disabled={(instructorId? false : true)}
              className="button_gen"
              style={{
                opacity: instructorId? false : true ? 0.5 : 1,
                cursor: instructorId? false : true ? 'not-allowed' : 'pointer',
                pointerEvents: instructorId? false : true ? 'none' : 'auto'
              }}
              title={!instructorData && !filters.instructor_id && !(searchParams?.get('ojtIds') || searchParams?.get('instructorId'))
                ? "Please select an instructor and search before scheduling a report"
                : "Schedule this instructor task tracker report to be sent via email"}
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

        {/* Filter Section */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Instructor Name
              </label>
              <select
                value={filters.instructor_id}
                onChange={(e) => handleFilterChange('instructor_id', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select Instructor</option>
                {instructorList.map((instructor) => (
                  <option key={instructor.id} value={instructor.id}>
                    {instructor.name}
                  </option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Start Date
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={filters.start_date}
                  onChange={(e) => handleFilterChange('start_date', e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                End Date
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={filters.end_date}
                  onChange={(e) => handleFilterChange('end_date', e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            
            <div>
              <button
                onClick={(e) => {
                  if (isSearchDisabled) {
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                  }
                  handleSearch();
                }}
                disabled={instructorId? false : true}
                style={{
                  opacity: instructorId? false : true ? 0.5 : 1,
                  cursor: instructorId? false : true ? 'not-allowed' : 'pointer',
                  pointerEvents: instructorId? false : true ? 'none' : 'auto'
                }}
                className={`w-full button_gen ${isSearchDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                title={isSearchDisabled ? "Please select an instructor to search" : "Search for instructor task tracker data"}
              >
                Search
              </button>
            </div>
          </div>
        </div>

        {/* Show data only after search */}
        {hasSearched && instructorData ? (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="text-3xl font-bold text-gray-800 mb-2">
                  {instructorData.summary.totalTasksAssigned}
                </div>
                <div className="text-gray-600 font-medium">Total Tasks Assigned</div>
              </div>
              
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="text-3xl font-bold text-gray-800 mb-2">
                  {instructorData.summary.totalTasksApproved}
                </div>
                <div className="text-gray-600 font-medium">Total Tasks Approved</div>
              </div>
              
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="text-3xl font-bold text-gray-800 mb-2">
                  {instructorData.summary.totalTasksRejected}
                </div>
                <div className="text-gray-600 font-medium">Total Tasks Rejected</div>
              </div>
            </div>

            {/* Task List Table */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-800">
                  Instructor: {instructorData.name}
                </h2>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search tasks..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <svg className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
              </div>
              
              <TableWithFilters
                data={filteredTasks}
                columns={[
                  {
                    label: "ID",
                    value: "id",
                    width: "10",
                    renderCell: (row, index) => {
                      return row.id || row.tasklist_id || `Task-${index + 1}`;
                    }
                  },
                  {
                    label: "Learner Name",
                    value: "learnerName",
                    width: "15",
                    renderCell: (row, index) => {
                      return row.learnerName || row.learner_name || 'N/A';
                    }
                  },
                  {
                    label: "Task Lists Name",
                    value: "taskListsName",
                    width: "20",
                    renderCell: (row, index) => {
                      return row.taskListsName || row.task_lists_name || row.task_list_name || 'N/A';
                    }
                  },
                  {
                    label: "Date Assigned",
                    value: "dateAssigned",
                    width: "12",
                    renderCell: (row, index) => {
                      return row.dateAssigned || row.date_assigned || 'N/A';
                    }
                  },
                  {
                    label: "Date Submitted",
                    value: "dateSubmitted",
                    width: "12",
                    renderCell: (row, index) => {
                      return row.dateSubmitted || row.date_submitted || 'N/A';
                    }
                  },
                  {
                    label: "Date Reviewed",
                    value: "dateReviewed",
                    width: "12",
                    renderCell: (row, index) => {
                      return row.dateReviewed || row.date_reviewed || 'N/A';
                    }
                  },
                  {
                    label: "Status",
                    value: "status",
                    width: "12",
                    renderCell: (row, index) => {
                      const status = row.status || 'N/A';
                      return (
                        <span className={`text-xs font-medium ${
                          status === 'Approved' || status === 'approved'
                            ? 'text-[#00847E]' 
                            : status === 'Rejected' || status === 'rejected'
                            ? 'text-[#ED1D24]'
                            : status === 'Pending Review' || status === 'pending_review' || status === 'pending'
                            ? 'text-[#FFA500]'
                            : 'text-gray-800'
                        }`}>
                          {status}
                        </span>
                      );
                    }
                  },
                  {
                    label: "Feedback/Notes",
                    value: "feedback",
                    width: "17",
                    renderCell: (row, index) => {
                      return row.feedback_notes || row.feedback || row.notes || 'N/A';
                    }
                  }
                ]}
                isCheckBox={false}
                pageSize={10}
              />
            </div>
          </>
        ) : (
          /* Show message when no search has been performed */
          <div className="bg-white border border-gray-200 rounded-lg p-12 text-center">
            <div className="text-gray-400 text-6xl mb-4">🔍</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Data to Display</h3>
            <p className="text-gray-500 mb-4">Please select an instructor and date range, then click Search to view the task tracker data.</p>
          </div>
        )}
      </div>
    </div>
  );
}

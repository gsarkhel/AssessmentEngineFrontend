"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";

import { emailShedulerReport, assessmentLearnerEmailList } from "@/modules/report/api";

export default function EmailSchedulerPage() {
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
  
  // Get params and search params
  const { reportType } = params;
  const learnerIds = searchParams.get('learnerIds') || '';
  const assessmentId = searchParams.get('assessmentId') || '';
  const learnerId = searchParams.get('learnerId') || searchParams.get('instructorId') || '';
  const ojtTaskId = searchParams.get('ojtTaskId') || '';
  const ojtIds = searchParams.get('ojtIds') || '';
  const startDate = searchParams.get('startDate') || '';
  const endDate = searchParams.get('endDate') || '';
  
  // API Session state
  const [apiSession, setApiSession] = useState(null);
  
  const [formData, setFormData] = useState({
    reportTitle: '',
    selectedEmails: [],
    frequency: 'weekly',
    emailInput: ''
  });
  
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [availableEmails, setAvailableEmails] = useState([]);
  const [loadingEmails, setLoadingEmails] = useState(false);
  const [emailSearchQuery, setEmailSearchQuery] = useState('');
  
  // Validate email format
  const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };
  
  // Update apiSession whenever authentication data changes
  useEffect(() => {
    const session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo]);

  // Fetch learner emails when assessment ID is available
  useEffect(() => {
    const fetchLearnerEmails = async () => {
      // Only fetch for assessment report type and when assessmentId is available
      if (apiSession) {
        setLoadingEmails(true);
        try {
          const response = await assessmentLearnerEmailList(apiSession, assessmentId);
          if (response?.success && response?.data) {
            // Extract email addresses from the response
            // The API response structure is: { message, data: { assessment_id, assessment_title, total_learners, emails: [] } }
            let emails = [];
            
            // Check for emails in response.data.data.emails (actual API response structure)
            if (response.data?.data?.emails && Array.isArray(response.data.data.emails)) {
              emails = response.data.data.emails.filter(email => email && isValidEmail(email));
            }
            // Fallback: Check for emails directly in response.data.emails
            else if (response.data?.emails && Array.isArray(response.data.emails)) {
              emails = response.data.emails.filter(email => email && isValidEmail(email));
            }
            // Fallback: If response.data is an array of emails
            else if (Array.isArray(response.data)) {
              emails = response.data
                .map(item => {
                  if (typeof item === 'string') {
                    return item;
                  }
                  return item.email || item.email_address || item.learner_email || '';
                })
                .filter(email => email && isValidEmail(email));
            }
            // Fallback: If response.data.data is an array
            else if (response.data?.data && Array.isArray(response.data.data)) {
              emails = response.data.data
                .map(item => {
                  if (typeof item === 'string') {
                    return item;
                  }
                  return item.email || item.email_address || item.learner_email || '';
                })
                .filter(email => email && isValidEmail(email));
            }
            
            console.log('Extracted emails:', emails); // Debug log
            setAvailableEmails(emails);
          } else {
            console.error('Failed to fetch learner emails:', response?.error);
            // Keep empty array or fallback to empty
            setAvailableEmails([]);
          }
        } catch (error) {
          console.error('Error fetching learner emails:', error);
          setAvailableEmails([]);
        } finally {
          setLoadingEmails(false);
        }
      } else {
        // For non-assessment report types, keep empty array or use default emails if needed
        setAvailableEmails([]);
      }
    };

    fetchLearnerEmails();
  }, [reportType, assessmentId, apiSession]);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notificationMsg, setNotificationMsg] = useState('');
  const [notificationShow, setNotificationShow] = useState(false);

  // Email frequency options
  const frequencyOptions = [
    { value: 'daily', label: 'Daily' },
    { value: 'weekly', label: 'Weekly' },
    { value: 'monthly', label: 'Monthly' },
    { value: 'yearly', label: 'Yearly' }
  ];

  // Get report type display name
  const getReportTypeDisplayName = (type) => {
    const typeMap = {
      'assessment': 'Assessment',
      'ojt': 'OJT',
      'learner': 'Learner'
    };
    return typeMap[type] || type;
  };

  // Handle email input change
  const handleEmailInputChange = (e) => {
    setFormData(prev => ({
      ...prev,
      emailInput: e.target.value
    }));
  };

  // Toggle email selection
  const toggleEmailSelection = (email) => {
    setFormData(prev => ({
      ...prev,
      selectedEmails: prev.selectedEmails.includes(email)
        ? prev.selectedEmails.filter(e => e !== email)
        : [...prev.selectedEmails, email]
    }));
  };

  // Remove email from selected list
  const removeEmail = (emailToRemove) => {
    setFormData(prev => ({
      ...prev,
      selectedEmails: prev.selectedEmails.filter(email => email !== emailToRemove)
    }));
  };

  // Toggle dropdown
  const toggleDropdown = () => {
    setIsDropdownOpen(!isDropdownOpen);
    // Clear search when closing dropdown
    if (isDropdownOpen) {
      setEmailSearchQuery('');
    }
  };

  // Filter emails based on search query
  const filteredEmails = availableEmails.filter(email => {
    if (!emailSearchQuery.trim()) {
      return true;
    }
    const query = emailSearchQuery.toLowerCase();
    return email.toLowerCase().includes(query);
  });

  // Check if search query is a valid new email that's not already in lists
  const isNewValidEmail = emailSearchQuery.trim() && 
    isValidEmail(emailSearchQuery.trim()) && 
    !formData.selectedEmails.includes(emailSearchQuery.trim()) &&
    !availableEmails.includes(emailSearchQuery.trim());

  // Handle adding a new email manually
  const handleAddNewEmail = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    const emailToAdd = emailSearchQuery.trim();
    
    if (!emailToAdd) {
      return;
    }
    
    if (!isValidEmail(emailToAdd)) {
      setError('Please enter a valid email address');
      return;
    }
    
    if (formData.selectedEmails.includes(emailToAdd)) {
      setError('This email is already selected');
      return;
    }
    
    // Add the new email to selected emails
    setFormData(prev => ({
      ...prev,
      selectedEmails: [...prev.selectedEmails, emailToAdd]
    }));
    
    // Clear the search query
    setEmailSearchQuery('');
    setError('');
  };

  // Handle Enter key in search input
  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter' && isNewValidEmail) {
      handleAddNewEmail(e);
    }
  };

  // Handle form input changes
  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');
    setNotificationShow(false);
    setNotificationMsg('');

    try {
      // Validate form
      if (!formData.reportTitle.trim()) {
        throw new Error('Report title is required');
      }
      if (formData.selectedEmails.length === 0) {
        throw new Error('At least one email address is required');
      }
      
      // Prepare API data exactly as required by the report email scheduler API
      const apiData = {
        report_title: formData.reportTitle.trim(),
        frequency: formData.frequency,
        email_addresses: formData.selectedEmails
      };
      
      // Add start_date and end_date from URL params if available
      if (startDate) {
        apiData.start_date = startDate;
      }
      if (endDate) {
        apiData.end_date = endDate;
      }
      
      // Add learner_id based on report type and available params
      // For learner-assessment and learner-ojt, use learnerId
      // For assessment, learner, and ojt, check for learnerIds or learnerId
      if (reportType === 'learner-assessment' || reportType === 'learner-ojt') {
        if (learnerId) {
          const parsedLearnerId = parseInt(learnerId, 10);
          if (!isNaN(parsedLearnerId)) {
            apiData.learner_id = parsedLearnerId;
          }
        }
      } else if (learnerIds) {
        // For assessment/learner/ojt report types, learnerIds might be comma-separated
        // Use the first learner ID if multiple are provided
        const firstLearnerId = learnerIds.split(',')[0];
        if (firstLearnerId) {
          const parsedLearnerId = parseInt(firstLearnerId, 10);
          if (!isNaN(parsedLearnerId)) {
            apiData.learner_id = parsedLearnerId;
          }
        }
      } else if (learnerId) {
        const parsedLearnerId = parseInt(learnerId, 10);
        if (!isNaN(parsedLearnerId)) {
          apiData.learner_id = parsedLearnerId;
        }
      }
      
      // Add assesment_id (note: API uses typo "assesment" not "assessment")
      if (assessmentId) {
        const parsedAssessmentId = parseInt(assessmentId, 10);
        if (!isNaN(parsedAssessmentId)) {
          apiData.assessment_id = parsedAssessmentId;
        }
      }
      
      // Add ojt_task_id or ojt_id for OJT reports
      if (reportType === 'ojt' || reportType === 'learner-ojt') {
        if (ojtTaskId) {
          const parsedOjtTaskId = parseInt(ojtTaskId, 10);
          if (!isNaN(parsedOjtTaskId)) {
            apiData.ojt_id = parsedOjtTaskId;
          }
        } else if (ojtIds) {
          // For ojt report type, ojtIds might be comma-separated
          const firstOjtId = ojtIds.split(',')[0];
          if (firstOjtId) {
            const parsedOjtId = parseInt(firstOjtId, 10);
            if (!isNaN(parsedOjtId)) {
              apiData.ojt_id = parsedOjtId;
            }
          }
        }
      }

      console.log('=== EMAIL SCHEDULER API PAYLOAD ===');
      console.log('API Data:', apiData);
      console.log('Report Type:', reportType);
      console.log('URL Params:', { startDate, endDate, assessmentId, learnerId, learnerIds, ojtTaskId, ojtIds });

      const response = await emailShedulerReport(apiSession || session, apiData);

      if (!response?.success) {
        throw new Error(response?.error || 'Failed to schedule email report');
      }

      // DUMMY DATA COMMENTED OUT - Using actual API data only
      // console.log('=== EMAIL SCHEDULER DUMMY DATA ===');
      // console.log('API data that would be sent:', apiData);
      // 
      // // Simulate API delay
      // await new Promise(resolve => setTimeout(resolve, 1000));
      // 
      // const result = {
      //   success: true,
      //   data: {
      //     id: Math.floor(Math.random() * 1000),
      //     message: 'Email report scheduled successfully',
      //     schedule_id: `SCH_${Date.now()}`
      //   }
      // };
      
      // Show success message and redirect
      // alert('Email report scheduled successfully!');
      setNotificationMsg('Email report scheduled successfully!');
      setNotificationShow(true);
      setTimeout(() => {
        router.back();
      }, 3000);
    } catch (err) {
      setError(err.message);
      setNotificationShow(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle cancel
  const handleCancel = () => {
    router.back();
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.email-dropdown-container')) {
        setIsDropdownOpen(false);
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, []);

  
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

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="w-full">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-xl font-bold text-gray-800 mb-2">Email scheduler</h1>
          <p className="text-gray-600">
            Schedule {getReportTypeDisplayName(reportType)} reports to be sent automatically
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Report Title and Email Scheduler in one row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Report Title */}
            <div>
              <label htmlFor="reportTitle" className="block text-sm font-medium text-gray-700 mb-2">
                Report Title
              </label>
              <input
                type="text"
                id="reportTitle"
                value={formData.reportTitle}
                onChange={(e) => handleInputChange('reportTitle', e.target.value)}
                placeholder="Enter Report Title"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            {/* Email Scheduler (Frequency) */}
            <div>
              <label htmlFor="frequency" className="block text-sm font-medium text-gray-700 mb-2">
                Email scheduler
              </label>
              <select
                id="frequency"
                value={formData.frequency}
                onChange={(e) => handleInputChange('frequency', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                {frequencyOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>


          {/* Select Email - Full width */}
          <div className="email-dropdown-container">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select Email
            </label>
            
            {/* Input Field with Tags */}
            <div className="relative">
              <div 
                className="w-full min-h-[42px] px-3 py-2 border border-gray-300 rounded-md shadow-sm bg-white focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 cursor-pointer"
                onClick={toggleDropdown}
              >
                <div className="flex flex-wrap items-center gap-2 min-h-[26px]">
                  {/* Selected Email Tags */}
                  {formData.selectedEmails.map((email, index) => (
                    <div
                      key={index}
                      className="inline-flex items-center gap-1 bg-gray-100 text-gray-800 px-2 py-1 rounded text-sm"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeEmail(email);
                        }}
                        className="text-gray-600 hover:text-gray-800 focus:outline-none mr-1"
                        title={`Remove ${email}`}
                      >
                        <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                      <span>{email}</span>
                    </div>
                  ))}
                  
                  {/* Placeholder text when no emails selected */}
                  {formData.selectedEmails.length === 0 && (
                    <span className="text-gray-500 text-sm">Select email addresses...</span>
                  )}
                </div>
              </div>

              {/* Dropdown Arrow */}
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2 pointer-events-none">
                <svg 
                  className={`h-5 w-5 text-gray-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>

              {/* Dropdown Options */}
              {isDropdownOpen && (
                <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-hidden flex flex-col">
                  {/* Search Input */}
                  <div className="p-2 border-b border-gray-200 sticky top-0 bg-white">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Search emails or type new email..."
                        value={emailSearchQuery}
                        onChange={(e) => {
                          e.stopPropagation();
                          setEmailSearchQuery(e.target.value);
                          setError(''); // Clear error when typing
                        }}
                        onKeyDown={handleSearchKeyDown}
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        autoFocus
                      />
                      {isNewValidEmail && (
                        <button
                          type="button"
                          onClick={handleAddNewEmail}
                          className="px-3 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm whitespace-nowrap"
                          title={`Add ${emailSearchQuery.trim()}`}
                        >
                          Add Email
                        </button>
                      )}
                    </div>
                  </div>
                  
                  {/* Email List */}
                  <div className="overflow-auto max-h-48">
                    {loadingEmails ? (
                      <div className="px-3 py-4 text-center text-sm text-gray-500">
                        Loading emails...
                      </div>
                    ) : (
                      <>
                        {/* Show new email option if valid */}
                        {isNewValidEmail && (
                          <div
                            className="px-3 py-2 hover:bg-blue-50 cursor-pointer flex items-center border-b border-gray-200 bg-blue-50"
                            onClick={handleAddNewEmail}
                          >
                            <svg className="mr-3 h-4 w-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            <span className="text-sm text-blue-700 font-medium">
                              Add "{emailSearchQuery.trim()}"
                            </span>
                          </div>
                        )}
                        
                        {/* Existing emails list */}
                        {filteredEmails.length === 0 && !isNewValidEmail ? (
                          <div className="px-3 py-4 text-center text-sm text-gray-500">
                            {emailSearchQuery.trim() 
                              ? 'No emails found matching your search. Type a valid email to add it.'
                              : (reportType === 'assessment' && assessmentId 
                                ? 'No learner emails available for this assessment'
                                : 'No emails available')}
                          </div>
                        ) : (
                          filteredEmails.map((email) => (
                            <div
                              key={email}
                              className="px-3 py-2 hover:bg-gray-100 cursor-pointer flex items-center"
                              onClick={() => toggleEmailSelection(email)}
                            >
                              <input
                                type="checkbox"
                                checked={formData.selectedEmails.includes(email)}
                                onChange={() => {}} // Handled by onClick
                                className="mr-3 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                              />
                              <span className="text-sm text-gray-700">{email}</span>
                            </div>
                          ))
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md">
              {error}
            </div>
          )}
        {/* Success Notification */}
        {notificationShow && (
          <div className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-md">
            {notificationMsg}
          </div>
        )}

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-6">
            <button
              type="button"
              onClick={handleCancel}
              className="px-6 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
              title="Cancel and go back"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="button_gen"
              title={isSubmitting ? "Scheduling email report..." : "Schedule email report to be sent automatically"}
            >
              {isSubmitting ? 'Scheduling...' : 'Schedule'}
            </button>
          </div>
        </form>

        {/* Debug Info (only in development) */}
        {/* {process.env.NODE_ENV === 'development' && (
          <div className="mt-8 p-4 bg-gray-100 rounded-md">
            <h3 className="text-sm font-medium text-gray-700 mb-2">Debug Info:</h3>
            <p className="text-xs text-gray-600">Report Type: {reportType}</p>
            <p className="text-xs text-gray-600">Assessment ID: {assessmentId || 'None'}</p>
            <p className="text-xs text-gray-600">Learner ID: {learnerId || 'None'}</p>
            <p className="text-xs text-gray-600">Learner IDs: {learnerIds || 'None'}</p>
            <p className="text-xs text-gray-600">OJT Task ID: {ojtTaskId || ojtIds || 'None'}</p>
            <p className="text-xs text-gray-600">Start Date: {startDate || 'None'}</p>
            <p className="text-xs text-gray-600">End Date: {endDate || 'None'}</p>
          </div>
        )} */}
      </div>
    </div>
  );
}

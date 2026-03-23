import { endpoints } from "@/app/utils/constants";
import instance from "@/lib/axios";

// Get assessments by selection type (tag or name)
export const getAssessmentsBySelectType = async (session, params) => {
  try {
    const res = await instance.get(endpoints.reports.assessmentsSelectType, {
      params,
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Assessments by Select Type Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch assessments",
      details: error.response?.data,
    };
  }
};

// Enhanced search function with better error handling
export const searchAssessments = async (session, searchParams) => {
  try {
    // Validate session and access token
    if (!session?.accessToken) {
      throw new Error('No authentication token available');
    }

    // Ensure proper parameter mapping for API (exclude startDate and endDate from params)
    const apiParams = {
      type: searchParams.type || searchParams.searchType,
      filter: searchParams.filter,
      limit: searchParams.limit || 1000,
    };

    // Validate required parameters
    if (!apiParams.type) {
      throw new Error('Type parameter is required');
    }

    // Convert 'tags' to 'tag' for API call
    if (apiParams.type === 'tags') {
      apiParams.type = 'tag';
    }
    
    // Validate type parameter values
    const validTypes = ['name', 'tag', 'tags'];
    if (!validTypes.includes(apiParams.type === 'tag' ? 'tags' : apiParams.type)) {
      throw new Error(`Invalid type parameter. Must be one of: ${validTypes.join(', ')}`);
    }

    // Remove undefined parameters to avoid sending them to API
    Object.keys(apiParams).forEach(key => {
      if (apiParams[key] === undefined || apiParams[key] === null || apiParams[key] === '') {
        delete apiParams[key];
      }
    });

    // Prepare payload for POST body (with startDate and endDate)
    const payload = {};
    if (searchParams.startDate) payload.startDate = searchParams.startDate;
    if (searchParams.endDate) payload.endDate = searchParams.endDate;

    console.log('Final API parameters:', apiParams); // Debug log
    console.log('Payload (body):', payload); // Debug log

    // Send GET params, but startDate/endDate go into POST body
    // Assuming API endpoint supports POST for this change
    const res = await instance.post(
      endpoints.reports.assessmentsSelectType,
      payload,
      {
        params: apiParams,
        // Don't manually set Authorization header - let axios interceptor handle it
      }
    );

    // Ensure data is properly structured
    const responseData = res.data;
    const dataArray = Array.isArray(responseData)
      ? responseData
      : responseData.data && Array.isArray(responseData.data)
      ? responseData.data
      : [];

    return {
      success: true,
      data: dataArray,
      pagination: responseData.pagination || null,
      total: responseData.total || dataArray.length
    };
  } catch (error) {
    console.error("Search Assessments Error:", error);

    // Handle different types of errors
    if (error.response?.status === 422) {
      return {
        success: false,
        error: `Validation Error: ${error.response?.data?.message || 'Invalid parameters provided'}`,
        details: error.response?.data,
        data: []
      };
    } else if (error.response?.status === 401) {
      return {
        success: false,
        error: 'Authentication failed. Please login again.',
        details: error.response?.data,
        data: []
      };
    } else if (error.response?.status === 403) {
      return {
        success: false,
        error: 'Access denied. You do not have permission to perform this action.',
        details: error.response?.data,
        data: []
      };
    } else if (error.response?.status >= 500) {
      return {
        success: false,
        error: 'Server error. Please try again later.',
        details: error.response?.data,
        data: []
      };
    }

    return {
      success: false,
      error: error.message || "Failed to search assessments",
      details: error.response?.data,
      data: []
    };
  }

};

// Get filter options for assessment search
export const getAssessmentFilterOptions = async (session, searchType) => {
  try {
    // Validate session and access token
    if (!session?.accessToken) {
      throw new Error('No authentication token available');
    }

    // Validate searchType parameter
    if (!searchType) {
      throw new Error('Search type parameter is required');
    }

    // Convert 'tags' to 'tag' for API call
    const apiSearchType = searchType === 'tags' ? 'tag' : searchType;
    
    const validTypes = ['name', 'tag', 'tags'];
    if (!validTypes.includes(searchType)) {
      throw new Error(`Invalid search type. Must be one of: ${validTypes.join(', ')}`);
    }

    const res = await instance.get(endpoints.reports.assessmentsSelectType, {
      params: { 
        type: apiSearchType, // Convert 'tags' to 'tag' for API call
        limit: 1000 
      },
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Assessment Filter Options Error:", error);
    
    // Handle different types of errors
    if (error.response?.status === 422) {
      return {
        success: false,
        error: `Validation Error: ${error.response?.data?.message || 'Invalid parameters provided'}`,
        details: error.response?.data,
        data: []
      };
    } else if (error.response?.status === 401) {
      return {
        success: false,
        error: 'Authentication failed. Please login again.',
        details: error.response?.data,
        data: []
      };
    } else if (error.response?.status === 403) {
      return {
        success: false,
        error: 'Access denied. You do not have permission to perform this action.',
        details: error.response?.data,
        data: []
      };
    } else if (error.response?.status >= 500) {
      return {
        success: false,
        error: 'Server error. Please try again later.',
        details: error.response?.data,
        data: []
      };
    }
    
    return {
      success: false,
      error: error.message || "Failed to fetch filter options",
      details: error.response?.data,
      data: []
    };
  }
};

// Advanced search for assessments using the search API
export const searchAssessmentsAdvanced = async (session, searchParams) => {
  try {
    // Remove undefined parameters to avoid sending them to API
    const cleanParams = { ...searchParams };
    Object.keys(cleanParams).forEach(key => {
      if (cleanParams[key] === undefined || cleanParams[key] === null || cleanParams[key] === '') {
        delete cleanParams[key];
      }
    });
    
    console.log('Advanced search API parameters:', cleanParams); // Debug log

    const res = await instance.get(endpoints.reports.search, {
      params: cleanParams,
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    
    // Ensure data is properly structured
    const responseData = res.data;
    const dataArray = Array.isArray(responseData) ? responseData : 
                     (responseData.data && Array.isArray(responseData.data) ? responseData.data : []);
    
    return {
      success: true,
      data: dataArray,
      pagination: responseData.pagination || null,
      total: responseData.total || dataArray.length
    };
  } catch (error) {
    console.error("Advanced Search Assessments Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to search assessments",
      details: error.response?.data,
      data: []
    };
  }
};

// Search across assessments, OJT tasklists, and learners
export const searchReports = async (session, searchParams) => {
  try {
    console.log('=== SEARCH REPORTS API CALL ===');
    console.log('Search params received:', searchParams);
    
    // Process parameters - only include search_filter_id if it's provided and not empty
    const processedParams = {
      ...searchParams
    };
    
    // Convert array parameters to proper format for GET request
    if (processedParams.search_filter_id !== undefined) {
      if (Array.isArray(processedParams.search_filter_id)) {
        if (processedParams.search_filter_id.length === 0) {
          // If empty array, don't include the parameter (allows date-only searches)
          delete processedParams.search_filter_id;
        } else {
          // For GET requests, we need to send array as comma-separated string
          processedParams.search_filter_id = processedParams.search_filter_id.join(',');
        }
      } else if (!processedParams.search_filter_id || processedParams.search_filter_id === '') {
        // If empty string or falsy, don't include the parameter
        delete processedParams.search_filter_id;
      }
    }
    
    // Handle filter parameter if it exists (it may not be sent anymore)
    if (processedParams.filter !== undefined) {
      if (Array.isArray(processedParams.filter)) {
        if (processedParams.filter.length === 0) {
          delete processedParams.filter;
        } else {
          processedParams.filter = processedParams.filter.join(',');
        }
      } else if (!processedParams.filter || processedParams.filter === '') {
        delete processedParams.filter;
      }
    }
    
    // Remove empty string values from params (API might reject them)
    Object.keys(processedParams).forEach(key => {
      if (processedParams[key] === '' || processedParams[key] === null || processedParams[key] === undefined) {
        delete processedParams[key];
      }
    });
    
    console.log('Processed params for API call:', processedParams);
    
    const res = await instance.get(endpoints.reports.search, {
      params: processedParams,
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    // console.error("Search Reports Error:", error);
    // console.error("Error response:", error.response?.data);
    // console.error("Error status:", error.response?.status);
    // console.error("Error config:", error.config);
    // console.error("Request params that were sent:", error.config?.params);
    
    // Helper to convert snake_case keys to Title Case
    const formatFieldName = (field) =>
      field
        .split("_")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");

    // Build validation message block when API includes field errors
    const validationMessage = (() => {
      const errors = error.response?.data?.errors;
      if (!errors || typeof errors !== "object") {
        // Try to get message from response data
        if (error.response?.data?.message) {
          return error.response.data.message;
        }
        return null;
      }

      return Object.entries(errors)
        .map(([field, messages]) => {
          const normalizedMessages = Array.isArray(messages)
            ? messages.join(", ")
            : messages;
          return `${formatFieldName(field)}: ${normalizedMessages}`;
        })
        .join("\n");
    })();

    // Fallback to general API message or axios message
    const errorMessage =
      validationMessage ||
      error.response?.data?.message ||
      error.message ||
      "Search failed";

    let userFriendlyError = errorMessage;

    // Handle specific database column errors
    if (
      errorMessage.includes("publish_status") &&
      errorMessage.includes("Column not found")
    ) {
      userFriendlyError =
        "Database configuration error: The OJT tasklists table structure is incorrect. Please contact the administrator. (Missing publish_status column)";
    } else if (
      errorMessage.includes("Column not found") &&
      !validationMessage
    ) {
      userFriendlyError =
        "Database configuration error: A required database column is missing. Please contact the administrator.";
    }
    
    return {
      success: false,
      error: userFriendlyError,
      details: error.response?.data,
    };
  }
};

// Create email schedule
export const createEmailSchedule = async (session, payload) => {
  try {
    const res = await instance.post(endpoints.reports.emailSchedules, payload, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Create Email Schedule Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to create email schedule",
      details: error.response?.data,
    };
  }
};

// Get email schedules (if needed for listing/managing schedules)
export const getEmailSchedules = async (session, params = {}) => {
  try {
    const res = await instance.get(endpoints.reports.emailSchedules, {
      params,
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Email Schedules Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch email schedules",
      details: error.response?.data,
    };
  }
};

// Update email schedule (if needed)
export const updateEmailSchedule = async (session, scheduleId, payload) => {
  try {
    const res = await instance.put(`${endpoints.reports.emailSchedules}/${scheduleId}`, payload, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Update Email Schedule Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to update email schedule",
      details: error.response?.data,
    };
  }
};

// Delete email schedule (if needed)
export const deleteEmailSchedule = async (session, scheduleId) => {
  try {
    const res = await instance.delete(`${endpoints.reports.emailSchedules}/${scheduleId}`, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Delete Email Schedule Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to delete email schedule",
      details: error.response?.data,
    };
  }
};

// Get assessment dashboard data
export const getAssessmentDashboard = async (session, assessmentId, dateParams = {}) => {
  try {
    const url = endpoints.reports.assessmentDashboard.replace('{assessment_id}', assessmentId);
    
    // Build parameters for POST body
    const params = {};
    if (dateParams.start_date) {
      params.start_date = dateParams.start_date;
    }
    if (dateParams.end_date) {
      params.end_date = dateParams.end_date;
    }
    
    const res = await instance.post(url, params, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Assessment Dashboard Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch assessment dashboard",
      details: error.response?.data,
    };
  }
};

// Get learner assessment dashboard data (from assessment perspective)
export const getLearnerAssessmentDashboard = async (session, assessmentId, learnerId) => {
  try {
    const url = endpoints.reports.AssessmentlearnerDashboard
      .replace('{assessment_id}', assessmentId)
      .replace('{learner_id}', learnerId);
    const res = await instance.get(url, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Learner Assessment Dashboard Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch learner assessment dashboard",
      details: error.response?.data,
    };
  }
};

// Download assessment report file
export const downloadAssessmentReport = async (session, assessmentId, format = 'pdf', dateParams = {}) => {
  try {
    const url = endpoints.reports.assessmentExport.replace('{assessment_id}', assessmentId);
    const formatParam = (format || 'pdf').toLowerCase();

    // Build parameters for POST body
    const params = {
      format: formatParam,
    };
    if (dateParams.start_date) {
      params.start_date = dateParams.start_date;
    }
    if (dateParams.end_date) {
      params.end_date = dateParams.end_date;
    }

    const res = await instance.post(url, params, {
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
        Accept: 'application/octet-stream, application/pdf, text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Type': 'application/json',
      },
      responseType: 'blob', // Important for file downloads
      timeout: 30000, // 30 second timeout for large files
    });
    
    return {
      success: true,
      data: res.data,
      headers: res.headers,
    };
  } catch (error) {
    console.error("Download Assessment Report Error:", error);
    
    // Handle blob error responses
    if (error.response?.data instanceof Blob) {
      try {
        const text = await error.response.data.text();
        const errorData = JSON.parse(text);
        return {
          success: false,
          error: errorData.message || "Failed to download assessment report",
          details: errorData,
          status: error.response?.status,
        };
      } catch (parseError) {
        return {
          success: false,
          error: "Failed to download assessment report",
          details: error.response?.data,
          status: error.response?.status,
        };
      }
    }
    
    return {
      success: false,
      error: error.response?.data?.message || error.message || "Failed to download assessment report",
      details: error.response?.data,
      status: error.response?.status,
    };
  }
};

// Add Assessment Learner Attempts API
export const addAssessmentLearnerAttempts = async (session, assessmentId, learnerId, attemptsData) => {
  console.log('call api addAssessmentLearnerAttempts');
  console.log('assessmentId', assessmentId);
  console.log('learnerId', learnerId);
  console.log('attemptsData', attemptsData);
  try {
    const url = endpoints.reports.addAssessmentLearnerAttempts
      .replace('{assessment_id}', assessmentId)
      .replace('{learner_id}', learnerId);
    // The API expects the attemptsData (tdata) to be sent in the body.
    // Example attemptsData: { additional_attempts: 2, reason: "Technical issues during assessment" }
    // No extra code needed here, as attemptsData is already passed as the body in the POST request below.
    // Ensure the payload matches the required structure:
    // { additional_attempts: 2, reason: "Technical issues during assessment" }
    // If attemptsData is just a number, convert it to the correct object.
   

    const res = await instance.post(
      url,
      attemptsData,
      {
        headers: {
          // Don't manually set Authorization header - let axios interceptor handle it
          'Content-Type': 'application/json',
        },
      }
    );

    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Add Assessment Learner Attempts Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to add assessment learner attempts",
      details: error.response?.data,
    };
  }
};


// Download learner assessment report file
export const downloadLearnerAssessmentReport = async (session, assessmentId, learnerId, format = 'pdf', dateParams = {}) => {
  try {
    let url = endpoints.reports.learnerAssessmentExport
      .replace('{assessment_id}', assessmentId)
      .replace('{learner_id}', learnerId);
    const formatParam = (format || 'pdf').toLowerCase();
    
    console.log('=== LEARNER ASSESSMENT EXPORT API CALL ===');
    console.log('Full URL:', url);
    console.log('Assessment ID:', assessmentId);
    console.log('Learner ID:', learnerId);
    console.log('Format:', format);
    console.log('Session token available:', !!session?.accessToken);
    
    // Build parameters for POST body
    const params = {
      format: formatParam,
    };
    if (dateParams.start_date) {
      params.start_date = dateParams.start_date;
    }
    if (dateParams.end_date) {
      params.end_date = dateParams.end_date;
    }
    
    const res = await instance.post(url, params, {
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
        'Accept': 'application/octet-stream, application/pdf, text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Type': 'application/json',
      },
      responseType: 'blob', // Important for file downloads
      timeout: 30000, // 30 second timeout for large files
    });
    
    console.log('API Response Status:', res.status);
    console.log('API Response Headers:', res.headers);
    
    return {
      success: true,
      data: res.data,
      headers: res.headers,
    };
  } catch (error) {
    console.error("Download Learner Assessment Report Error:", error);
    console.error("Error Response:", error.response);
    console.error("Error Status:", error.response?.status);
    console.error("Error Data:", error.response?.data);
    
    // Handle blob error responses
    if (error.response?.data instanceof Blob) {
      try {
        const text = await error.response.data.text();
        const errorData = JSON.parse(text);
        return {
          success: false,
          error: errorData.message || "Failed to download learner assessment report",
          details: errorData,
          status: error.response?.status,
        };
      } catch (parseError) {
        return {
          success: false,
          error: "Failed to download learner assessment report",
          details: error.response?.data,
          status: error.response?.status,
        };
      }
    }
    
    return {
      success: false,
      error: error.response?.data?.message || error.message || "Failed to download learner assessment report",
      details: error.response?.data,
      status: error.response?.status,
    };
  }
};

// Download OJT tasklist dashboard report
export const downloadOJTDashboardReport = async (session, tasklistId, format = 'csv', dateParams = {}) => {
  try {
    const url = endpoints.reports.ojtTasklistExport.replace('{tasklist_id}', tasklistId);
    const formatParam = (format || 'csv').toLowerCase();

    // Build parameters for POST body
    const params = {
      format: formatParam,
    };
    if (dateParams.start_date) {
      params.start_date = dateParams.start_date;
    }
    if (dateParams.end_date) {
      params.end_date = dateParams.end_date;
    }

    const res = await instance.post(url, params, {
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
        Accept: 'application/octet-stream, application/pdf, text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Type': 'application/json',
      },
      responseType: 'blob',
      timeout: 30000,
    });

    return {
      success: true,
      data: res.data,
      headers: res.headers,
    };
  } catch (error) {
    console.error("Download OJT Dashboard Report Error:", error);
    
    // Handle blob error responses
    if (error.response?.data instanceof Blob) {
      try {
        const text = await error.response.data.text();
        const errorData = JSON.parse(text);
        return {
          success: false,
          error: errorData.message || "Failed to download OJT dashboard report",
          details: errorData,
          status: error.response?.status,
        };
      } catch (parseError) {
        return {
          success: false,
          error: "Failed to download OJT dashboard report",
          details: error.response?.data,
          status: error.response?.status,
        };
      }
    }
    
    return {
      success: false,
      error: error.response?.data?.message || error.message || "Failed to download OJT dashboard report",
      details: error.response?.data,
      status: error.response?.status,
    };
  }
};

// Download learner dashboard report file
export const downloadLearnerDashboardReport = async (session, learnerId, format = 'pdf', dateParams = {}) => {
  try {
    const url = endpoints.reports.learnerExport.replace('{learner_id}', learnerId);
    const formatParam = (format || 'pdf').toLowerCase();

    // Build parameters for POST body
    const params = {
      format: formatParam,
    };
    if (dateParams.start_date) {
      params.start_date = dateParams.start_date;
    }
    if (dateParams.end_date) {
      params.end_date = dateParams.end_date;
    }

    const res = await instance.post(url, params, {
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
        Accept: 'application/octet-stream, application/pdf, text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Type': 'application/json',
      },
      responseType: 'blob',
      timeout: 30000,
    });

    return {
      success: true,
      data: res.data,
      headers: res.headers,
    };
  } catch (error) {
    console.error("Download Learner Dashboard Report Error:", error);
    
    // Handle blob error responses
    if (error.response?.data instanceof Blob) {
      try {
        const text = await error.response.data.text();
        const errorData = JSON.parse(text);
        return {
          success: false,
          error: errorData.message || "Failed to download learner dashboard report",
          details: errorData,
          status: error.response?.status,
        };
      } catch (parseError) {
        return {
          success: false,
          error: "Failed to download learner dashboard report",
          details: error.response?.data,
          status: error.response?.status,
        };
      }
    }
    
    return {
      success: false,
      error: error.response?.data?.message || error.message || "Failed to download learner dashboard report",
      details: error.response?.data,
      status: error.response?.status,
    };
  }
};

// Get learner performance data for assessment
export const getLearnerPerformanceData = async (session, assessmentId) => {
  try {
    const url = endpoints.reports.assessmentLearners.replace('{assessment_id}', assessmentId);
    const res = await instance.get(url, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Learner Performance Data Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch learner performance data",
      details: error.response?.data,
    };
  }
};

// Get questions data for assessment
export const getQuestionsData = async (session, assessmentId) => {
  try {
    const url = endpoints.reports.assessmentQuestions.replace('{assessment_id}', assessmentId);
    const res = await instance.get(url, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Questions Data Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch questions data",
      details: error.response?.data,
    };
  }
};

// Get question statistics for assessment
export const getQuestionStatistics = async (session, assessmentId, questionId) => {
  try {
    const url = endpoints.reports.assessmentQuestionStatistics
      .replace('{assessment_id}', assessmentId)
      .replace('{question_id}', questionId);
    const res = await instance.get(url, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Question Statistics Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch question statistics",
      details: error.response?.data,
    };
  }
};

// Get assessment charts data
export const getAssessmentChartsData = async (session, assessmentId) => {
  try {
    const url = endpoints.reports.assessmentCharts.replace('{assessment_id}', assessmentId);
    const res = await instance.get(url, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Assessment Charts Data Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch charts data",
      details: error.response?.data,
    };
  }
};

// Get OJT task lists by selection type (tag or name)
export const getOJTTaskListsBySelectType = async (session, params) => {
  try {
    const res = await instance.get(endpoints.reports.ojtSelectType, {
      params,
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get OJT Task Lists by Select Type Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch OJT task lists",
      details: error.response?.data,
    };
  }
};

// Get learners by selection type (name)
export const getLearnersBySelectType = async (session, params) => {
  try {
    const res = await instance.get(endpoints.reports.learnerSelectType, {
      params,
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Learners by Select Type Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch learners",
      details: error.response?.data,
    };
  }
};

// ==================== OJT REPORT APIs ====================

// Get OJT tasklist dashboard data
export const getOJTDashboard = async (session, tasklistId, dateParams = {}) => {
  try {
    const url = endpoints.reports.ojtDashboard.replace('{tasklist_id}', tasklistId);
    
    // Build parameters for POST body
    const params = {};
    if (dateParams.start_date) {
      params.start_date = dateParams.start_date;
    }
    if (dateParams.end_date) {
      params.end_date = dateParams.end_date;
    }
    
    const res = await instance.post(url, params, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get OJT Dashboard Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || error.message || "Failed to fetch OJT dashboard",
      details: {
        ...error.response?.data,
        status: error.response?.status, // Include status code for 404 detection
      },
      status: error.response?.status, // Also include status at top level for easier access
    };
  }
};

// Get OJT learner dashboard data for specific tasklist
export const getOJTLearnerDashboard = async (session, ojtTasklistId, learnerId, dateParams = {}) => {
  try {
    const url = endpoints.reports.ojtLearnerDashboard
      .replace('{ojt_tasklist_id}', ojtTasklistId)
      .replace('{learner_id}', learnerId);
    
    // Build parameters for POST body
    const params = {};
    if (dateParams.start_date) {
      params.start_date = dateParams.start_date;
    }
    if (dateParams.end_date) {
      params.end_date = dateParams.end_date;
    }
    
    const res = await instance.post(url, params, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get OJT Learner Dashboard Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch OJT learner dashboard",
      details: error.response?.data,
    };
  }
};

// Get OJT instructor task tracker dashboard
export const getOJTInstructorTaskTracker = async (session, params = {}) => {
  console.log('call api ')
  try {
    const res = await instance.get(endpoints.reports.ojtInstructorTaskTracker, {
      params,
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get OJT Instructor Task Tracker Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch OJT instructor task tracker",
      details: error.response?.data,
    };
  }
};

// Get list of instructors for a task list
export const getInstructorList = async (session, tasklistId) => {
  try {
    if (!tasklistId) {
      throw new Error('Tasklist ID is required to fetch instructors');
    }

    const res = await instance.get(
      endpoints.reports.instructorList.replace('{tasklist_id}', tasklistId),
      {
      // Don't manually set Authorization header - let axios interceptor handle it
      }
    );
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Instructor List Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch instructor list",
      details: error.response?.data,
    };
  }
};



// Download learner OJT report file
export const downloadInstructorOJTReport = async (session, instructorId, format = 'pdf', dateParams = {}) => {
  try {
    let url = endpoints.reports.ojtInstructorTaskTrackerExport
      .replace('{instructor_id}', instructorId);
    
    const formatParam = (format || 'pdf').toLowerCase();
    
    console.log('=== LEARNER OJT EXPORT API CALL ===');
    console.log('Full URL:', url);
    console.log('Instructor ID:', instructorId);
    console.log('Format:', format);
    console.log('Session token available:', !!session?.accessToken);
    
    // Build parameters for POST body
    const params = {
      format: formatParam,
    };
    if (dateParams.start_date) {
      params.start_date = dateParams.start_date;
    }
    if (dateParams.end_date) {
      params.end_date = dateParams.end_date;
    }
    
    const res = await instance.post(url, params, {
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
        'Accept': 'application/octet-stream, application/pdf, text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Type': 'application/json',
      },
      responseType: 'blob',
      timeout: 30000,
    });
    
    console.log('API Response Status:', res.status);
    console.log('API Response Headers:', res.headers);
    
    return {
      success: true,
      data: res.data,
      headers: res.headers,
    };
  } catch (error) {
    console.error("Download Instructor OJT Report Error:", error);
    console.error("Error Response:", error.response);
    console.error("Error Status:", error.response?.status);
    console.error("Error Data:", error.response?.data);
    
    // Handle blob error responses
    if (error.response?.data instanceof Blob) {
      try {
        const text = await error.response.data.text();
        const errorData = JSON.parse(text);
        return {
          success: false,
          error: errorData.message || "Failed to download instructor OJT report",
          details: errorData,
          status: error.response?.status,
        };
      } catch (parseError) {
        return {
          success: false,
          error: "Failed to download instructor OJT report",
          details: error.response?.data,
          status: error.response?.status,
        };
      }
    }
    
    return {
      success: false,
      error: error.response?.data?.message || error.message || "Failed to download learner OJT report",
      details: error.response?.data,
      status: error.response?.status,
    };
  }
};


// ==================== LEARNER REPORT APIs ====================

// Get learner dashboard data
export const getLearnerDashboard = async (session, learnerId, dateParams = {}) => {
  try {
    const url = endpoints.reports.learnerDashboard.replace('{learner_id}', learnerId);
    
    // Build parameters for POST body
    const params = {};
    if (dateParams.start_date) {
      params.start_date = dateParams.start_date;
    }
    if (dateParams.end_date) {
      params.end_date = dateParams.end_date;
    }
    
    const res = await instance.post(url, params, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Learner Dashboard Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch learner dashboard",
      details: error.response?.data,
    };
  }
};

export const getAssessmentLearnerDashboard = async (session, assessmentId, learnerId, dateParams = {}) => {
  try {
    const url = endpoints.reports.AssessmentlearnerDashboard
      .replace('{assessment_id}', assessmentId)
      .replace('{learner_id}', learnerId);
    
    // Build parameters for POST body
    const params = {};
    if (dateParams.start_date) {
      params.start_date = dateParams.start_date;
    }
    if (dateParams.end_date) {
      params.end_date = dateParams.end_date;
    }
    
    const res = await instance.post(url, params, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Assessment Learner Dashboard Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch assessment learner dashboard",
      details: error.response?.data,
    };
  }
};

//get question data for assessment

export const getQuestionDataApi = async (session, slug, attemptId, assessmentId, learnerId) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  //'/questions/{slug}/attempt/{attempt_id}
  const res = await instance.get(`${endpoints.questions}/${slug}/attempt/${attemptId}`, {
    params: {
      assessment_id: assessmentId,
      learner_id: parseInt(learnerId),
    },
  });
  return res.data;
};



// Get assessment learner dashboard data for a specific attempt
export const getAssessmentLearnerDashboardByAttempt = async (session, assessmentId, learnerId, attemptId, dateParams = {}) => {
  try {
    const url = endpoints.reports.AssessmentlearnerDashboardByAttempt
      .replace('{assessment_id}', assessmentId)
      .replace('{learner_id}', learnerId)
      .replace('{attempt_id}', attemptId);
    
    // Build parameters for POST body
    const params = {};
    if (dateParams.start_date) {
      params.start_date = dateParams.start_date;
    }
    if (dateParams.end_date) {
      params.end_date = dateParams.end_date;
    }
    
    const res = await instance.post(url, params, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Assessment Learner Dashboard By Attempt Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch assessment learner dashboard for attempt",
      details: error.response?.data,
    };
  }
};

// Get learner assessment dashboard data for specific assessment (learner-focused)
export const getLearnerAssessmentDashboardFromLearner = async (session, learnerId, assessmentId, dateParams = {}) => {
  try {
    const url = endpoints.reports.learnerAssessmentDashboard
      .replace('{learner_id}', learnerId)
      .replace('{assessment_id}', assessmentId);
    
    // Build parameters for POST body
    const params = {};
    if (dateParams.start_date) {
      params.start_date = dateParams.start_date;
    }
    if (dateParams.end_date) {
      params.end_date = dateParams.end_date;
    }
    
    const res = await instance.post(url, params, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Learner Assessment Dashboard Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch learner assessment dashboard",
      details: error.response?.data,
    };
  }
};

// Get learner OJT task dashboard data for specific task
export const getLearnerOJTTaskDashboard = async (session, learnerId, ojtTaskId, dateParams = {}) => {
  try {
    const url = endpoints.reports.learnerOjtTaskDashboard
      .replace('{learner_id}', learnerId)
      .replace('{ojt_task_id}', ojtTaskId);
    
    // Build parameters for POST body
    const params = {};
    if (dateParams.start_date) {
      params.start_date = dateParams.start_date;
    }
    if (dateParams.end_date) {
      params.end_date = dateParams.end_date;
    }
    
    const res = await instance.post(url, params, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Learner OJT Task Dashboard Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch learner OJT task dashboard",
      details: error.response?.data,
    };
  }
};

// Download learner OJT report file
export const downloadLearnerOJTReport = async (session, tasklistId, learnerId, format = 'pdf', dateParams = {}) => {
  try {
    let url = endpoints.reports.ojtLearnerExport
      .replace('{tasklist_id}', tasklistId)
      .replace('{learner_id}', learnerId);
    
    const formatParam = (format || 'pdf').toLowerCase();
    
    console.log('=== LEARNER OJT EXPORT API CALL ===');
    console.log('Full URL:', url);
    console.log('Tasklist ID:', tasklistId);
    console.log('Learner ID:', learnerId);
    console.log('Format:', format);
    console.log('Session token available:', !!session?.accessToken);
    
    // Build parameters for POST body
    const params = {
      format: formatParam,
    };
    if (dateParams.start_date) {
      params.start_date = dateParams.start_date;
    }
    if (dateParams.end_date) {
      params.end_date = dateParams.end_date;
    }
    
    const res = await instance.post(url, params, {
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
        'Accept': 'application/octet-stream, application/pdf, text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Type': 'application/json',
      },
      responseType: 'blob',
      timeout: 30000,
    });
    
    console.log('API Response Status:', res.status);
    console.log('API Response Headers:', res.headers);
    
    return {
      success: true,
      data: res.data,
      headers: res.headers,
    };
  } catch (error) {
    console.error("Download Learner OJT Report Error:", error);
    console.error("Error Response:", error.response);
    console.error("Error Status:", error.response?.status);
    console.error("Error Data:", error.response?.data);
    
    // Handle blob error responses
    if (error.response?.data instanceof Blob) {
      try {
        const text = await error.response.data.text();
        const errorData = JSON.parse(text);
        return {
          success: false,
          error: errorData.message || "Failed to download learner OJT report",
          details: errorData,
          status: error.response?.status,
        };
      } catch (parseError) {
        return {
          success: false,
          error: "Failed to download learner OJT report",
          details: error.response?.data,
          status: error.response?.status,
        };
      }
    }
    
    return {
      success: false,
      error: error.response?.data?.message || error.message || "Failed to download learner OJT report",
      details: error.response?.data,
      status: error.response?.status,
    };
  }
};

// Get filter options for OJT search
export const getOJTFilterOptions = async (session, searchType) => {
  try {
    // Validate session and access token
    if (!session?.accessToken) {
      throw new Error('No authentication token available');
    }

    // Validate searchType parameter
    if (!searchType) {
      throw new Error('Search type parameter is required');
    }

    // Convert 'tags' to 'tag' for API call
    const apiSearchType = searchType === 'tags' ? 'tag' : searchType;
    
    // Validate type parameter values
    const validTypes = ['name', 'tag', 'tags', 'status', 'department'];
    if (!validTypes.includes(searchType)) {
      throw new Error(`Invalid type parameter. Must be one of: ${validTypes.join(', ')}`);
    }

    console.log('=== OJT FILTER OPTIONS API CALL ===');
    console.log('Search type:', searchType);
    console.log('API search type (converted):', apiSearchType);

    const res = await instance.get(endpoints.reports.ojtSelectType, {
      params: { type: apiSearchType },
      // Don't manually set Authorization header - let axios interceptor handle it
    });

    console.log('OJT Filter options response:', res.data);

    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get OJT Filter Options Error:", error);
    
    // Check for specific database column errors
    const errorMessage = error.response?.data?.message || error.message || "Failed to fetch OJT filter options";
    let userFriendlyError = errorMessage;
    
    // Handle specific database column errors
    if (errorMessage.includes("publish_status") && errorMessage.includes("Column not found")) {
      userFriendlyError = "Database configuration error: The OJT tasklists table structure is incorrect. Please contact the administrator. (Missing publish_status column)";
    } else if (errorMessage.includes("Column not found")) {
      userFriendlyError = "Database configuration error: A required database column is missing. Please contact the administrator.";
    }
    
    return {
      success: false,
      error: userFriendlyError,
      details: error.response?.data,
    };
  }
};

// Get filter options for learner search
export const getLearnerFilterOptions = async (session, searchType) => {
  try {
    // Validate session and access token
    if (!session?.accessToken) {
      throw new Error('No authentication token available');
    }

    // Validate searchType parameter
    if (!searchType) {
      throw new Error('Search type parameter is required');
    }

    // Validate type parameter values
    const validTypes = ['name', 'id'];
    if (!validTypes.includes(searchType)) {
      throw new Error(`Invalid type parameter. Must be one of: ${validTypes.join(', ')}`);
    }

    console.log('=== LEARNER FILTER OPTIONS API CALL ===');
    console.log('Search type:', searchType);

    const res = await instance.get(endpoints.reports.learnerSelectType, {
      params: { type: searchType },
      // Don't manually set Authorization header - let axios interceptor handle it
    });

    console.log('Learner Filter options response:', res.data);

    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Learner Filter Options Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch learner filter options",
      details: error.response?.data,
    };
  }
};

export const assessmentLearnerEmailList = async (session, assessmentId) => {
  try {
    const url = endpoints.reports.assessmentLearnerEmailList
      
    const res = await instance.get(url, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Learner Email List Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch learner email list",
      details: error.response?.data,
    };
  }
};

export const emailShedulerReport = async (session, payload) => {
  try {
    const url = endpoints.reports.emailSchedules
    const res = await instance.post(url, payload, {
      // Don't manually set Authorization header - let axios interceptor handle it
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
  console.error("Email Scheduler Report Error:", error);
  return {
    success: false,
    error: error.response?.data?.message || "Failed to send email scheduler report",
    details: error.response?.data,
  };
}
};
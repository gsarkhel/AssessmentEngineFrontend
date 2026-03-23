import { endpoints } from "@/app/utils/constants";
import instance from "@/lib/axios";

export const createAssessment = async (session, payload) => {
  const res = await instance.post(endpoints.assessment, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const getAssessmentApi = async (session, slug) => {
  const res = await instance.get(`${endpoints.assessment}/${slug}`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const getAssessments = async (session, filters) => {
  console.log("🔍 getAssessments called with session:", session);
  console.log("🔍 Access token:", session?.accessToken ? `${session.accessToken.substring(0, 20)}...` : 'No token');
  
  const res = await instance.get(endpoints.assessment, {
    params: filters,
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const updateAssessmentApi = async (session, slug, payload) => {
  console.log("updateAssessmentApi", slug, payload);
  const res = await instance.put(`${endpoints.assessment}/${slug}`, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const deleteAssessmentApi = async (session, payload) => {
  try {
    const response = await instance.delete(`${endpoints.assessment}`, {
      data: { slugs: payload },
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
      },
    });

    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    console.error("Delete Assessment Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Delete failed",
      details: error.response?.data,
    };
  }
};

// Alias for backward compatibility
export const deleteAssessments = deleteAssessmentApi;

export const getAssessmentBySlug = async (session, slug) => {
  const res = await instance.get(`${endpoints.assessment}/${slug}`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const getAssessmentBySlugDetails = async (session, slug) => {
  const res = await instance.get(`${endpoints.assessment}/${slug}/details`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};
export const updateAssessmentStatus = async (session, payload) => {
  const res = await instance.post(endpoints.assessmentStatus, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const publishAssessment = async (session, slug, customId = null, title = "") => {
  const payload = {
    publish_status: "published",
  };

  if (customId) {
    payload.custom_id = customId;
  }

  // Helper function to sanitize filename (remove invalid characters)
  const sanitizeFilename = (str) => {
    if (!str) return "";
    // Replace invalid filename characters with underscore
    return str.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
  };

  // Fetch title from API if not provided (for low bandwidth scenarios)
  let assessmentTitle = title;
  if (!assessmentTitle || assessmentTitle.trim() === "") {
    try {
      console.log("Title not provided, fetching from API...");
      const assessmentData = await getAssessmentBySlug(session, slug);
      assessmentTitle = assessmentData?.data?.title || assessmentData?.title || "";
      console.log("Fetched title from API:", assessmentTitle);
    } catch (error) {
      console.warn("Failed to fetch title from API, using fallback:", error);
      // Continue with empty title - will use ID only
    }
  }

  const res = await instance.patch(
    endpoints.publishAssessment?.replace("{slug}", slug),
    payload,
    {
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
      },
      responseType: 'blob', // Set response type to blob for zip file
    }
  );
  
  console.log(customId, slug);
  // Extract filename from response headers or use default
  const contentDisposition = res.headers['content-disposition'];
  
  // Build filename with proper fallback handling
  let filename;
  if (contentDisposition) {
    const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    if (filenameMatch && filenameMatch[1]) {
      filename = filenameMatch[1].replace(/['"]/g, '');
    }
  }
  
  // If no filename from headers, construct it with sanitized title
  if (!filename) {
    const sanitizedTitle = sanitizeFilename(assessmentTitle);
    filename =  sanitizedTitle ? sanitizedTitle : sanitizeFilename(slug);
    const identifier = customId || slug;
    
    if (filename && filename.trim() !== "") {
      filename = `${filename}-${identifier}-published.zip`;
    }
  }
  
  // Create blob and download
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Browser APIs are not available. This function must be called from the client side.');
  }
  
  const blob = new Blob([res.data], { type: 'application/zip' });
  const url = window.URL.createObjectURL(blob);
  
  // Create invisible link and trigger download
  const link = document.createElement('a');
  link.style.display = 'none';
  link.href = url;
  link.download = filename;
  
  // Append to body, click, and remove immediately
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  // Clean up the URL
  window.URL.revokeObjectURL(url);
  
  return { success: true, message: 'Assessment published and downloaded successfully' };
};

export const getAssessmentAuditTrail = async (session, slug) => {
  try {
    const res = await instance.get(`/api/assessments/${slug}/audit-trail`, {
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
      },
    });
    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error("Get Assessment Audit Trail Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to fetch audit trail",
      details: error.response?.data,
    };
  }
};

export const exportAssessment = async (session, assessmentId, customId = null, title = "") => {
  try {
    // Helper function to sanitize filename (remove invalid characters)
    const sanitizeFilename = (str) => {
      if (!str) return "";
      // Replace invalid filename characters with underscore
      return str.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
    };

    // Fetch title from API if not provided (for low bandwidth scenarios)
    let assessmentTitle = title;
    if (!assessmentTitle || assessmentTitle.trim() === "") {
      try {
        console.log("Title not provided for export, fetching from API...");
        // Try to get slug from assessmentId or fetch by ID
        // Note: This assumes assessmentId might be a slug, adjust if needed
        const assessmentData = await getAssessmentBySlug(session, assessmentId);
        assessmentTitle = assessmentData?.data?.title || assessmentData?.title || "";
        console.log("Fetched title from API for export:", assessmentTitle);
      } catch (error) {
        console.warn("Failed to fetch title from API for export, using fallback:", error);
        // Continue with empty title - will use ID only
      }
    }

    const res = await instance.get('/api/assessments/export', {
      params: {
        assessment_id: assessmentId
      },
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
      },
      responseType: 'blob', // Set response type to blob for Excel file
    });
    console.log(customId, assessmentId);
    // Extract filename from response headers or use default
    const contentDisposition = res.headers['content-disposition'];
    
    // Build filename with proper fallback handling
    let filename;
    if (contentDisposition) {
      const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
      if (filenameMatch && filenameMatch[1]) {
        filename = filenameMatch[1].replace(/['"]/g, '');
      }
    }
    
    // If no filename from headers, construct it with sanitized title
    if (!filename) {
      const sanitizedTitle = sanitizeFilename(assessmentTitle);
      const identifier = customId || assessmentId;
      
      if (sanitizedTitle && sanitizedTitle.trim() !== "") {
        filename = `${sanitizedTitle}-${identifier}-export.xlsx`;
      } else {
        // Fallback: use only identifier if title is still missing
        filename = `${identifier}-export.xlsx`;
      }
    }
    
    // Create blob and download
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      throw new Error('Browser APIs are not available. This function must be called from the client side.');
    }
    
    const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    
    // Create invisible link and trigger download
    const link = document.createElement('a');
    link.style.display = 'none';
    link.href = url;
    link.download = filename;
    
    // Append to body, click, and remove immediately
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    // Clean up the URL
    window.URL.revokeObjectURL(url);
    
    return { 
      success: true, 
      message: 'Assessment exported successfully',
      filename: filename
    };
  } catch (error) {
    console.error("Export Assessment Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Failed to export assessment",
      details: error.response?.data,
    };
  }
};

export const removeQuestionBankFromAssessment = async (session, assessmentSlug, questionBankSlug) => {
  try {
    console.log("API Call Details:", {
      url: `/api/assessments/${assessmentSlug}/question-banks/${questionBankSlug}`,
      assessmentSlug,
      questionBankSlug,
      hasAccessToken: !!session?.accessToken
    });

    const res = await instance.delete(`/api/assessments/${assessmentSlug}/question-banks/${questionBankSlug}`, {
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
      },
    });
    
    return {
      success: true,
      data: res.data,
      message: 'Question bank removed from assessment successfully'
    };
  } catch (error) {
    console.error("Remove Question Bank from Assessment Error:", error);
    console.error("Error Response:", error.response?.data);
    console.error("Error Status:", error.response?.status);
    
    // Handle specific error cases
    if (error.response?.status === 404) {
      return {
        success: false,
        error: "Question bank not found in assessment",
        details: error.response?.data,
        isNotFound: true
      };
    } else if (error.response?.status === 400) {
      return {
        success: false,
        error: "Invalid request - question bank may not be associated with this assessment",
        details: error.response?.data,
        isBadRequest: true
      };
    } else if (error.response?.status === 422) {
      return {
        success: false,
        error: "Question bank cannot be removed - it may not be associated with this assessment or the assessment may be in a state that prevents removal",
        details: error.response?.data,
        isUnprocessable: true
      };
    }
    
    return {
      success: false,
      error: error.response?.data?.message || "Failed to remove question bank from assessment",
      details: error.response?.data,
    };
  }
};
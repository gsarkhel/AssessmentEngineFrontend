import { endpoints } from "@/app/utils/constants";
import instance from "@/lib/axios";
import { createSsoSession, getSsoHeaders } from "@/utils/ssoApiClient";

/**
 * SSO-enabled Assessment API functions
 * These functions automatically use SSO token when available
 */

/**
 * Create a new assessment using SSO token
 * @param {Object} payload - Assessment data
 * @returns {Promise<Object>} API response
 */
export const createAssessmentWithSso = async (payload) => {
  const ssoSession = createSsoSession();
  
  if (!ssoSession) {
    throw new Error('No SSO session available. Please log in with Workday SSO.');
  }
  
  const res = await instance.post(endpoints.assessment, payload, {
    headers: getSsoHeaders(),
  });
  return res.data;
};

/**
 * Get assessment by slug using SSO token
 * @param {string} slug - Assessment slug
 * @returns {Promise<Object>} API response
 */
export const getAssessmentWithSso = async (slug) => {
  const ssoSession = createSsoSession();
  
  if (!ssoSession) {
    throw new Error('No SSO session available. Please log in with Workday SSO.');
  }
  
  const res = await instance.get(`${endpoints.assessment}/${slug}`, {
    headers: getSsoHeaders(),
  });
  return res.data;
};

/**
 * Get assessments list using SSO token
 * @param {Object} filters - Query filters
 * @returns {Promise<Object>} API response
 */
export const getAssessmentsWithSso = async (filters) => {
  const ssoSession = createSsoSession();
  
  if (!ssoSession) {
    throw new Error('No SSO session available. Please log in with Workday SSO.');
  }
  
  const res = await instance.get(endpoints.assessment, { params: filters,
    headers: getSsoHeaders() });
  return res.data;
};

/**
 * Update assessment using SSO token
 * @param {string} slug - Assessment slug
 * @param {Object} payload - Update data
 * @returns {Promise<Object>} API response
 */
export const updateAssessmentWithSso = async (slug, payload) => {
  const ssoSession = createSsoSession();
  
  if (!ssoSession) {
    throw new Error('No SSO session available. Please log in with Workday SSO.');
  }
  
  console.log("updateAssessmentWithSso", slug, payload);
  const res = await instance.put(`${endpoints.assessment}/${slug}`, payload, {
    headers: getSsoHeaders(),
  });
  return res.data;
};

/**
 * Delete assessment using SSO token
 * @param {Array} slugs - Array of assessment slugs to delete
 * @returns {Promise<Object>} API response
 */
export const deleteAssessmentWithSso = async (slugs) => {
  const ssoSession = createSsoSession();
  
  if (!ssoSession) {
    throw new Error('No SSO session available. Please log in with Workday SSO.');
  }
  
  try {
    const response = await instance.delete(`${endpoints.assessment}`, {
      data: { slugs: slugs },
      headers: getSsoHeaders(),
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

/**
 * Get assessment details using SSO token
 * @param {string} slug - Assessment slug
 * @returns {Promise<Object>} API response
 */
export const getAssessmentDetailsWithSso = async (slug) => {
  const ssoSession = createSsoSession();
  
  if (!ssoSession) {
    throw new Error('No SSO session available. Please log in with Workday SSO.');
  }
  
  const res = await instance.get(`${endpoints.assessment}/${slug}/details`, {
    headers: getSsoHeaders(),
  });
  return res.data;
};

/**
 * Update assessment status using SSO token
 * @param {Object} payload - Status update data
 * @returns {Promise<Object>} API response
 */
export const updateAssessmentStatusWithSso = async (payload) => {
  const ssoSession = createSsoSession();
  
  if (!ssoSession) {
    throw new Error('No SSO session available. Please log in with Workday SSO.');
  }
  
  const res = await instance.post(endpoints.assessmentStatus, payload, {
    headers: getSsoHeaders(),
  });
  return res.data;
};

/**
 * Publish assessment using SSO token
 * @param {string} slug - Assessment slug
 * @returns {Promise<Object>} API response
 */
export const publishAssessmentWithSso = async (slug) => {
  const ssoSession = createSsoSession();
  
  if (!ssoSession) {
    throw new Error('No SSO session available. Please log in with Workday SSO.');
  }
  
  const res = await instance.patch(
    endpoints.publishAssessment?.replace("{slug}", slug),
    {
      publish_status: "published",
    },
    {
      headers: getSsoHeaders(),
      responseType: 'blob', // Set response type to blob for zip file
    }
  );
  
  // Extract filename from response headers or use default
  const contentDisposition = res.headers['content-disposition'];
  let filename = `assessment-${slug}-published.zip`; // default filename
  
  if (contentDisposition) {
    const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    if (filenameMatch && filenameMatch[1]) {
      filename = filenameMatch[1].replace(/['"]/g, '');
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

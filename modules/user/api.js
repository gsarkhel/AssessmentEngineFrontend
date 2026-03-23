import { endpoints } from "@/app/utils/constants";
import instance from "@/lib/axios";

export const getAllAdminsApi = async (session, payload) => {
  const res = await instance.get(endpoints.admin, {
    // Don't manually set Authorization header - let axios interceptor handle it
    params: payload,
  });
  return res.data;
};
export const getAllUsersApi = async (session, payload) => {
  const res = await instance.get(endpoints.allUsers, {
    // Don't manually set Authorization header - let axios interceptor handle it
    params: payload,
  });
  return res.data;
};


export const updateUserApi = async (session, payload, userId) => {
  const res = await instance.put(`${endpoints.users}/${userId}`, payload, {
    // Don't manually set Authorization header - let axios interceptor handle it
  });
  return res.data;
};

export const getUserApi = async (session, userId) => {
  const res = await instance.get(`${endpoints.users}/${userId}`, {
    // Don't manually set Authorization header - let axios interceptor handle it
  });
  return res.data;
};

export const getMyProfileApi = async (session) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  // The interceptor will fetch the SSO token from Workday session if available
  // This ensures we always use the latest token (SSO token after SSO login)
  const res = await instance.get(endpoints.getProfile);
  return res.data;
};

export const createUserApi = async (session, payload) => {
  console.log('🔍 createUserApi called with:', { 
    session: !!session, 
    payload,
    sessionDetails: {
      hasAccessToken: !!session?.accessToken,
      tokenLength: session?.accessToken?.length || 0
    },
    payloadDetails: {
      hasName: !!payload?.name,
      hasEmail: !!payload?.email,
      hasPassword: !!payload?.password,
      hasRole: !!payload?.role,
      hasStatus: payload?.status !== undefined
    }
  });
  
  try {
    const res = await instance.post(endpoints.users, payload, {
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
      },
    });
    
    console.log('✅ createUserApi success:', { status: res.status, data: res.data });
    return res.data;
  } catch (error) {
    console.error('❌ createUserApi error details:', {
      // Basic error info
      message: error.message,
      name: error.name,
      stack: error.stack,
      
      // Response details (if available)
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      headers: error.response?.headers,
      
      // Request config
      config: {
        url: error.config?.url,
        method: error.config?.method,
        baseURL: error.config?.baseURL,
        data: error.config?.data
      },
      
      // Our payload and session
      payload: payload,
      session: {
        hasAccessToken: !!session?.accessToken,
        tokenLength: session?.accessToken?.length || 0
      },
      
      // Check if it's a network error
      isNetworkError: !error.response,
      isTimeout: error.code === 'ECONNABORTED',
      code: error.code
    });
    
    // Log the full error object for debugging
    console.error('❌ Full error object:', error);
    
    throw error; // Re-throw to let calling code handle it
  }
};

export const deleteAdminUserApi = async (session, userId="", payload={remove_role:false}) => {
  const res = await instance.delete(`${endpoints.users}${userId?"/"+userId:""}`, {
    data: payload,
    // Don't manually set Authorization header - let axios interceptor handle it
  });
  return res.data;
};

export const getAllRolesApi = async (session) => {
  const res = await instance.get(endpoints.roles, {
    // Don't manually set Authorization header - let axios interceptor handle it
  });
  return res.data;
};

export const assignRoleApi = async (session, payload) => {
  const res = await instance.post(endpoints.assignRole, payload, {
    // Don't manually set Authorization header - let axios interceptor handle it
  });
  return res.data;
};
export const removeManagerRoleApi = async (session, payload) => {
  const res = await instance.post(endpoints.removeRole, payload, {
    // Don't manually set Authorization header - let axios interceptor handle it
  });
  return res.data;
};
export const getWorkdayWorkersApi = async (session) => {
  const res = await instance.get(endpoints.workdayWorkers, {
    // Don't manually set Authorization header - let axios interceptor handle it
  });
  return res.data;
};

export const getWorkdaySyncStatusApi = async (session, id) => {
  const endpoint = id ? endpoints.workdaySyncStatus + "/" + id : endpoints.workdaySyncStatus;
  // Don't manually set Authorization header - let axios interceptor handle it
  const res = await instance.get(endpoint);
  return res.data;
};

export const getLocationsApi = async (session) => {
  const res = await instance.get(endpoints.locations, {
    // Don't manually set Authorization header - let axios interceptor handle it
  });
  return res.data;
};

export const getOJTTaskListsApi = async (session) => {
  const res = await instance.get(endpoints.OJTTask_List, {
    // Don't manually set Authorization header - let axios interceptor handle it
  });
  return res.data;
};

export const assignLocationsApi = async (session, payload) => {
  const res = await instance.post(endpoints.assignLocations, payload, {
    // Don't manually set Authorization header - let axios interceptor handle it
  });
  return res.data;
};

export const assignUsersApi = async (session, payload) => {
  const res = await instance.post(endpoints.assignUsers, payload, {
    // Don't manually set Authorization header - let axios interceptor handle it
  });
  return res.data;
};

export const assignOJTsApi = async (session, payload) => {
  const res = await instance.post(endpoints.assignOJTs, payload, {
    // Don't manually set Authorization header - let axios interceptor handle it
  });
  return res.data;
};
export const uploadProfilePictureApi = async (session, formData) => {
  console.log('🔄 uploadProfilePictureApi called with:', {
    hasSession: !!session,
    hasAccessToken: !!session?.accessToken,
    formDataEntries: Array.from(formData.entries()).map(([key, value]) => ({
      key,
      value: value instanceof File ? { name: value.name, size: value.size, type: value.type } : value
    }))
  });

  try {
    const response = await instance.post(endpoints.uploadGlobalMedia, formData, {
      // Don't manually set Authorization header - let axios interceptor handle it
      // Don't set Content-Type for FormData - browser will set it with boundary
    });

    console.log('✅ uploadProfilePictureApi success:', response.data);
    
    return {
      success: true,
      data: response.data,
      filename: response.data.filename,
      mediaType: response.data.media_type,
      url: response.data.url || null,
    };
  } catch (error) {
    console.error("❌ Profile Picture Upload Error:", error);
    console.error("Error response data:", error.response?.data);
    console.error("Error status:", error.response?.status);
    
    return {
      success: false,
      error: error.response?.data?.message || error.message || "Upload failed",
      details: error.response?.data,
    };
  }
};

export const deleteProfilePictureApi = async (session, filename) => {
  console.log('🗑️ deleteProfilePictureApi called with:', {
    hasSession: !!session,
    hasAccessToken: !!session?.accessToken,
    filename
  });

  try {
    const response = await instance.delete(endpoints.deleteGlobalMedia, {
      data: { filename },
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
      },
    });

    console.log('✅ deleteProfilePictureApi success:', response.data);
    
    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    console.error("❌ Profile Picture Delete Error:", error);
    console.error("Error response data:", error.response?.data);
    console.error("Error status:", error.response?.status);
    
    return {
      success: false,
      error: error.response?.data?.message || error.message || "Delete failed",
      details: error.response?.data,
    };
  }
};

export const getProfilePictureApi = async (session, filename) => {
  const res = await instance.get(`${endpoints.getMediaFileSteem}${filename}`, {
    // Don't manually set Authorization header - let axios interceptor handle it
  });
  return res.data;
};
export const deleteMediaFileSteemApi = async (session, userId) => {
  // Validate userId before proceeding
  if (!userId || userId === undefined || userId === null) {
    throw new Error('User ID is required for profile picture deletion');
  }

  // Validate session
  if (!session || !session.accessToken) {
    throw new Error('Valid session is required for profile picture deletion');
  }
  console.log('🔍 userId:', userId);

  // deleteMediaFileSteem: "/api/users/{id}/profile-image"
  const res = await instance.delete(`${endpoints.deleteMediaFileSteem.replace('{id}', userId)}`, {
    // Don't manually set Authorization header - let axios interceptor handle it
  });
  return res.data;
};

export const checkAndRestoreUserApi = async (session, payload) => {
  console.log('🔄 checkAndRestoreUserApi called with:', {
    hasSession: !!session,
    hasAccessToken: !!session?.accessToken,
    payload
  });

  try {
    const res = await instance.post(`${endpoints.users}/check-and-restore`, payload, {
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
      },
    });
    
    console.log('✅ checkAndRestoreUserApi success:', res.data);
    return res.data;
  } catch (error) {
    console.error('❌ checkAndRestoreUserApi error:', error);
    throw error;
  }
};
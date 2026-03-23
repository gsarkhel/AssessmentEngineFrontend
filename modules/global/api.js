import { setLanguages } from "@/store/slices/global";
import { store } from "@/store/store";
import sessionCache from "../../app/utils/sessionCache";

const { endpoints } = require("@/app/utils/constants");
const { default: instance } = require("@/lib/axios");

export const getLanguages = async (session) => {
  try {
    // Use a simple global cache key since languages are the same for all authenticated users
    // Don't rely on session.accessToken for cache key since it might be stale (Workday token vs SSO token)
    // Languages are global data, so use a simple global cache key
    const globalCacheKey = 'languages_global';
    const cacheTimeout = 5 * 60 * 1000; // 5 minutes
    
    // Check localStorage cache first (languages are global, don't depend on user session)
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const cached = window.localStorage.getItem(globalCacheKey);
        if (cached) {
          const cachedData = JSON.parse(cached);
          if (cachedData && cachedData.data && cachedData.timestamp && (Date.now() - cachedData.timestamp < cacheTimeout)) {
            console.log("Using cached languages from localStorage");
            store.dispatch(setLanguages(cachedData.data));
            return cachedData.data;
          } else {
            // Cache expired, remove it
            window.localStorage.removeItem(globalCacheKey);
          }
        }
      } catch (cacheError) {
        console.warn('⚠️ Failed to read languages cache:', cacheError);
        // Continue to fetch from API
      }
    }

    // Don't manually set Authorization header - let axios interceptor handle it
    // The interceptor will fetch the SSO token from Workday session if available
    // This ensures we always use the latest token (SSO token after SSO login)
    console.log('🔄 Fetching languages from API (Axios interceptor will add SSO token)...');
    const res = await instance.get(`${endpoints.languages}`);
    
    // Cache the languages data with timestamp in localStorage (global cache, not user-specific)
    if (typeof window !== 'undefined' && window.localStorage && res.data) {
      try {
        window.localStorage.setItem(globalCacheKey, JSON.stringify({
          data: res.data,
          timestamp: Date.now()
        }));
        console.log('✅ Languages cached in localStorage');
      } catch (cacheError) {
        console.warn('⚠️ Failed to cache languages:', cacheError);
      }
    }
    
    store.dispatch(setLanguages(res.data));
    console.log('✅ Languages fetched successfully:', Array.isArray(res.data) ? `${res.data.length} languages` : 'data received');
    return res.data;
  } catch (error) {
    console.error('❌ Error fetching languages:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      message: error.response?.data?.message || error.message,
      url: error.config?.url,
      hasAuthHeader: !!error.config?.headers?.Authorization,
      authHeaderPrefix: error.config?.headers?.Authorization ? error.config.headers.Authorization.substring(0, 30) + '...' : null
    });
    
    // Handle rate limiting with better backoff
    if (error.response?.status === 429) {
      console.warn('⚠️ Rate limited when fetching languages. Waiting before retry...');
      // Wait 5 seconds before retry
      await new Promise(resolve => setTimeout(resolve, 5000));
      try {
        // Don't manually set Authorization header - let axios interceptor handle it
        // The interceptor will fetch the SSO token from Workday session if available
        console.log('🔄 Retrying languages API call...');
        const retryRes = await instance.get(`${endpoints.languages}`);
        
        // Cache the retry result
        if (typeof window !== 'undefined' && window.localStorage && retryRes.data) {
          try {
            window.localStorage.setItem(globalCacheKey, JSON.stringify({
              data: retryRes.data,
              timestamp: Date.now()
            }));
          } catch (cacheError) {
            console.warn('⚠️ Failed to cache languages on retry:', cacheError);
          }
        }
        store.dispatch(setLanguages(retryRes.data));
        console.log('✅ Languages fetched successfully on retry');
        return retryRes.data;
      } catch (retryError) {
        console.error('❌ Retry failed for languages:', retryError);
        throw retryError;
      }
    }
    throw error;
  }
};

export const getMediaFileSteem = async (session, fileName) => {
  const res = await instance.get(`${endpoints.getMediaFileSteem}${fileName}`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  // console.log('res ', res.data)
  return res.data;
};

export const uploadGlobalMedia = async (session, payload) => {
  console.log('Payload being sent:', payload.get('media'));
  console.log('File size:', payload.get('media')?.size);
  console.log('File type:', payload.get('media')?.type);
  console.log('File name:', payload.get('media')?.name);

  try {
    // Don't manually set Authorization header - let axios interceptor handle it
    // Don't set Content-Type for FormData - browser will set it with boundary
    const response = await instance.post("/api/media/upload", payload);

    return {
      success: true,
      data: response.data,
      filename: response.data.filename,
      mediaType: response.data.media_type,
      url: response.data.url || null,
    };
  } catch (error) {
    console.error("S3 Upload Error:", error);
    console.error("Error response data:", error.response?.data);
    console.error("Error status:", error.response?.status);
    
    // Handle specific error status codes
    let errorMessage = "Upload failed. Please try again.";
    if (error.response?.status === 413) {
      errorMessage = "File is too large. Please choose a smaller file.";
    } else if (error.response?.status === 400) {
      errorMessage = error.response?.data?.message || "Invalid file format or corrupted file.";
    } else if (error.response?.status === 401) {
      errorMessage = "Authentication failed. Please refresh and try again.";
    } else if (error.response?.status === 500) {
      errorMessage = "Server error. Please try again later.";
    } else if (error.response?.data?.message) {
      errorMessage = error.response.data.message;
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    return {
      success: false,
      error: errorMessage,
      status: error.response?.status,
      details: error.response?.data,
    };
  }
};

export const deleteGlobalMedia = async (session, strName) => {
  // const res = await instance.delete(`/api/media/delete`, fileName, {
  //   headers: {
  //     Authorization: `Bearer ${session?.accessToken}`,
  //   },

  // });
  // return res.data;
  try {
    console.log(strName);

    const response = await instance.delete("/api/media/delete", {
      data: { filename: strName }, // ✅ payload
      // Don't manually set Authorization header - let axios interceptor handle it
    });

    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    console.error("S3 Upload Error:", error);
    return {
      success: false,
      error: error.response?.data?.message || "Upload failed",
      details: error.response?.data,
    };
  }
};

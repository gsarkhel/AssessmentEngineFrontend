"use client";
import { useAuth } from "@/modules/auth/hooks";
import { setBackNavigation, showLoader, hideLoader } from "@/store/slices/global";
import { useRouter, useSearchParams } from "next/navigation";
import React, { useContext, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getUserApi, getMyProfileApi, updateUserApi, uploadProfilePictureApi, deleteMediaFileSteemApi } from "@/modules/user/api";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";
import NotificationBar from "@/components/NotificationBar";

import { 
  getProfilePictureUrl, 
  validateImageFile, 
  generateInitials 
} from "@/utils/profilePictureUtils";

export default function page({ params }) {
  const { user } = useAuth();
  const { slug: slugs } = React.use(params);
  const fileInputRef = useRef(null);
  const [profileImage, setProfileImage] = useState(null);
  const [profileImageUrl, setProfileImageUrl] = useState(null);
  const [profileFilename, setProfileFilename] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState("");
  const [notificationShow, setNotificationShow] = useState(false);
  const searchParams = useSearchParams(); 
  // Use unified authentication method to support both NextAuth and Workday SSO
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

  const users = useSelector((state) => state.global.users);
  const dispatch = useDispatch();
  const router = useRouter();

  // Function to remove msg parameter from URL
  const removeMsgFromUrl = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.delete('msg');
    router.replace(url.pathname + url.search, { scroll: false });
  };

  // Update apiSession whenever authentication data changes
  useEffect(() => {
    const session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo]);
  useEffect(() => {
    console.log("--------", searchParams.has("msg"));
    if (searchParams.has("msg")) {
      try {
        console.log(searchParams.get("msg"));
        setNotificationMsg(searchParams.get("msg"));
        setNotificationShow(true);
      } catch (e) {
        console.info(e);
      }
    }
  }, [searchParams]);
  useEffect(() => {
    console.log("notificationShow useEffect triggered:", notificationShow)
    if (notificationShow) {
      console.log("Setting up timer for notification")
      const timer = setTimeout(() => {
        console.log("Timer expired, hiding notification")
        setNotificationShow(false);
      }, 5000);
    }
  }, [notificationShow]);
  useEffect(() => {
    dispatch(setBackNavigation({ isBackEnable: true, label: "User Management" ,

      navigationPath: "/dashboard/user-management",

    }));

  }, []);

  // Fetch user data when component mounts or when apiSession changes
  useEffect(() => {
    const fetchUserData = async () => {
      if (!apiSession) {
        console.log("❌ No API session available, skipping user data fetch");
        return;
      }

      setLoading(true);
      setError(null);

      try {
        let userDataResult;
        
        // If viewing a specific user profile (slug provided), fetch that user's data
        if (slugs && slugs[0] && !isNaN(slugs[0])) {
          console.log("✅ Fetching specific user data for ID:", slugs[0]);
          userDataResult = await getUserApi(apiSession, slugs[0]);
          setUserData(userDataResult.user);
        } else {
          // If no specific user ID, fetch current user's profile
          console.log("✅ Fetching current user profile");
          userDataResult = await getMyProfileApi(apiSession);
          setUserData(userDataResult.user || userDataResult);
        }

        // Initialize profile image from user data if available
        const userData = userDataResult.user || userDataResult;
        if (userData?.media_url) {
          // Use backend API to get the profile picture URL
          const filename = userData.media_url;
          console.log('📸 Loading profile picture from media_url:', filename);
          
          // Use the full backend URL like QuestionPreviewRenderer
          const fileStreamUrl = `${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${filename}`;
          console.log('📸 Profile picture URL:', fileStreamUrl);
          setProfileImageUrl(fileStreamUrl);
          setProfileFilename(filename);
        } else {
          console.log('ℹ️ No media_url found in user data');
        }
      } catch (err) {
        console.error("❌ Failed to fetch user data:", err);
        setError(err.message || "Failed to fetch user data");
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [apiSession, slugs]);

  // Determine which user data to display
  const getDisplayUser = () => {
    // Priority: API fetched data > Redux store data > Auth user data
    if (userData) {
      return userData;
    }
    
    // Fallback to Redux store if available
    if (slugs && slugs[0] && users) {
      const storeUser = users.filter((user) => user.id == slugs[0]);
      if (storeUser.length > 0) {
        return storeUser[0];
      }
    }
    
    // Final fallback to auth user
    return user || userInfo;
  };

  const Selecteduser = getDisplayUser();
  
  // Debug: Log user data to see the structure
  console.log("🔍 Selecteduser data:", Selecteduser);
  console.log("🔍 Selecteduser roles:", Selecteduser?.roles);
  console.log("🔍 Selecteduser role:", Selecteduser?.role);

  // Handle file upload
  const handleFileUpload = async (file) => {
    const validation = validateImageFile(file);
    if (!validation.valid) {
      setUploadError(validation.error);
      return;
    }

    setUploadError(null);
    setUploading(true);

    try {
      const userId = Selecteduser?.id || userInfo?.id;
      if (!userId) {
        throw new Error('User ID not found');
      }

      if (!apiSession) {
        throw new Error('No API session available');
      }

      // Create FormData for the upload
      const formData = new FormData();
      formData.append('media', file);

      // Upload the file using the user API
      const uploadResult = await uploadProfilePictureApi(apiSession, formData);
      
      if (uploadResult.success) {
        // Store the filename
        const filename = uploadResult.filename;
        setProfileFilename(filename);
        
        // Set the uploaded image URL using backend API (like QuestionPreviewRenderer)
        const fileStreamUrl = `${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${filename}`;
        setProfileImageUrl(fileStreamUrl);
        
        // Also set the preview image
        const reader = new FileReader();
        reader.onload = (e) => {
          setProfileImage(e.target.result);
        };
        reader.readAsDataURL(file);

        // Update user data with media_url (store only filename)
        try {
          console.log('🔄 Updating user data with media_url (filename):', filename);
          const updatePayload = {
            media_url: filename // Store only the filename
          };
          
          await updateUserApi(apiSession, updatePayload, userId);
          console.log('✅ User data updated successfully with media_url');
          
          // Update local userData state
          setUserData(prevUserData => ({
            ...prevUserData,
            media_url: filename
          }));
          
        } catch (updateError) {
          console.error('❌ Failed to update user data with media_url:', updateError);
          // Don't show error to user as the image was uploaded successfully
          // The media_url will be updated on next page refresh
        }
      } else {
        throw new Error(uploadResult.error || 'Upload failed');
      }
    } catch (error) {
      console.error('Upload failed:', error);
      setUploadError(error.message || 'Failed to upload profile picture');
    } finally {
      setUploading(false);
    }
  };

  // Handle file input change
  const handleFileInputChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  // Handle dropzone click
  const handleDropzoneClick = () => {
    fileInputRef.current?.click();
  };

  // Handle drag events
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  // Handle delete profile picture
  const handleDeleteProfilePicture = async () => {
    if (!profileFilename) return;

    try {
      const userId = Selecteduser?.id || userInfo?.id;
      console.log('🔍 Selecteduser data:', Selecteduser);
      console.log('🔍 userInfo data:', userInfo);
      console.log('🔍 Extracted userId:', userId);
      
      if (!userId || userId === undefined || userId === null) {
        console.error('❌ User ID not found or invalid:', userId);
        setUploadError('Unable to identify user. Please refresh the page and try again.');
        return;
      }

      if (!apiSession) {
        console.error('❌ No API session available');
        setUploadError('Authentication required. Please log in again.');
        return;
      }

      console.log('🗑️ Deleting profile picture for user ID:', userId);
      
      // Delete the profile picture using deleteMediaFileSteemApi
      const deleteResult = await deleteMediaFileSteemApi(apiSession, userId);
      
      console.log('✅ Profile picture deleted successfully:', deleteResult);
      
      // Clear local state
      setProfileImage(null);
      setProfileImageUrl(null);
      setProfileFilename(null);
      setUploadError(null);

      // Update user data to remove media_url
      try {
        console.log('🔄 Removing media_url from user data');
        const updatePayload = {
          media_url: null
        };
        
        await updateUserApi(apiSession, updatePayload, userId);
        console.log('✅ User data updated successfully - media_url removed');
        
        // Update local userData state
        setUserData(prevUserData => ({
          ...prevUserData,
          media_url: null
        }));
        
      } catch (updateError) {
        console.error('❌ Failed to update user data to remove media_url:', updateError);
        // Don't show error to user as the image was deleted successfully
        // The media_url will be updated on next page refresh
      }
    } catch (error) {
      console.error('Delete failed:', error);
      setUploadError(error.message || 'Failed to delete profile picture');
    }
  };

  // Format role name for display
  const formatRoleName = (user) => {
    if (!user) return "No Role";
    
    // Handle nested role structure from API response
    const role = user.roles || user.role;
    if (!role) return "No Role";
    
    const roleName = role.name || role;
    return roleName === "super_admin" ? "Super Admin" : 
           roleName === "content_author" ? "Content Author" :
           roleName === "instructor" ? "Instructor" :
           roleName === "learner" ? "Learner" : roleName;
  };

  // Show loading while checking authentication
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading authentication...</p>
        </div>
      </div>
    );
  }

  // Show loading while fetching user data
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading user profile...</p>
        </div>
      </div>
    );
  }

  // Show error if authentication failed
  if (!isAuthenticated || (!apiSession && !userInfo)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Authentication Required</h1>
          <p className="text-gray-600 mb-4">Please log in to access the user profile.</p>
          <button 
            onClick={() => router.push('/login')}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  // Show error if API call failed
  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Error Loading Profile</h1>
          <p className="text-gray-600 mb-4">{error}</p>
          <button 
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.location.reload();
              }
            }}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 mr-2"
          >
            Retry
          </button>
          <button 
            onClick={() => router.back()}
            className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header with ID tag */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center">
          <span className="bg-blue-100 text-blue-600 px-3 py-1 rounded-full text-sm font-medium mr-3">
            SA{String(Selecteduser?.id || 1).padStart(5, '0')}
          </span>
          <h1 className="text-xl font-bold text-gray-800">User Profile</h1>
        </div>
      </div>
      {notificationShow && (
        <NotificationBar
          text={notificationMsg}
          onclicked={() => {
            console.log("add - close clicked");
            setNotificationShow(false);
            removeMsgFromUrl();
          }}
        ></NotificationBar>
      )}
      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-6 py-8" style={{ overflowY: "auto" , height: "calc(100vh - 150px)", paddingRight: "10px"}}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
          
          {/* Personal Information Section */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-6">Personal Information</h2>
              
              <div className="space-y-2">
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-2">Name</label>
                  <p className="text-lg text-gray-800 font-medium">{Selecteduser?.name || "N/A"}</p>
                </div>
                
                <hr className="border-gray-200" />
                
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-2">Email</label>
                  <p className="text-lg text-gray-800 font-medium">{Selecteduser?.email || "N/A"}</p>
                </div>
                
                <hr className="border-gray-200" />
                
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-2">Role</label>
                  <p className="text-lg text-gray-800 font-medium">{formatRoleName(Selecteduser)}</p>
                </div>

                {/* Additional user information from API */}
                {Selecteduser?.created_at && (
                  <>
                    <hr className="border-gray-200" />
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-2">Member Since</label>
                      <p className="text-lg text-gray-800 font-medium">
                        {new Date(Selecteduser.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </>
                )}

                {Selecteduser?.is_active !== undefined && (
                  <>
                    <hr className="border-gray-200" />
                    <div>
                      <label className="block text-sm font-medium text-gray-600 mb-2">Status</label>
                      <p className="text-lg text-gray-800 font-medium">
                        <span className={`px-2 py-1 rounded-full text-sm ${
                          Selecteduser.is_active === 1 || Selecteduser.is_active === true
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {Selecteduser.is_active === 1 || Selecteduser.is_active === true ? 'Active' : 'Inactive'}
                        </span>
                      </p>
                    </div>
                  </>
                )}
                
                <hr className="border-gray-200" />
                
                <div className="pt-4">
                  <button className="button_gen"
                    onClick={() => router.push(`/dashboard/user-management/change-password?id=${Selecteduser?.id}`)}
                    >
                  
                    <i className="fas fa-lock mr-2"></i>
                    Change Password
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Edit Your Photo Section */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-6">Edit Your Photo</h2>
              
              <div className="flex flex-col items-center space-y-4 w-full">
                {/* Profile Avatar with Action Links */}
                <div className="flex items-center space-x-4">
                  <div className="relative">
                    {profileImage || profileImageUrl ? (
                      <img 
                        src={profileImage || profileImageUrl} 
                        alt="Profile" 
                        className="w-24 h-24 rounded-full object-cover border-2 border-gray-200"
                      />
                    ) : (
                      <div className="w-24 h-24 bg-[#29537C] rounded-full flex items-center justify-center text-white text-2xl font-bold">
                        {generateInitials(Selecteduser?.name)}
                      </div>
                    )}
                  </div>
                  
                  {/* Action Links */}
                  <div className="flex flex-row space-x-4">
                    <button 
                      onClick={handleDropzoneClick}
                      disabled={uploading}
                      className="cursor-pointer text-blue-600 hover:text-blue-800 text-sm font-medium transition-colors disabled:opacity-50"
                    >
                      {uploading ? 'Uploading...' : 'Update'}
                    </button>
                    <button 
                      onClick={handleDeleteProfilePicture}
                      disabled={!profileImageUrl && !profileFilename}
                      className="cursor-pointer text-red-600 hover:text-red-800 text-sm font-medium transition-colors disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {/* Upload Error Display */}
                {uploadError && (
                  <div className="w-full p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-sm text-red-600">{uploadError}</p>
                  </div>
                )}
                
                {/* Upload Area */}
                <div className="w-full">
                  <div 
                    onClick={handleDropzoneClick}
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer ${
                      dragActive 
                        ? 'border-blue-400 bg-blue-50' 
                        : 'border-gray-300 bg-gray-50 hover:border-blue-400 hover:bg-blue-50'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="text-blue-500">
                        <i className="fas fa-cloud-upload-alt text-2xl"></i>
                      </div>
                      <p className="text-sm text-[#29537C] font-medium">Click to Upload or Drag and Drop</p>
                      <p className="text-xs text-gray-500">SVG, PNG, JPG</p>
                      <p className="text-xs text-gray-400">(500 x 500)</p>
                    </div>
                  </div>
                  
                  <input 
                    ref={fileInputRef}
                    type="file" 
                    className="hidden" 
                    accept="image/svg+xml,image/png,image/jpeg" 
                    onChange={handleFileInputChange}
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

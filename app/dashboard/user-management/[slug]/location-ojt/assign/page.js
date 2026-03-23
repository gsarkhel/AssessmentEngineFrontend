"use client";
import React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import Button from "@/components/Button";
import MultiSelectDropdown from "@/components/MultiSelectDropdown";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";
import { useDispatch, useSelector } from "react-redux";
import { hideLoader, setBackNavigation, showLoader, setUsers } from "@/store/slices/global";
import { getLocationsApi, getAllUsersApi, getOJTTaskListsApi, assignLocationsApi, assignUsersApi, assignOJTsApi, getUserApi } from "@/modules/user/api";
import { useModal } from "@/lib/ModalProvider";

export default function AssignPage({ params }) {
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
  
  // Update apiSession whenever authentication data changes
  useEffect(() => {
    const session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo]);
  
  const { slug } = React.use(params);
  const router = useRouter();
  const dispatch = useDispatch();
  const searchParams = useSearchParams();
  const users = useSelector((state) => state.global.users);
  const { openModal, closeModal } = useModal();
  
  // Get the type from URL parameters
  const type = searchParams.get('type'); // 'location', 'ojt', or 'user'
  
  // State for multiselect data
  const [selectedData, setSelectedData] = useState([]);
  const [availableOptions, setAvailableOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetchedUsers, setFetchedUsers] = useState([]); // Store fetched users for API calls
  
  // State for user's current assignments
  const [userCurrentAssignments, setUserCurrentAssignments] = useState({
    locations: [],
    ojts: [],
    users: []
  });
  const [isLoadingUserData, setIsLoadingUserData] = useState(false);

  // Helper function to generate temporary IDs for users with null IDs
  const generateTempId = (user, index) => {
    if (user.id !== null && user.id !== undefined) {
      return user.id;
    }
    // Generate a temporary ID using email and index for uniqueness
    return `temp_${user.email}_${index}`;
  };
  
  // Helper function to add temporary IDs to user data
  const addTempIdsToUsers = (userList) => {
    return userList.map((user, index) => ({
      ...user,
      tempId: generateTempId(user, index),
      displayId: user.id || "-" // For display purposes
    }));
  };
  
  useEffect(() => {
    dispatch(setBackNavigation({ isBackEnable: true, label: "Back" }));
  }, [dispatch]);

  // Function to fetch user's current assignments
  const fetchUserCurrentAssignments = async () => {
    if (!apiSession || !slug) {
      console.log('No API session or slug available for fetching user assignments');
      return;
    }

    setIsLoadingUserData(true);
    try {
      console.log(`🔄 Fetching current assignments for user ID: ${slug}`);
      const userData = await getUserApi(apiSession, slug);
      console.log('✅ User assignments fetched successfully:', userData);
      
      if (userData && userData.user) {
        const assignments = {
          locations: userData.user.locations || [],
          ojts: userData.user.ojts || [],
          users: userData.user.users || []
        };
        setUserCurrentAssignments(assignments);
        console.log('📋 Current assignments set:', assignments);
      }
    } catch (error) {
      console.error('❌ Failed to fetch user assignments:', error);
    } finally {
      setIsLoadingUserData(false);
    }
  };

  // Fetch user's current assignments when component mounts
  useEffect(() => {
    if (apiSession && slug) {
      fetchUserCurrentAssignments();
    }
  }, [apiSession, slug]);

  // Load available options based on type
  useEffect(() => {
    console.log('🔄 loadOptions useEffect triggered:', { type, users: users?.length, apiSession: !!apiSession });
    const loadOptions = async () => {
      // Allow API calls for all types, but for 'user' type, we need users to be available
      if (type === 'user' ? (users && users.length > 0) : true) {
        console.log(`🔄 Loading options for type: ${type}`);
        setLoading(true);
        let options = [];
        
        if (type === 'location') {
          // Fetch locations from API
          try {
            if (apiSession) {
              console.log('🔄 Fetching locations with API session:', !!apiSession);
              const response = await getLocationsApi(apiSession);
              console.log('✅ Locations API response:', response);
              // Extract locations array from response and map to options
              const locationsData = response.locations || response;
              console.log('📋 Locations data:', locationsData);
              options = locationsData.map(location => ({
                value: location.id,
                label: location.location
              }));
              console.log('📋 Mapped location options:', options);
            } else {
              console.log('❌ No API session available for locations');
            }
          } catch (error) {
            console.error('❌ Error fetching locations:', error);
            // Fallback to empty array or show error message
            options = [];
          }
        } else if (type === 'ojt') {
        // Fetch OJT task lists from API
        try {
          if (apiSession) {
            console.log('🔄 Fetching OJT task lists with API session:', !!apiSession);
            const response = await getOJTTaskListsApi(apiSession);
            console.log('✅ OJT API response:', response);
            // Extract data array from response and map to options
            const ojtData = response.data || response;
            console.log('📋 OJT data:', ojtData);
            options = ojtData.map(ojt => ({
              value: ojt.id,
              label: `${ojt.custom_id} - ${ojt.title}`
            }));
            console.log('📋 Mapped OJT options:', options);
          } else {
            console.log('❌ No API session available for OJT task lists');
          }
        } catch (error) {
          console.error('❌ Error fetching OJT task lists:', error);
          // Fallback to empty array or show error message
          options = [];
        }
        } else if (type === 'user') {
        // Fetch users from API
        try {
          if (apiSession) {
            const payload = {
              per_page: 1000
            };
            const response = await getAllUsersApi(apiSession , payload);
            // Extract users array from response and map to options
            const usersData = response.users || response;
            const currentUserId = slug;
            
            // Add temporary IDs to users to handle null IDs
            const usersWithTempIds = addTempIdsToUsers(usersData);
            
            // Store fetched users for later use in API calls
            setFetchedUsers(usersWithTempIds);
            
            // Filter out the current user being edited and only include users where isManager is false
            const filteredUsers = usersWithTempIds.filter(user => {
              // Use tempId for comparison since it handles null IDs
              return user.tempId != currentUserId && !user.isManager;
            });
            
            options = filteredUsers.map(user => ({
              value: user.tempId.toString(), // Use tempId instead of user.id
              label: `${user.displayId} - ${user.name}` // Use displayId for label
            }));
          }
        } catch (error) {
          console.error('Error fetching users:', error);
          // Fallback to empty array or show error message
          options = [];
        }
      }
      
        setAvailableOptions(options);
        
        // Set default selected values based on current assignments
        let defaultSelected = [];
        if (type === 'location' && userCurrentAssignments.locations.length > 0) {
          defaultSelected = userCurrentAssignments.locations.map(location => location.id.toString());
        } else if (type === 'ojt' && userCurrentAssignments.ojts.length > 0) {
          defaultSelected = userCurrentAssignments.ojts.map(ojt => ojt.id.toString());
        } else if (type === 'user' && userCurrentAssignments.users.length > 0) {
          // For users, we need to map the user IDs to tempIds
          defaultSelected = userCurrentAssignments.users.map(user => {
            // Find the corresponding user in fetchedUsers to get the tempId
            const fetchedUser = fetchedUsers.find(fu => fu.id === user.id || fu.email === user.email);
            return fetchedUser ? fetchedUser.tempId.toString() : (user.id ? user.id.toString() : null);
          }).filter(Boolean); // Remove any null/undefined values
        }
        
        if (defaultSelected.length > 0) {
          setSelectedData(defaultSelected);
          console.log(`📋 Set default selected ${type}s:`, defaultSelected);
        }
        
        setLoading(false);
        console.log(`✅ Options loaded for ${type}:`, options.length, 'items');
      } else {
        console.log(`❌ Skipping loadOptions for ${type} - condition not met`);
      }
    };

    loadOptions();
  }, [users, type, slug, apiSession, userCurrentAssignments]);

  const handleSelectionChange = (selectedValues) => {
    setSelectedData(selectedValues);
  };

  // Function to show submit confirmation modal
  const showSubmitConfirmation = () => {
    if (selectedData.length === 0) {
      console.log('No items to assign');
      console.error('Please select at least one item to assign.');
      return;
    }

    const typeLabels = {
      'location': 'location(s)',
      'ojt': 'OJT(s)',
      'user': 'user(s)'
    };

    const typeLabel = typeLabels[type] || 'item(s)';

    openModal(
      <div className="p-6 max-w-md mx-auto">
        {/* Icon */}
        <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-blue-100">
          <i className="fas fa-check-circle text-2xl text-blue-600"></i>
        </div>

        {/* Title */}
        <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
          Confirm Assignment
        </h3>

        {/* Message */}
        <p className="text-sm text-gray-600 text-center mb-4">
        Are you sure you want to assign the selected {typeLabel} under this {typeLabel === 'user(s)' ? 'Manager' : 'Instructor'}?
        </p>

        {/* Selected Items Preview */}
        {/* <div className="bg-gray-50 p-3 rounded-md mb-4 max-h-32 overflow-y-auto">
          <p className="text-xs font-medium text-gray-700 mb-2">Selected Items:</p>
          <ul className="text-xs text-gray-600 space-y-1">
            {selectedData.slice(0, 5).map((id, index) => {
              const option = availableOptions.find(opt => opt.value === id);
              return (
                <li key={index} className="truncate">
                  • {option ? option.label : `ID: ${id}`}
                </li>
              );
            })}
            {selectedData.length > 5 && (
              <li className="text-gray-500">... and {selectedData.length - 5} more</li>
            )}
          </ul>
        </div> */}

        {/* Buttons */}
        <div className="flex space-x-3">
          <button
            onClick={closeModal}
            className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={async () => {
              closeModal();
              await handleSubmit();
            }}
            className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
          >
            Assign
          </button>
        </div>
      </div>
    );
  };

  const handleSubmit = async () => {
    if (selectedData.length === 0) {
      console.log('No items to assign');
      return;
    }

    if (!apiSession) {
      console.error('No API session available');
      return;
    }

    dispatch(showLoader());
    
    try {
      let payload;
      let apiFunction;
      let successMessage;

      // Prepare payload based on assignment type
      if (type === 'location') {
        payload = {
          user_id: parseInt(slug),
          location_ids: selectedData.map(id => parseInt(id))
        };
        apiFunction = assignLocationsApi;
        successMessage = `Successfully assigned ${selectedData.length} location(s) to user`;
      } else if (type === 'ojt') {
        payload = {
          user_id: parseInt(slug),
          ojts: selectedData.map(id => parseInt(id))
        };
        apiFunction = assignOJTsApi;
        successMessage = `Successfully assigned ${selectedData.length} OJT(s) to user`;
      } else if (type === 'user') {
        // For user assignments, we need to map tempIds back to actual user data
        const userAssignments = selectedData.map(tempId => {
          // Find the user data from fetched users
          const userData = fetchedUsers.find(user => user.tempId.toString() === tempId);
          if (userData) {
            // Check if user has a real ID or needs email-based assignment
            if (userData.id !== null && userData.id !== undefined) {
              // User has a real ID
              return { user_id: parseInt(userData.id) };
            } else {
              // User has null ID, use email
              return { email: userData.email };
            }
          }
          return null;
        }).filter(Boolean); // Remove null entries
        
        payload = {
          user_id: parseInt(slug),
          users: userAssignments
        };
        apiFunction = assignUsersApi;
        successMessage = `Successfully assigned ${selectedData.length} user(s) to manager`;
      }

      // Make API call
      const response = await apiFunction(apiSession, payload);
      console.log('✅ Assignment API response:', response);
      console.log('✅', successMessage);
      
      // Navigate back
      router.back();
      
    } catch (error) {
      console.error('❌ Error assigning items:', error);
      console.error('Failed to assign items. Please try again.');
    } finally {
      dispatch(hideLoader());
    }
  };

  // Show loading while checking authentication or loading user data
  if (authLoading || isLoadingUserData) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">
            {authLoading ? 'Loading assignment page...' : 'Loading user assignments...'}
          </p>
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
          <p className="text-gray-600 mb-4">Please log in to access the assignment page.</p>
          <button 
            onClick={() => router.push('/login')}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            title="Navigate to login page"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  const getTitle = () => {
    switch (type) {
      case 'location': return 'Add Location';
      case 'ojt': return 'Add OJT';
      case 'user': return 'Add User';
      default: return 'Add Items';
    }
  };

  const getLabel = () => {
    switch (type) {
      case 'location': return 'Select Location';
      case 'ojt': return 'Select OJT';
      case 'user': return 'Select User';
      default: return 'Select Items';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6 overflow-y-auto">
      <div className="">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 w-full">
          <h3 className="text-lg font-bold text-gray-800 mb-4">
            {getTitle()}
          </h3>
          
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {getLabel()}
            </label>
            <MultiSelectDropdown
            maxHeight="350px"
              options={availableOptions}
              selectedValues={selectedData}
              onChange={handleSelectionChange}
              placeholder={
                loading 
                  ? "Loading options..." 
                  : selectedData.length > 0 
                    ? `${selectedData.length} ${getLabel()} selected (including current assignments)`
                    : `${getLabel()}`
              }
              disabled={loading}
              loading={loading}
              className="w-full"
            />
            {/* {selectedData.length > 0 && (
              <p className="mt-2 text-sm text-gray-600">
                <i className="fas fa-info-circle mr-1"></i>
                {selectedData.length} {getLabel().toLowerCase()} currently selected. 
                You can add more or remove existing assignments.
              </p>
            )} */}
          </div>
          
          <div className="flex justify-end space-x-2">
            <button
              onClick={() => router.back()}
              className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 text-sm cursor-pointer"
              title="Cancel and go back"
            >
              Cancel
            </button>
            <button
              onClick={showSubmitConfirmation}
              disabled={selectedData.length === 0}
              className="px-4 py-2 button_gen cursor-pointer"
              title="Submit assignment"
            >
              Submit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

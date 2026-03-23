"use client";
import React from "react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useMemo } from "react";
import Button from "@/components/Button";
import SearchBar from "@/components/SearchBar";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";
import { useDispatch, useSelector } from "react-redux";
import { hideLoader, setBackNavigation, showLoader, setUsers } from "@/store/slices/global";
import TableWithFilters from "../../../components/TableWithFilters";
import { getUserApi, assignLocationsApi, assignOJTsApi, assignUsersApi } from "@/modules/user/api";
import { useModal } from "@/lib/ModalProvider";

export default function LocationOJTManagement({ params }) {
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
  const users = useSelector((state) => state.global.users);
  const { openModal, closeModal } = useModal();
  
  // State for fetched user data
  const [fetchedUser, setFetchedUser] = useState(null);
  const [isLoadingUser, setIsLoadingUser] = useState(false);
  const [userError, setUserError] = useState(null);
  
  // Get the selected user - prioritize fetched user data over global state
  const selectedUser = fetchedUser?.user || users?.find(user => user.id == slug);
  
  // Get assigned data for the selected user based on API response structure
  const userAssignedLocations = selectedUser?.locations || [];
  const userAssignedOJTs = selectedUser?.ojts || [];
  const userAssignedUsers = selectedUser?.users || [];

  // Filter users from global state to show only managers (isManager = true)
  // Use useMemo to prevent infinite re-renders
  const managerUsers = useMemo(() => {
    return users?.filter(user => 
      user.isManager === true && (!user.roles || user.roles.name !== "super_admin")
    ) || [];
  }, [users]);
  
  // Format manager users into the expected format
  const userList = useMemo(() => {
    return managerUsers.map(user => ({
      id: `USR${String(user.id).padStart(4, '0')}`,
      name: user.name,
      originalId: user.id
    }));
  }, [managerUsers]);
  
  const [selectedLocations, setSelectedLocations] = useState([]);
  const [selectedOJTs, setSelectedOJTs] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [locationSearch, setLocationSearch] = useState("");
  const [ojtSearch, setOjtSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");

  useEffect(() => {
    dispatch(setBackNavigation({ isBackEnable: true, label: "Back" }));
  }, []);

  // Fetch user details from API when component mounts or slug changes
  useEffect(() => {
    if (apiSession && slug && !isNaN(slug)) {
      fetchUserDetails();
    }
  }, [apiSession, slug]);

  const fetchUserDetails = async () => {
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      return;
    }

    setIsLoadingUser(true);
    setUserError(null);

    try {
      console.log(`🔄 Fetching user details for ID: ${slug}`);
      const userData = await getUserApi(apiSession, slug);
      console.log('✅ User details fetched successfully:', userData);
      
      setFetchedUser(userData);
      
      // Update the global users state with the fetched user data
      if (userData && userData.user) {
        const updatedUsers = users.map(user => {
          if (user.id == slug) {
            return { ...user, ...userData.user };
          }
          return user;
        });
        dispatch(setUsers(updatedUsers));
      }
      
    } catch (error) {
      console.error('❌ Failed to fetch user details:', error);
      setUserError(error?.response?.data?.message || error?.message || 'Failed to fetch user details');
    } finally {
      setIsLoadingUser(false);
    }
  };

  // Show loading while checking authentication
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading user management...</p>
        </div>
      </div>
    );
  }

  // Show loading while fetching user details
  if (isLoadingUser) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading user details...</p>
        </div>
      </div>
    );
  }

  // Show error if user fetch failed
  if (userError) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="text-red-500 text-5xl mb-4">
            <i className="fas fa-exclamation-triangle"></i>
          </div>
          <h1 className="text-2xl font-bold text-red-600 mb-4">Error Loading User</h1>
          <p className="text-gray-600 mb-4">{userError}</p>
          <button 
            onClick={() => fetchUserDetails()}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 mr-2"
            title="Retry loading user details"
          >
            Retry
          </button>
          <button 
            onClick={() => router.back()}
            className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
            title="Go back to previous page"
          >
            Go Back
          </button>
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
          <p className="text-gray-600 mb-4">Please log in to access the user management page.</p>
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

  // Filter assigned locations based on search
  const filteredLocations = userAssignedLocations.filter(location => 
    location.location.toLowerCase().includes(locationSearch.toLowerCase())
  );

  // Filter assigned OJTs based on search
  const filteredOJTs = userAssignedOJTs.filter(ojt => {
    const ojtName = ojt.name || ojt.title || ojt.custom_id || '';
    return ojtName.toLowerCase().includes(ojtSearch.toLowerCase());
  });

  // Filter assigned users based on search
  const filteredUsers = userAssignedUsers.filter(user => {
    const userName = user.name || '';
    const userId = user.id || '';
    return userName.toLowerCase().includes(userSearch.toLowerCase()) ||
           userId.toString().toLowerCase().includes(userSearch.toLowerCase());
  });


  const handleAddLocation = () => {
    // Navigate to assign page for locations
    router.push(`/dashboard/user-management/${slug}/location-ojt/assign?type=location`);
  };

  const handleAddOJT = () => {
    // Navigate to assign page for OJTs
    router.push(`/dashboard/user-management/${slug}/location-ojt/assign?type=ojt`);
  };

  // Function to show location deletion confirmation modal
  const showDeleteLocationsConfirmation = () => {
    if (selectedLocations.length === 0) {
      console.log('Please select locations to delete');
      return;
    }

    openModal(
      <div className="p-6 max-w-md mx-auto">
        {/* Icon */}
        <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-red-100">
          <i className="fas fa-exclamation-triangle text-2xl text-red-600"></i>
        </div>

        {/* Title */}
        <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
          Remove Location(s)
        </h3>

        {/* Message */}
        <p className="text-sm text-gray-600 text-center mb-4">
          Are you sure you want to remove selected location(s) from this instructor?
        </p>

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
              await handleDeleteLocations();
            }}
            className="flex-1 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-colors"
          >
            Remove
          </button>
        </div>
      </div>
    );
  };

  const handleDeleteLocations = async () => {
    if (selectedLocations.length === 0) {
      console.log('Please select locations to delete');
      return;
    }

    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      return;
    }

    dispatch(showLoader());
    
    try {
      // Get current location IDs and remove selected ones
      const currentLocationIds = userAssignedLocations.map(location => location.id);
      const updatedLocationIds = currentLocationIds.filter(id => !selectedLocations.includes(id));
      
      console.log(`🔄 Removing ${selectedLocations.length} location(s) from user ${slug}`);
      console.log('📤 Updated location IDs:', updatedLocationIds);
      
      // Call assignment API with updated IDs
      const payload = {
        user_id: parseInt(slug),
        location_ids: updatedLocationIds
      };
      
      const response = await assignLocationsApi(apiSession, payload);
      console.log('✅ Location assignment API response:', response);
      console.log(`✅ Successfully removed ${selectedLocations.length} location(s)`);
      
      // Refresh user data to get updated assignments
      await fetchUserDetails();
      setSelectedLocations([]);
      
    } catch (error) {
      console.error('❌ Error removing locations:', error);
      console.error('Failed to remove locations. Please try again.');
    } finally {
      dispatch(hideLoader());
    }
  };

  // Function to show OJT deletion confirmation modal
  const showDeleteOJTsConfirmation = () => {
    if (selectedOJTs.length === 0) {
      console.log('Please select OJTs to delete');
      return;
    }

    openModal(
      <div className="p-6 max-w-md mx-auto">
        {/* Icon */}
        <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-red-100">
          <i className="fas fa-exclamation-triangle text-2xl text-red-600"></i>
        </div>

        {/* Title */}
        <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
          Remove OJT(s)
        </h3>

        {/* Message */}
        <p className="text-sm text-gray-600 text-center mb-4">
          Are you sure you want to remove selected OJT(s) from this instructor?
        </p>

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
              await handleDeleteOJTs();
            }}
            className="flex-1 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-colors"
          >
            Remove
          </button>
        </div>
      </div>
    );
  };

  const handleDeleteOJTs = async () => {
    if (selectedOJTs.length === 0) {
      console.log('Please select OJTs to delete');
      return;
    }

    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      return;
    }

    dispatch(showLoader());
    
    try {
      // Get current OJT IDs and remove selected ones
      const currentOjtIds = userAssignedOJTs.map(ojt => ojt.id);
      const updatedOjtIds = currentOjtIds.filter(id => !selectedOJTs.includes(id));
      
      console.log(`🔄 Removing ${selectedOJTs.length} OJT(s) from user ${slug}`);
      console.log('📤 Updated OJT IDs:', updatedOjtIds);
      
      // Call assignment API with updated IDs
      const payload = {
        user_id: parseInt(slug),
        ojts: updatedOjtIds
      };
      
      const response = await assignOJTsApi(apiSession, payload);
      console.log('✅ OJT assignment API response:', response);
      console.log(`✅ Successfully removed ${selectedOJTs.length} OJT(s)`);
      
      // Refresh user data to get updated assignments
      await fetchUserDetails();
      setSelectedOJTs([]);
      
    } catch (error) {
      console.error('❌ Error removing OJTs:', error);
      console.error('Failed to remove OJTs. Please try again.');
    } finally {
      dispatch(hideLoader());
    }
  };

  const handleAddUser = () => {
    // Navigate to assign page for users
    router.push(`/dashboard/user-management/${slug}/location-ojt/assign?type=user`);
  };

  // Function to show user deletion confirmation modal
  const showDeleteUsersConfirmation = () => {
    if (selectedUsers.length === 0) {
      console.log('Please select users to delete');
      return;
    }

    openModal(
      <div className="p-6 max-w-md mx-auto">
        {/* Icon */}
        <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-red-100">
          <i className="fas fa-exclamation-triangle text-2xl text-red-600"></i>
        </div>

        {/* Title */}
        <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
          Remove Users
        </h3>

        {/* Message */}
        <p className="text-sm text-gray-600 text-center mb-4">
          Are you sure you want to remove selected user(s) from this manager?
        </p>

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
              await handleDeleteUsers();
            }}
            className="flex-1 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-colors"
          >
            Remove
          </button>
        </div>
      </div>
    );
  };

  const handleDeleteUsers = async () => {
    if (selectedUsers.length === 0) {
      console.log('Please select users to delete');
      return;
    }

    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      return;
    }

    dispatch(showLoader());
    
    try {
      // Get current user IDs and remove selected ones
      const currentUserIds = userAssignedUsers.map(user => user.id);
      const updatedUserIds = currentUserIds.filter(id => !selectedUsers.includes(id));
      
      console.log(`🔄 Removing ${selectedUsers.length} user(s) from manager ${slug}`);
      console.log('📤 Updated user IDs:', updatedUserIds);
      
      // Call assignment API with updated IDs
      const payload = {
        user_id: parseInt(slug),
        users: updatedUserIds
      };
      
      const response = await assignUsersApi(apiSession, payload);
      console.log('✅ User assignment API response:', response);
      console.log(`✅ Successfully removed ${selectedUsers.length} user(s)`);
      
      // Refresh user data to get updated assignments
      await fetchUserDetails();
      setSelectedUsers([]);
      
    } catch (error) {
      console.error('❌ Error removing users:', error);
      console.error('Failed to remove users. Please try again.');
    } finally {
      dispatch(hideLoader());
    }
  };


  return (
    <div className=" w-full bg-gray-50 p-6 overflow-y-auto"style={{ height: "calc(100vh - 80px)"}}>
      {/* Header with User Info */}
      <div className="mb-6 flex">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center">
            <span className="bg-blue-100  px-3 py-1 rounded-full text-sm font-medium mr-3" style={{ color: '#3685C0' }}>
              {String(selectedUser?.id || slug)}
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-2">

            <h1 className="text-2xl font-bold text-gray-800" style={{ color: '#222' }}>{selectedUser?.name || "User"}</h1>
        <p className="text-gray-400">
          {selectedUser?.roles?.name ? (
 <>
 {selectedUser?.isManager === true && (
   <span className="text-gray-400 font-medium">Manager</span>
 )}
 {selectedUser.roles?.name && (
   <>
     {selectedUser?.isManager === true && selectedUser.roles.name !== "" ? ", " : ""}
     {selectedUser.roles.name === "content_author"
       ? "Content Author"
       : selectedUser.roles.name === "instructor"
         ? "Instructor"
         : selectedUser.roles.name}
   </>
 )}
</>
          ) : (
            selectedUser?.isManager === true ? (
              <span className="text-gray-400 font-medium">Manager</span>
            ) : (
              <span className="text-gray-400">No role assigned</span>
            )
           
          )}
        </p>
        </div>
      </div>

       <div className="space-y-6">

        {/* Location Section */}
        {selectedUser?.roles?.name === "instructor" &&  <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-800">Location</h2>
            <div className="flex items-center space-x-2">
              <SearchBar
                placeholder="Search Location"
                onChangeValue={setLocationSearch}
                addClss="!w-48 !bg-white border border-gray-300 rounded-xl text-sm "
              />
              <Button
                onClicked={handleAddLocation}
                classList="button_gen"
                icon={<i className="far fa-plus"></i>}
                text="Add"
                tooltip="Add selected location to user"
              />
              <Button
                onClicked={showDeleteLocationsConfirmation}
                // classList="button_gen !bg-gray-600"
                classList={`button_gen_dark ${selectedLocations?.length > 0 ? "!bg-[#d7000f]" : "pointer-events-none"}`}

                icon={<i className="fas fa-trash"></i>}
                text="Delete"
                tooltip="Remove selected locations from user"
              />
            </div>
          </div>

          <TableWithFilters
            selectedRowIds={selectedLocations}
            onCheckboxChenge={(selectedRows) => {
              setSelectedLocations(selectedRows.map(row => row.id));
            }}
            data={filteredLocations.map((location, index) => ({ id: location.id, name: location.location }))}
            columns={[
              {
                label: "Location",
                width: "100",
                renderCell: (row, index) => {
                  return row.name;
                },
              }
            ]}
          />
        </div>}

        {/* OJT Section */}
        {  selectedUser?.roles?.name === "instructor" && <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-800">OJT</h2>
            <div className="flex items-center space-x-2">
              <SearchBar
                placeholder="Search OJT"
                onChangeValue={setOjtSearch}
                addClss="!w-48 !bg-white border border-gray-300 rounded-xl text-sm "
              />
              <Button
                onClicked={handleAddOJT}
                classList="button_gen"
                icon={<i className="far fa-plus"></i>}
                text="Add"
                tooltip="Add selected OJT task to user"
              />
              <Button
                onClicked={showDeleteOJTsConfirmation}
                // classList="button_gen !bg-gray-600"
                classList={`button_gen_dark ${selectedOJTs?.length > 0 ? "!bg-[#d7000f]" : "pointer-events-none"}`}

                icon={<i className="fas fa-trash"></i>}
                text="Delete"
                tooltip="Remove selected OJT tasks from user"
              />
            </div>
          </div>

          <TableWithFilters
            selectedRowIds={selectedOJTs}
            onCheckboxChenge={(selectedRows) => {
              setSelectedOJTs(selectedRows.map(row => row.id));
            }}
            data={filteredOJTs}
            columns={[
              {
                label: "ID",
                width: "20",
                renderCell: (row, index) => {
                  return row.id;
                },
              },
              {
                label: "OJT",
                width: "80",
                renderCell: (row, index) => {
                  return row.name || row.title || row.custom_id || 'Unknown';
                },
              }
            ]}
          />
        </div>}

        {/* Users Section - Only show if selected user is a manager */}
        {selectedUser?.isManager === true && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-800">Users</h2>
              <div className="flex items-center space-x-2">
                <SearchBar
                  placeholder="Search Users"
                  onChangeValue={setUserSearch}
                  addClss="!w-48 !bg-white border border-gray-300 rounded-xl text-sm "
                />
                <Button
                  onClicked={handleAddUser}
                  classList="button_gen"
                  icon={<i className="far fa-plus"></i>}
                  text="Add"
                  tooltip="Add selected users to manager"
                />
                <Button
                  onClicked={showDeleteUsersConfirmation}
                  // classList="button_gen !bg-gray-600"
                  classList={`button_gen_dark ${selectedUsers?.length > 0 ? "!bg-[#d7000f]" : "pointer-events-none"}`}

                  icon={<i className="fas fa-trash"></i>}
                  text="Delete"
                  tooltip="Remove selected users from manager"
                />
              </div>
            </div>

        <TableWithFilters
              selectedRowIds={selectedUsers}
              onCheckboxChenge={(selectedRows) => {
                setSelectedUsers(selectedRows.map(row => row.id));
              }}
              data={filteredUsers.map((user, index) => ({ id: user.id, name: user.name }))}
              columns={[
                {
                  label: "ID",
                  width: "30",
                  renderCell: (row, index) => {
                    return row.id;
                  },
                },
                {
                  label: "Name",
                  width: "70",
                  renderCell: (row, index) => {
                    return row.name;
                  },
                }
              ]}
            />
          </div>
        )}
      </div>

    </div>
  );
}

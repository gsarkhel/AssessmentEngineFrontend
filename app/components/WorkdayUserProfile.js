"use client";

import { useState, useEffect } from 'react';
import { useWorkdayAuthSession } from '@/app/hooks/useWorkdayAuthSession';

export default function WorkdayUserProfile() {
  const { isAuthenticated, isLoading, userInfo, error } = useWorkdayAuthSession();
  const [additionalData, setAdditionalData] = useState(null);
  const [loadingData, setLoadingData] = useState(false);

  // Example: Fetch additional user data
  const fetchUserData = async () => {
    if (!isAuthenticated) return;

    try {
      setLoadingData(true);
      
      // Example API calls using the secure client
      const [organizations, positions] = await Promise.all([
        callApi('/organizations'),
        callApi('/positions')
      ]);

      setAdditionalData({
        organizations,
        positions
      });

    } catch (err) {
      console.error('Error fetching additional data:', err);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchUserData();
    }
  }, [isAuthenticated]);

  if (isLoading) {
    return (
      <div className="p-6 bg-white rounded-lg shadow-md">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
          <div className="h-4 bg-gray-200 rounded w-3/4"></div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="p-6 bg-yellow-50 border border-yellow-200 rounded-lg">
        <h3 className="text-lg font-semibold text-yellow-800 mb-2">
          Not Authenticated with Workday
        </h3>
        <p className="text-yellow-700">
          Please log in with Workday to view your profile information.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-lg">
        <h3 className="text-lg font-semibold text-red-800 mb-2">
          Authentication Error
        </h3>
        <p className="text-red-700 mb-4">{error}</p>
        <button
          onClick={refreshAuth}
          className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
        >
          Retry Authentication
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 bg-white rounded-lg shadow-md">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">
          Workday Profile
        </h2>
        <button
          onClick={refreshAuth}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Refresh
        </button>
      </div>

      {/* User Information */}
      {userInfo && (
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-gray-700 mb-4">
            User Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-600">Name</label>
              <p className="text-gray-900">
                {userInfo.name || 'Not available'}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600">Email</label>
              <p className="text-gray-900">
                {userInfo.email || 'Not available'}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600">Employee ID</label>
              <p className="text-gray-900">
                {userInfo.employeeId || 'Not available'}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600">Position</label>
              <p className="text-gray-900">
                {userInfo.position || 'Not available'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Additional Data */}
      {additionalData && (
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-gray-700 mb-4">
            Organization Data
          </h3>
          
          {/* Organizations */}
          <div className="mb-4">
            <h4 className="text-md font-medium text-gray-600 mb-2">Organizations</h4>
            {loadingData ? (
              <div className="animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-1/3 mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2"></div>
              </div>
            ) : (
              <div className="text-sm text-gray-700">
                {additionalData.organizations?.length > 0 ? (
                  <ul className="list-disc list-inside space-y-1">
                    {additionalData.organizations.slice(0, 5).map((org, index) => (
                      <li key={index}>{org.name || org.id}</li>
                    ))}
                  </ul>
                ) : (
                  <p>No organizations found</p>
                )}
              </div>
            )}
          </div>

          {/* Positions */}
          <div>
            <h4 className="text-md font-medium text-gray-600 mb-2">Positions</h4>
            {loadingData ? (
              <div className="animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-1/3 mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2"></div>
              </div>
            ) : (
              <div className="text-sm text-gray-700">
                {additionalData.positions?.length > 0 ? (
                  <ul className="list-disc list-inside space-y-1">
                    {additionalData.positions.slice(0, 5).map((position, index) => (
                      <li key={index}>{position.title || position.id}</li>
                    ))}
                  </ul>
                ) : (
                  <p>No positions found</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* API Status */}
      <div className="mt-6 p-4 bg-gray-50 rounded-lg">
        <h4 className="text-md font-medium text-gray-700 mb-2">API Status</h4>
        <div className="flex items-center space-x-2">
          <div className={`w-3 h-3 rounded-full ${isAuthenticated ? 'bg-green-500' : 'bg-red-500'}`}></div>
          <span className="text-sm text-gray-600">
            {isAuthenticated ? 'Connected to Workday API' : 'Disconnected from Workday API'}
          </span>
        </div>
      </div>
    </div>
  );
} 
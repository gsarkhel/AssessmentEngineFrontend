"use client";

import { useAuthMethod } from '@/app/hooks/useAuthMethod';

/**
 * Example component demonstrating how to use the unified authentication approach
 * This component can be used anywhere in the app to show authentication status
 */
export default function AuthStatus() {
  const {
    authMethod,
    isAuthenticated,
    isLoading,
    error,
    userInfo,
    isNextAuth,
    isWorkday
  } = useAuthMethod();

  if (isLoading) {
    return (
      <div className="p-4 bg-gray-100 rounded-lg">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-300 rounded w-1/4 mb-2"></div>
          <div className="h-3 bg-gray-300 rounded w-1/2"></div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="p-4 bg-red-100 border border-red-300 rounded-lg">
        <h3 className="text-red-800 font-semibold">Not Authenticated</h3>
        <p className="text-red-600 text-sm">
          {error ? `Error: ${error}` : 'Please log in to continue'}
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 bg-green-100 border border-green-300 rounded-lg">
      <h3 className="text-green-800 font-semibold">
        Authenticated via {isNextAuth ? 'NextAuth' : isWorkday ? 'Workday' : 'Unknown'}
      </h3>
      <div className="text-green-700 text-sm space-y-1">
        <p><strong>Name:</strong> {userInfo?.name || 'N/A'}</p>
        <p><strong>Email:</strong> {userInfo?.email || 'N/A'}</p>
        <p><strong>Method:</strong> {authMethod}</p>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect } from 'react';
import { useWorkdayAuthSession } from '@/app/hooks/useWorkdayAuthSession';

export default function TestWorkdayPage() {
  const { 
    isAuthenticated, 
    isLoading, 
    userInfo, 
    error, 
    login, 
    logout, 
    callApi,
    getAuthStatus 
  } = useWorkdayAuthSession();
  
  const [testResult, setTestResult] = useState(null);
  const [authMethod, setAuthMethod] = useState('oauth');

  const handleTestLogin = async () => {
    try {
      await login(authMethod);
    } catch (err) {
      console.error('Test login error:', err);
    }
  };

  const handleTestApiCall = async () => {
    if (!isAuthenticated) {
      setTestResult('Not authenticated');
      return;
    }

    try {
      setTestResult('Testing API call...');
      const result = await callApi('/workers/me');
      setTestResult(JSON.stringify(result, null, 2));
    } catch (err) {
      setTestResult(`API call failed: ${err.message}`);
    }
  };

  const handleGetAuthStatus = () => {
    const status = getAuthStatus();
    setTestResult(JSON.stringify(status, null, 2));
  };

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-800 mb-8">Workday Authentication Test</h1>
        
        {/* Status Section */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Authentication Status</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="font-medium">Status: </span>
              <span className={`px-2 py-1 rounded text-sm ${
                isLoading ? 'bg-yellow-100 text-yellow-800' :
                isAuthenticated ? 'bg-green-100 text-green-800' : 
                'bg-red-100 text-red-800'
              }`}>
                {isLoading ? 'Loading...' : isAuthenticated ? 'Authenticated' : 'Not Authenticated'}
              </span>
            </div>
            <div>
              <span className="font-medium">Error: </span>
              <span className="text-red-600">{error || 'None'}</span>
            </div>
          </div>
          
          {userInfo && (
            <div className="mt-4 p-4 bg-blue-50 rounded-lg">
              <h3 className="font-medium mb-2">User Information:</h3>
              <pre className="text-sm overflow-auto">{JSON.stringify(userInfo, null, 2)}</pre>
            </div>
          )}
        </div>

        {/* Controls Section */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Test Controls</h2>
          
          <div className="space-y-4">
            {/* Authentication Method Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Authentication Method:
              </label>
              <select
                value={authMethod}
                onChange={(e) => setAuthMethod(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="oauth">Standard OAuth</option>
                <option value="sso">SSO Authentication</option>
                <option value="mfa">MFA Authentication</option>
                <option value="external">External Directory</option>
              </select>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-4">
              <button
                onClick={handleTestLogin}
                disabled={isLoading}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
              >
                {isLoading ? 'Connecting...' : 'Test Login'}
              </button>
              
              <button
                onClick={handleTestApiCall}
                disabled={!isAuthenticated}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
              >
                Test API Call
              </button>
              
              <button
                onClick={handleGetAuthStatus}
                className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700"
              >
                Get Auth Status
              </button>
              
              <button
                onClick={logout}
                disabled={!isAuthenticated}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50"
              >
                Logout
              </button>
            </div>
          </div>
        </div>

        {/* Results Section */}
        {testResult && (
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold mb-4">Test Results</h2>
            <div className="bg-gray-100 p-4 rounded-lg">
              <pre className="text-sm overflow-auto whitespace-pre-wrap">{testResult}</pre>
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="bg-blue-50 rounded-lg p-6 mt-6">
          <h2 className="text-xl font-semibold mb-4">Instructions</h2>
          <ol className="list-decimal list-inside space-y-2 text-sm">
            <li>Select an authentication method from the dropdown</li>
            <li>Click "Test Login" to initiate Workday authentication</li>
            <li>Complete the authentication flow in Workday</li>
            <li>You'll be redirected back to this page</li>
            <li>Use "Test API Call" to verify API access</li>
            <li>Use "Get Auth Status" to check authentication details</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

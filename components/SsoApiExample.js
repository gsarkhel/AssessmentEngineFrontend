"use client";

import { useState, useEffect } from 'react';
import { getSsoToken, getSsoUserData, createSsoSession, hasSsoToken } from '@/utils/ssoApiClient';
import { getAssessmentsWithSso } from '@/modules/assessment/ssoApi';
import { getAssessments } from '@/modules/assessment/api';
import { useAuthMethod } from '@/app/hooks/useAuthMethod';

/**
 * Example component demonstrating how to use SSO token for API calls
 * This component shows how other parts of the application can access
 * and use the SSO token that was obtained after Workday authentication
 */
export default function SsoApiExample() {
  const [ssoToken, setSsoToken] = useState(null);
  const [ssoUser, setSsoUser] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Get current session to demonstrate automatic SSO token usage
  const { userInfo, isWorkday } = useAuthMethod();

  // Check for SSO token on component mount
  useEffect(() => {
    const token = getSsoToken();
    const userData = getSsoUserData();
    
    if (token) {
      setSsoToken(token);
      console.log('🔑 SSO token found in component:', token.substring(0, 20) + '...');
    }
    
    if (userData) {
      setSsoUser(userData);
      console.log('👤 SSO user data found in component:', userData);
    }
  }, []);

  // Example function to make an API call using SSO token
  const fetchAssessments = async () => {
    if (!hasSsoToken()) {
      setError('No SSO token available. Please log in with Workday SSO.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      console.log('🔄 Making API call with SSO token...');
      const data = await getAssessmentsWithSso({});
      setAssessments(data);
      console.log('✅ API call successful:', data);
    } catch (err) {
      console.error('❌ API call failed:', err);
      setError(err.message || 'Failed to fetch assessments');
    } finally {
      setLoading(false);
    }
  };

  // Example function to make an API call using existing API module (which now uses SSO token automatically)
  const fetchAssessmentsWithExistingApi = async () => {
    if (!isWorkday || !userInfo?.accessToken) {
      setError('No Workday session available. Please log in with Workday SSO.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      console.log('🔄 Making API call with existing API module (uses SSO token automatically)...');
      console.log('🔑 Session access token:', userInfo.accessToken.substring(0, 20) + '...');
      
      // This will automatically use the SSO token from the session
      const data = await getAssessments(userInfo, {});
      setAssessments(data);
      console.log('✅ API call with existing module successful:', data);
    } catch (err) {
      console.error('❌ API call with existing module failed:', err);
      setError(err.message || 'Failed to fetch assessments');
    } finally {
      setLoading(false);
    }
  };

  // Example function to show session object
  const showSsoSession = () => {
    const session = createSsoSession();
    if (session) {
      console.log('📋 SSO Session object:', session);
      //alert(`SSO Session created:\nAccess Token: ${session.accessToken.substring(0, 20)}...\nUser: ${session.user?.name || 'N/A'}`);
    } else {
      //alert('No SSO session available');
    }
  };

  return (
    <div className="p-6 bg-white rounded-lg shadow">
      <h2 className="text-xl font-bold mb-4">SSO API Integration Example</h2>
      
      {/* SSO Token Status */}
      <div className="mb-4 p-3 bg-gray-100 rounded">
        <h3 className="font-semibold mb-2">SSO Token Status:</h3>
        {ssoToken ? (
          <div className="text-green-600">
            ✅ SSO Token Available: {ssoToken.substring(0, 20)}...
          </div>
        ) : (
          <div className="text-red-600">
            ❌ No SSO Token Found
          </div>
        )}
      </div>

      {/* SSO User Data */}
      {ssoUser && (
        <div className="mb-4 p-3 bg-blue-50 rounded">
          <h3 className="font-semibold mb-2">SSO User Data:</h3>
          <div className="text-sm">
            <p><strong>Name:</strong> {ssoUser.name}</p>
            <p><strong>Email:</strong> {ssoUser.email}</p>
            <p><strong>ID:</strong> {ssoUser.id}</p>
            <p><strong>Role:</strong> {ssoUser.role || 'N/A'}</p>
          </div>
        </div>
      )}

      {/* API Call Example */}
      <div className="mb-4">
        <h3 className="font-semibold mb-2">API Call Example:</h3>
        <div className="space-x-2 space-y-2">
          <button
            onClick={fetchAssessments}
            disabled={!hasSsoToken() || loading}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-400"
          >
            {loading ? 'Loading...' : 'Fetch with SSO API Module'}
          </button>
          
          <button
            onClick={fetchAssessmentsWithExistingApi}
            disabled={!isWorkday || !userInfo?.accessToken || loading}
            className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 disabled:bg-gray-400"
          >
            {loading ? 'Loading...' : 'Fetch with Existing API (Auto SSO)'}
          </button>
          
          <button
            onClick={showSsoSession}
            disabled={!hasSsoToken()}
            className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:bg-gray-400"
          >
            Show SSO Session Object
          </button>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Results Display */}
      {assessments.length > 0 && (
        <div className="p-3 bg-green-50 rounded">
          <h3 className="font-semibold mb-2">API Call Results:</h3>
          <p className="text-sm">Successfully fetched {assessments.length} assessments using SSO token!</p>
          <details className="mt-2">
            <summary className="cursor-pointer text-sm text-blue-600">View Raw Data</summary>
            <pre className="mt-2 text-xs bg-gray-100 p-2 rounded overflow-auto">
              {JSON.stringify(assessments, null, 2)}
            </pre>
          </details>
        </div>
      )}

      {/* Session Information */}
      {isWorkday && userInfo && (
        <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded">
          <h3 className="font-semibold mb-2">Current Session Information:</h3>
          <div className="text-sm space-y-1">
            <p><strong>Session Token:</strong> {userInfo.accessToken ? `${userInfo.accessToken.substring(0, 20)}...` : 'N/A'}</p>
            <p><strong>Token Type:</strong> {userInfo.sso ? 'SSO Token' : 'Workday Token'}</p>
            <p><strong>User:</strong> {userInfo.name || userInfo.email || 'N/A'}</p>
          </div>
        </div>
      )}

      {/* Usage Instructions */}
      <div className="mt-6 p-3 bg-yellow-50 border border-yellow-200 rounded">
        <h3 className="font-semibold mb-2">How to Use SSO Token in Your Components:</h3>
        <div className="text-sm space-y-1">
          <p><strong>Method 1 - Direct SSO Token:</strong></p>
          <p>1. Import: <code className="bg-gray-200 px-1 rounded">import {`{getSsoToken}`}` from '@/utils/ssoApiClient'</code></p>
          <p>2. Get token: <code className="bg-gray-200 px-1 rounded">const token = getSsoToken()</code></p>
          <p>3. Use in API calls: <code className="bg-gray-200 px-1 rounded">headers: {`{Authorization: \`Bearer \${token}\`}`}`</code></p>
          
          <p className="mt-2"><strong>Method 2 - Automatic (Recommended):</strong></p>
          <p>1. Import: <code className="bg-gray-200 px-1 rounded">import {`{useAuthMethod}`}` from '@/app/hooks/useAuthMethod'</code></p>
          <p>2. Get session: <code className="bg-gray-200 px-1 rounded">const {`{userInfo}`}` = useAuthMethod()</code></p>
          <p>3. Use existing APIs: <code className="bg-gray-200 px-1 rounded">await getAssessments(userInfo, {`{}`})</code></p>
          <p className="text-green-600">✓ Session automatically contains SSO token after login!</p>
        </div>
      </div>
    </div>
  );
}

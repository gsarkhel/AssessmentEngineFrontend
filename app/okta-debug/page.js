"use client";
import { useState } from "react";

export default function OktaDebugPage() {
  const [authMethod, setAuthMethod] = useState('sso');
  const [isLoading, setIsLoading] = useState(false);

  const handleTestAuth = async (method) => {
    setIsLoading(true);
    try {
      if (typeof window !== 'undefined') {
        window.location.href = `/api/workday/login-test?method=${method}`;
      }
    } catch (error) {
      console.error('Error testing auth:', error);
      setIsLoading(false);
    }
  };

  const authMethods = [
    { value: 'sso', label: 'SSO (Okta Preview)', description: 'Standard SSO authentication via Okta' },
    { value: 'mfa', label: 'MFA Authentication', description: 'Multi-factor authentication' },
    { value: 'external', label: 'External Directory', description: 'External directory authentication' }
  ];

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-6">Okta Authentication Debug</h1>
          
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-gray-700 mb-4">Issue Description</h2>
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <p className="text-yellow-800">
                <strong>Problem:</strong> After redirecting to Okta preview login, getting "invalid user and password" errors.
              </p>
              <p className="text-yellow-800 mt-2">
                <strong>Possible Causes:</strong>
              </p>
              <ul className="list-disc list-inside text-yellow-800 mt-2 ml-4">
                <li>Test users not configured in Okta preview environment</li>
                <li>Incorrect Okta configuration in Workday staging</li>
                <li>SSO configuration mismatch between Workday and Okta</li>
                <li>Okta preview environment not properly set up</li>
              </ul>
            </div>
          </div>

          <div className="mb-8">
            <h2 className="text-xl font-semibold text-gray-700 mb-4">Test Different Authentication Methods</h2>
            <div className="grid gap-4">
              {authMethods.map((method) => (
                <div key={method.value} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-gray-800">{method.label}</h3>
                      <p className="text-gray-600 text-sm">{method.description}</p>
                    </div>
                    <button
                      onClick={() => handleTestAuth(method.value)}
                      disabled={isLoading}
                      className="bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white px-4 py-2 rounded-lg transition-colors"
                    >
                      {isLoading ? 'Testing...' : 'Test'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mb-8">
            <h2 className="text-xl font-semibold text-gray-700 mb-4">Troubleshooting Steps</h2>
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="font-semibold text-blue-800 mb-2">1. Check Okta Preview Configuration</h3>
                <ul className="list-disc list-inside text-blue-800 text-sm space-y-1">
                  <li>Verify test users are configured in Okta preview environment</li>
                  <li>Check if you have valid test credentials</li>
                  <li>Confirm Okta preview URL is accessible</li>
                </ul>
              </div>

              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <h3 className="font-semibold text-green-800 mb-2">2. Verify Workday Configuration</h3>
                <ul className="list-disc list-inside text-green-800 text-sm space-y-1">
                  <li>Ensure Okta lower/preview IdP is set as default in Workday staging</li>
                  <li>Check SSO configuration in Workday tenant</li>
                  <li>Verify authentication methods are properly configured</li>
                </ul>
              </div>

              <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                <h3 className="font-semibold text-purple-800 mb-2">3. Test Environment Variables</h3>
                <ul className="list-disc list-inside text-purple-800 text-sm space-y-1">
                  <li>Visit: <code className="bg-purple-100 px-1 rounded">/api/workday/debug</code></li>
                  <li>Visit: <code className="bg-purple-100 px-1 rounded">/api/workday/test</code></li>
                  <li>Check Vercel environment variables are correctly set</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mb-8">
            <h2 className="text-xl font-semibold text-gray-700 mb-4">Quick Links</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <a 
                href="/api/workday/debug" 
                target="_blank"
                className="bg-gray-100 hover:bg-gray-200 p-4 rounded-lg text-center transition-colors"
              >
                <div className="font-semibold text-gray-800">Debug Configuration</div>
                <div className="text-sm text-gray-600">Check environment variables</div>
              </a>
              <a 
                href="/api/workday/test" 
                target="_blank"
                className="bg-gray-100 hover:bg-gray-200 p-4 rounded-lg text-center transition-colors"
              >
                <div className="font-semibold text-gray-800">Test Configuration</div>
                <div className="text-sm text-gray-600">Verify OAuth setup</div>
              </a>
            </div>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
            <h3 className="font-semibold text-gray-800 mb-2">Need Help?</h3>
            <p className="text-gray-600 text-sm">
              If you continue to experience issues, please check:
            </p>
            <ul className="list-disc list-inside text-gray-600 text-sm mt-2 ml-4">
              <li>Okta preview environment documentation</li>
              <li>Workday SSO configuration guide</li>
              <li>Test user credentials for Okta preview</li>
              <li>Network connectivity to Okta preview environment</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

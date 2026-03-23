"use client";

import React, { useEffect, useState } from "react";
import { useUnifiedSession, withUnifiedAuth } from "@/app/hooks/useUnifiedSession";
import { getAllQuestionsApi } from "@/modules/question/api";

/**
 * Example of how to use the unified session hook
 * This shows the simplified way to handle authentication
 */
function QuestionsListExample({ session }) {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);

  // Get unified session data (optional - session is already passed as prop)
  const { isAuthenticated, authMethod, debugInfo } = useUnifiedSession();

  // Load questions using the unified session
  const loadQuestions = async () => {
    if (!session) {
      console.error('❌ No session available');
      return;
    }

    setLoading(true);
    try {
      console.log('🔄 Loading questions with unified session...');
      console.log('🔑 Using auth method:', authMethod);
      console.log('🔑 Session token:', session.accessToken ? `${session.accessToken.substring(0, 20)}...` : 'N/A');
      
      const response = await getAllQuestionsApi(session, {
        per_page: "10"
      });
      
      setQuestions(response.data);
      console.log('✅ Questions loaded successfully:', response.data.length);
    } catch (error) {
      console.error('❌ Failed to load questions:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuestions();
  }, [session]);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Questions List (Unified Auth Example)</h1>
      
      {/* Authentication Info */}
      <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded">
        <h3 className="font-semibold mb-2">Authentication Info:</h3>
        <div className="text-sm space-y-1">
          <p><strong>Auth Method:</strong> {authMethod}</p>
          <p><strong>Authenticated:</strong> {isAuthenticated ? 'Yes' : 'No'}</p>
          <p><strong>Session Available:</strong> {session ? 'Yes' : 'No'}</p>
          <p><strong>Token Type:</strong> {session?.sso ? 'SSO Token' : 'Standard Token'}</p>
        </div>
      </div>

      {/* Questions List */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Questions ({questions.length})</h2>
        
        {loading ? (
          <div className="text-center py-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
            <p className="mt-2 text-gray-600">Loading questions...</p>
          </div>
        ) : (
          <div className="space-y-2">
            {questions.length > 0 ? (
              questions.map((question, index) => (
                <div key={question.id || index} className="p-3 border rounded">
                  <h3 className="font-medium">{question.title || `Question ${index + 1}`}</h3>
                  <p className="text-sm text-gray-600">{question.type || 'Unknown type'}</p>
                </div>
              ))
            ) : (
              <p className="text-gray-500 text-center py-4">No questions found</p>
            )}
          </div>
        )}
      </div>

      {/* Debug Info (remove in production) */}
      <details className="mt-6 p-3 bg-gray-50 border rounded">
        <summary className="cursor-pointer font-medium">Debug Information</summary>
        <pre className="mt-2 text-xs bg-white p-2 rounded overflow-auto">
          {JSON.stringify(debugInfo, null, 2)}
        </pre>
      </details>
    </div>
  );
}

// Export the component wrapped with unified authentication
export default withUnifiedAuth(QuestionsListExample, {
  redirectTo: '/login',
  loadingMessage: 'Loading questions page...'
});

/**
 * Alternative approach: Using the hook directly in the component
 * (without the HOC wrapper)
 */
export function QuestionsListDirectExample() {
  const { session, isAuthenticated, isLoading, authMethod } = useUnifiedSession();
  const [questions, setQuestions] = useState([]);

  // Handle loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading questions...</p>
        </div>
      </div>
    );
  }

  // Handle authentication
  if (!isAuthenticated || !session) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Authentication Required</h1>
          <p className="text-gray-600 mb-4">Please log in to access the questions page.</p>
          <button 
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.location.href = '/login';
              }
            }}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  // Load questions
  useEffect(() => {
    const loadQuestions = async () => {
      try {
        const response = await getAllQuestionsApi(session, { per_page: "10" });
        setQuestions(response.data);
      } catch (error) {
        console.error('Failed to load questions:', error);
      }
    };

    loadQuestions();
  }, [session]);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Questions List (Direct Hook Example)</h1>
      <p className="mb-4">Auth Method: {authMethod}</p>
      <p className="mb-4">Questions Count: {questions.length}</p>
      {/* Rest of the component... */}
    </div>
  );
}

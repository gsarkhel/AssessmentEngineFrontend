"use client";

import { useSession } from "next-auth/react";
import { useTokenRefresh } from "@/modules/auth/hooks";
import SessionMonitor from "@/components/SessionMonitor";
import { useState } from "react";

export default function TestSessionRefresh() {
  const { data: session, status, update } = useSession();
  const { refreshToken } = useTokenRefresh();
  const [refreshStatus, setRefreshStatus] = useState("");

  const handleManualRefresh = async () => {
    setRefreshStatus("Refreshing...");
    try {
      const result = await refreshToken();
      setRefreshStatus(result ? "Refresh successful" : "Refresh failed");
    } catch (error) {
      setRefreshStatus(`Refresh error: ${error.message}`);
    }
    
    // Clear status after 3 seconds
    setTimeout(() => setRefreshStatus(""), 3000);
  };

  const handleNextAuthUpdate = async () => {
    setRefreshStatus("Updating via NextAuth...");
    try {
      const result = await update();
      setRefreshStatus(result?.error ? `Update failed: ${result.error}` : "Update successful");
    } catch (error) {
      setRefreshStatus(`Update error: ${error.message}`);
    }
    
    // Clear status after 3 seconds
    setTimeout(() => setRefreshStatus(""), 3000);
  };

  if (status === "loading") {
    return <div className="p-8">Loading session...</div>;
  }

  if (status === "unauthenticated") {
    return <div className="p-8">Please log in to test session refresh.</div>;
  }

  const timeUntilExpiry = session?.accessTokenExpires 
    ? session.accessTokenExpires - Date.now() 
    : null;

  const formatTime = (milliseconds) => {
    if (!milliseconds || milliseconds <= 0) return "Expired";
    
    const minutes = Math.floor(milliseconds / (1000 * 60));
    const seconds = Math.floor((milliseconds % (1000 * 60)) / 1000);
    
    if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    }
    return `${seconds}s`;
  };

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Session Refresh Test</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Session Information */}
        <div className="bg-white border border-gray-300 rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Session Information</h2>
          
          <div className="space-y-3">
            <div>
              <span className="font-medium">Status:</span> {status}
            </div>
            
            <div>
              <span className="font-medium">Auth Method:</span> {session?.authMethod || "Standard"}
            </div>
            
            <div>
              <span className="font-medium">User ID:</span> {session?.user?.id || "N/A"}
            </div>
            
            <div>
              <span className="font-medium">User Email:</span> {session?.user?.email || "N/A"}
            </div>
            
            <div>
              <span className="font-medium">Has Access Token:</span> {session?.accessToken ? "Yes" : "No"}
            </div>
            
            <div>
              <span className="font-medium">Token Expires:</span> {session?.accessTokenExpires ? new Date(session.accessTokenExpires).toLocaleString() : "N/A"}
            </div>
            
            <div>
              <span className="font-medium">Time Until Expiry:</span> {formatTime(timeUntilExpiry)}
            </div>
            
            {session?.error && (
              <div className="text-red-600">
                <span className="font-medium">Error:</span> {session.error}
              </div>
            )}
            
            {session?.lastRefreshed && (
              <div>
                <span className="font-medium">Last Refreshed:</span> {new Date(session.lastRefreshed).toLocaleString()}
              </div>
            )}
          </div>
        </div>

        {/* Test Controls */}
        <div className="bg-white border border-gray-300 rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Test Controls</h2>
          
          <div className="space-y-4">
            <button
              onClick={handleManualRefresh}
              className="w-full bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition-colors"
            >
              Manual Token Refresh (useTokenRefresh)
            </button>
            
            <button
              onClick={handleNextAuthUpdate}
              className="w-full bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition-colors"
            >
              NextAuth Update
            </button>
            
            {refreshStatus && (
              <div className={`p-3 rounded ${
                refreshStatus.includes("successful") 
                  ? "bg-green-100 text-green-800" 
                  : refreshStatus.includes("failed") || refreshStatus.includes("error")
                  ? "bg-red-100 text-red-800"
                  : "bg-yellow-100 text-yellow-800"
              }`}>
                {refreshStatus}
              </div>
            )}
          </div>
          
          <div className="mt-6 p-4 bg-gray-50 rounded">
            <h3 className="font-medium mb-2">Auto-Refresh Status</h3>
            <p className="text-sm text-gray-600">
              The session should automatically refresh 5 minutes before expiry.
              Periodic refresh occurs every 25-30 minutes as a backup.
            </p>
          </div>
        </div>
      </div>

      {/* Session Monitor */}
      <div className="mt-6">
        <SessionMonitor showDetails={true} />
      </div>
    </div>
  );
}

"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";

/**
 * SessionMonitor Component
 * 
 * This component provides real-time monitoring of session status and token expiry.
 * It's useful for debugging session issues and ensuring proper token refresh.
 * 
 * Usage: Add <SessionMonitor /> to any page where you want to monitor session status
 */
export default function SessionMonitor({ showDetails = false }) {
  const { data: session, status } = useSession();
  const [timeUntilExpiry, setTimeUntilExpiry] = useState(null);
  const [lastRefresh, setLastRefresh] = useState(null);

  useEffect(() => {
    if (!session?.accessTokenExpires) return;

    const updateTimeUntilExpiry = () => {
      const now = Date.now();
      const expiry = session.accessTokenExpires;
      const timeLeft = expiry - now;
      
      setTimeUntilExpiry(timeLeft);
      
      // Update last refresh time if available
      if (session.lastRefreshed) {
        setLastRefresh(session.lastRefreshed);
      }
    };

    // Update immediately
    updateTimeUntilExpiry();

    // Update every second
    const interval = setInterval(updateTimeUntilExpiry, 1000);

    return () => clearInterval(interval);
  }, [session]);

  // Don't render anything if not authenticated or if showDetails is false
  if (status !== "authenticated" || !showDetails) {
    return null;
  }

  const formatTime = (milliseconds) => {
    if (milliseconds <= 0) return "Expired";
    
    const minutes = Math.floor(milliseconds / (1000 * 60));
    const seconds = Math.floor((milliseconds % (1000 * 60)) / 1000);
    
    if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    }
    return `${seconds}s`;
  };

  const getStatusColor = () => {
    if (!timeUntilExpiry) return "text-gray-500";
    if (timeUntilExpiry <= 0) return "text-red-600";
    if (timeUntilExpiry <= 5 * 60 * 1000) return "text-orange-600"; // 5 minutes
    if (timeUntilExpiry <= 10 * 60 * 1000) return "text-yellow-600"; // 10 minutes
    return "text-green-600";
  };

  const getStatusText = () => {
    if (!timeUntilExpiry) return "Unknown";
    if (timeUntilExpiry <= 0) return "Expired";
    if (timeUntilExpiry <= 5 * 60 * 1000) return "Expiring Soon";
    if (timeUntilExpiry <= 10 * 60 * 1000) return "Warning";
    return "Healthy";
  };

  return (
    <div className="fixed bottom-4 right-4 bg-white border border-gray-300 rounded-lg shadow-lg p-4 max-w-sm z-50">
      <div className="text-sm">
        <div className="font-semibold text-gray-800 mb-2">Session Monitor</div>
        
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-gray-600">Status:</span>
            <span className={`font-medium ${getStatusColor()}`}>
              {getStatusText()}
            </span>
          </div>
          
          <div className="flex justify-between">
            <span className="text-gray-600">Time Left:</span>
            <span className={`font-mono ${getStatusColor()}`}>
              {formatTime(timeUntilExpiry)}
            </span>
          </div>
          
          <div className="flex justify-between">
            <span className="text-gray-600">Auth Method:</span>
            <span className="text-gray-800">
              {session?.authMethod || "Standard"}
            </span>
          </div>
          
          {session?.error && (
            <div className="flex justify-between">
              <span className="text-gray-600">Error:</span>
              <span className="text-red-600 text-xs">
                {session.error}
              </span>
            </div>
          )}
          
          {lastRefresh && (
            <div className="flex justify-between">
              <span className="text-gray-600">Last Refresh:</span>
              <span className="text-gray-800 text-xs">
                {new Date(lastRefresh).toLocaleTimeString()}
              </span>
            </div>
          )}
        </div>
        
        {session?.accessTokenExpires && (
          <div className="mt-2 text-xs text-gray-500">
            Expires: {new Date(session.accessTokenExpires).toLocaleString()}
          </div>
        )}
      </div>
    </div>
  );
}

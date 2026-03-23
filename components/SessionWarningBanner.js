import React from 'react';

/**
 * Session Warning Banner Component
 * Displays session status warnings with appropriate styling and actions
 * Enhanced with resilient session management features
 * Supports RTL layout for Arabic language
 */
export default function SessionWarningBanner({ 
  warning, 
  onRefresh, 
  onClearWarning,
  className = "",
  showRefreshButton = true,
  isRTL = false,
  isExpiring = false,
  isExpired = false,
  isRefreshing = false,
  showClearButton = true
}) {
  if (!warning) return null;

  // Use props if available, otherwise detect from warning text
  const sessionExpired = isExpired || warning.includes('expired');
  const sessionExpiring = isExpiring || warning.includes('expire in');
  const sessionRefreshing = isRefreshing || warning.includes('Refreshing') || warning.includes('refreshed successfully');

  // Clean up warning text - remove leading full stop if present
  const cleanWarning = warning.replace(/^\.\s*/, '');

  // Determine banner styling based on session state
  const getBannerStyling = () => {
    if (sessionExpired) {
      return 'border-red-400 bg-red-50';
    } else if (sessionRefreshing) {
      return 'border-blue-400 bg-blue-50';
    } else {
      return 'border-yellow-400 bg-yellow-50';
    }
  };

  const getIconStyling = () => {
    if (sessionExpired) {
      return 'fa-exclamation-circle text-red-400';
    } else if (sessionRefreshing) {
      return 'fa-sync-alt text-blue-400';
    } else {
      return 'fa-exclamation-triangle text-yellow-400';
    }
  };

  const getTextStyling = () => {
    if (sessionExpired) {
      return 'text-red-700';
    } else if (sessionRefreshing) {
      return 'text-blue-700';
    } else {
      return 'text-yellow-700';
    }
  };

  return (
    <div className={`p-2 rounded-md ${
      isRTL ? 'border-r-4' : 'border-l-4'
    } ${getBannerStyling()} ${className}`}>
      <div className={`flex ${isRTL ? 'flex-row-reverse' : ''}`}>
        <div className="flex-shrink-0">
          <i className={`fas ${getIconStyling()} ${
            sessionRefreshing ? 'animate-spin' : ''
          }`}></i>
        </div>
        <div className={`${isRTL ? 'mr-3' : 'ml-3'} flex-1`}>
          <p className={`text-sm ${getTextStyling()} ${
            isRTL ? 'text-right' : 'text-left'
          }`}>
            {isRTL ? cleanWarning.replace(/\.$/, '') : cleanWarning}
          </p>
          <div className={`mt-2 ${isRTL ? 'text-right' : 'text-left'} flex gap-2`}>
            {sessionExpired && showRefreshButton && (
              <button 
                onClick={onRefresh || (() => {
                  if (typeof window !== 'undefined') {
                    window.location.reload();
                  }
                })}
                className="px-3 py-1 text-xs rounded transition-colors bg-red-600 text-white hover:bg-red-700"
              >
                Refresh Session
              </button>
            )}
            {sessionExpiring && showClearButton && onClearWarning && (
              <button 
                onClick={onClearWarning}
                className="px-3 py-1 text-xs rounded bg-gray-200 text-gray-700 hover:bg-gray-300 transition-colors"
              >
                Dismiss
              </button>
            )}
            {/* No UI elements for refreshing - completely silent */}
          </div>
        </div>
      </div>
    </div>
  );
}

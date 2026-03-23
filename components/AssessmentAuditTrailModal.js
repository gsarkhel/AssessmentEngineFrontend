"use client";
import React from "react";

// Date format dd/mm/yyyy hh:mm (with time)
const formatDate = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${day}/${month}/${year} ${hours}:${minutes}`;
};

// Format action type for display
const formatActionType = (type) => {
  const actionMap = {
    'created': 'Created',
    'updated': 'Updated',
    'deleted': 'Deleted',
    'added': 'Added',
    'removed': 'Removed',
    'Remove': 'Removed'
  };
  return actionMap[type] || type.charAt(0).toUpperCase() + type.slice(1);
};


// Format action type for display
const formatActionText = (type) => {
  const actionMap = {
    'created': 'assessment',
    'updated': 'assessment',
    'deleted': 'Bank',
    'added': 'Bank',
    'removed': 'Bank',
    'Remove': 'Bank'
  };
  return actionMap[type] || 'assessment';
};

// Get action color based on type - matching the reference image colors
const getActionColor = (type) => {
  const colorMap = {
    'created': 'text-teal-600', // Light green/teal for Created
    'updated': 'text-yellow-500', // Orange for Updated
    'deleted': 'text-red-600', // Red for Deleted
    'added': 'text-yellow-500', // Orange for Added (same as Updated in reference)
    'remove': 'text-red-600', // Red for Removed
    'removed': 'text-red-600', // Red for Removed
    'Remove': 'text-red-600' // Red for Removed
  };
  return colorMap[type] || 'text-gray-600';
};

const AssessmentAuditTrailModal = ({ isOpen, onClose, auditEvents, loading = false }) => {
  if (!isOpen) return null;

  // Dummy data matching the reference image exactly
  const dummyAuditEvents = [
    {
      id: "ASM0001",
      date: "20/06/2025",
      userId: "USR0001",
      userName: "John Doe",
      action: "Created",
      actionColor: "text-green-500"
    },
    {
      id: "ASM0001",
      date: "18/06/2025",
      userId: "USR0004",
      userName: "David Miller",
      action: "Updated",
      actionColor: "text-orange-500",
      changes: [
        { field: "Attempt(s) Allowed", value: "5" },
        { field: "Time Limit (Min)", value: "60" },
        { field: "No. of questions", value: "25" }
      ]
    },
    {
      id: "QB0003",
      date: "12/06/2025",
      userId: "USR0003",
      userName: "John Smith",
      action: "Deleted",
      actionColor: "text-gray-600"
    },
    {
      id: "QB0002",
      date: "10/06/2025",
      userId: "USR0001",
      userName: "John Doe",
      action: "Added",
      actionColor: "text-orange-500"
    }
  ];

  // Parse changes from string format "Field: value" to object format {field, value}
  const parseChanges = (changes) => {
    if (!changes || !Array.isArray(changes)) return [];
    
    return changes.map((change) => {
      // If already an object with field and value, return as is
      if (typeof change === 'object' && change.field && change.value) {
        return change;
      }
      
      // If it's a string in format "Field: value", parse it
      if (typeof change === 'string') {
        const colonIndex = change.indexOf(':');
        if (colonIndex > 0) {
          return {
            field: change.substring(0, colonIndex).trim(),
            value: change.substring(colonIndex + 1).trim()
          };
        }
      }
      
      // Fallback: return as field with entire change as value
      return {
        field: typeof change === 'string' ? change : 'Change',
        value: typeof change === 'string' ? '' : String(change)
      };
    });
  };

  // Transform API data to match component expectations
  const transformApiData = (apiEvents) => {
    if (!apiEvents || !Array.isArray(apiEvents)) return [];
    
    return apiEvents.map((event, index) => {
      // Determine ID format based on event type and description
      let formattedId;
      let cleanId;
      
      // Extract ID from event if present
      // if (event.id !== undefined && event.id !== null) {
      //   cleanId = event.id;
      //   // Handle string IDs that might have prefixes
      //   if (typeof event.id === 'string') {
      //     cleanId = event.id
      //       .replace(/Question Bank ID\s*:?\s*/gi, '')
      //       .replace(/Question\s*Bank\s*ID\s*:?\s*/gi, '')
      //       .trim();
      //   }
      // }
      
      // Format ID based on event type and context
      // if (event.type === 'added' && cleanId !== undefined) {
      //   // Question bank added events
      //   formattedId = `QB${String(cleanId).padStart(4, '0')}`;
      // } else if (event.type === 'created') {
      //   // Assessment created events - use index or try to extract from description
      //   formattedId = `ASM${String(cleanId || (index + 1)).padStart(4, '0')}`;
      // } else if (event.type === 'updated') {
      //   // Updated events - typically for assessments
      //   formattedId = `ASM${String(cleanId || (index + 1)).padStart(4, '0')}`;
      // } else if (cleanId !== undefined) {
      //   formattedId = `EVT${String(cleanId).padStart(4, '0')}`;
      // } else {
      //   formattedId = `EVT${String(index + 1).padStart(4, '0')}`;
      // }
      
      // Parse changes array
      const parsedChanges = parseChanges(event.changes);
      
      return {
        id: event.custom_id || event.id,
        date: formatDate(event.date),
        originalDate: event.date, // Keep original date for sorting
        originalType: event.type, // Keep original type for sorting
        userId: event.user?.id ? `User ${event.user.custom_id || event.user.id}` : `User ${index + 1}`,
        userName: event.user?.username || 'Unknown User',
        action: formatActionType(event.type),
        actionColor: getActionColor(event.type),
        description: event.description || '',
        changes: parsedChanges,
        contextText: formatActionText(event.type)
      };
    });
  };

  // Sort events: newest first (descending), but "created" events always at the bottom
  const sortEvents = (events) => {
    if (!events || events.length === 0) return [];
    
    // Separate created and non-created events
    const createdEvents = events.filter(event => event.originalType === 'created');
    const otherEvents = events.filter(event => event.originalType !== 'created');
    
    // Sort by original date (descending - newest first)
    const sortByDate = (a, b) => {
      const dateA = new Date(a.originalDate || 0);
      const dateB = new Date(b.originalDate || 0);
      return dateB - dateA; // Descending order (newest first)
    };
    
    // Sort both arrays
    const sortedOtherEvents = otherEvents.sort(sortByDate);
    const sortedCreatedEvents = createdEvents.sort(sortByDate);
    
    // Return: other events first (newest first), then created events at the bottom (newest first)
    return [...sortedOtherEvents, ...sortedCreatedEvents];
  };

  // Use real data if available, otherwise use dummy data
  const transformedEvents = (auditEvents && Array.isArray(auditEvents) && auditEvents.length > 0) ? transformApiData(auditEvents) : [];
  const events = sortEvents(transformedEvents);
  console.log('AssessmentAuditTrailModal - auditEvents:', auditEvents);
  console.log('AssessmentAuditTrailModal - events after transform:', transformedEvents);
  console.log('AssessmentAuditTrailModal - events after sort:', events);
  console.log('AssessmentAuditTrailModal - loading:', loading);
  console.log('AssessmentAuditTrailModal - isOpen:', isOpen);

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50" style={{zIndex: 9999}}>
      <div 
        className="absolute inset-0 bg-black bg-opacity-50  cursor-pointer" 
        onClick={onClose}
      ></div>
      <div className="relative bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-800">Audit Trail</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl font-bold cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
                <p className="mt-2 text-gray-600">Loading audit trail...</p>
              </div>
            </div>
          ) : events.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <p className="text-gray-500 text-lg">No audit trail events found</p>
                <p className="text-gray-400 text-sm mt-2">There are no audit trail records for this assessment yet.</p>
              </div>
            </div>
          ) : (
            <div className="relative">
              {/* Timeline line - positioned correctly */}
              <div className="absolute left-[105px] top-0 bottom-0 w-0.5 bg-gray-300" ></div>
              
              {/* Timeline items */}
              <div className="space-y-6">
                {events.map((event, index) => (
                <div key={index} className="relative flex items-start mb-6">
                  {/* Date on the left of timeline */}
                  <div className="w-24 text-right pr-4 pt-3">
                    <span className="text-sm font-medium text-gray-700">{event.date}</span>
                    
                  </div>
                  
                  {/* Timeline dot */}
                  <div className="absolute  left-[100px] w-3 h-3 bg-blue-400 rounded-full border-2 border-white shadow-sm z-10 mt-2"></div>
                  
                  {/* Content card on the right */}
                  <div className="ml-10 flex-1 min-h-[60px] min-w-0">
                    <div className="rounded-lg px-4 py-3 border mb-4" style={{ backgroundColor: '#E8F2FF', borderColor: '#B3D9FF' }}>
                      {/* Header with ID */}
                      <div className="text-sm font-semibold mb-2 break-words" style={{ color: '#3685C0' }}>{event.custom_id || event.id}</div>
                      
                      {/* Action description */}
                      <div className="text-sm text-gray-800 break-words">
                        <span className="font-medium">{event.userId} {event.userName}</span>{" "}
                        <span className={`font-semibold ${event.actionColor}`}>
                          {event.action}
                        </span>{" "}
                        this {event.contextText}.
                      </div>
                      
                      {/* Show changes if available */}
                      {event.changes && event.changes.length > 0 && (
                        <div className="mt-3 pt-3" style={{ borderTop: '1px solid #B3D9FF' }}>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {event.changes.map((change, changeIndex) => (
                              <div key={changeIndex} className="text-left min-w-0 break-words">
                                <div className="text-xs text-gray-600 mb-1 font-medium break-words">{change.field}</div>
                                <div className="text-sm font-semibold text-gray-800 break-words whitespace-normal">{change.value}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AssessmentAuditTrailModal;

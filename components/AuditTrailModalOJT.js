"use client";
import React from "react";

// Format date with time dd/mm/yyyy hh:mm
const formatDate = (dateStr) => {
  if (!dateStr) return "";
  
  // Handle ISO date string format (e.g., "2025-10-21T09:02:47.000000Z")
  const d = new Date(dateStr);
  
  // Check if date is valid
  if (isNaN(d.getTime())) {
    console.warn('Invalid date string:', dateStr);
    return "Invalid Date";
  }
  
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${day}/${month}/${year} ${hours}:${minutes}`;
};

// Format action type for display
const formatActionType = (type) => {
  if (!type) return 'Unknown';
  
  const actionMap = {
    'created': 'Created',
    'updated': 'Updated',
    'deleted': 'Deleted',
    'added': 'Added',
    'removed': 'Removed',
    'Removed': 'Removed',
    'question_added': 'Added',
    'question_updated': 'Updated',
    'question_removed': 'Deleted',
    'question_deleted': 'Deleted',
    'task_deleted': 'Deleted',
    'task_created': 'Created',
    'task_updated': 'Updated',
    'task_added': 'Added',
    'task_removed': 'Removed'
  };
  return actionMap[type] || type.charAt(0).toUpperCase() + type.slice(1);
};

// Get action color based on type - return actual color values
const getActionColor = (type) => {
  if (!type) return '#6b7280'; // gray-600
  
  const colorMap = {
    'created': '#16a34a', // green-600
    'updated': '#FFAB18', // orange-500
    'deleted': '#dc2626', // red-600
    'added': '#FFAB18', // orange-500
    'removed': '#dc2626', // red-600
    'Removed': '#dc2626', // red-600
    'question_deleted': '#dc2626', // red-600
    'question_added': '#FFAB18', // orange-500
    'question_updated': '#FFAB18', // orange-500
    'question_removed': '#dc2626', // red-600
    'task_deleted': '#dc2626', // red-600
    'task_created': '#16a34a', // green-600
    'task_updated': '#FFAB18', // orange-500
    'task_added': '#FFAB18', // orange-500
    'task_removed': '#dc2626' // red-600
  };
  return colorMap[type] || '#6b7280'; // gray-600
};

// Attempt to extract the audit events array from various API response shapes
const extractAuditEvents = (payload) => {
  if (!payload) return [];

  const candidates = [
    payload,
    payload?.data,
    payload?.data?.data,
    payload?.results,
    payload?.items,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate;
    }
  }

  return [];
};

// Sort events: newest first (descending), but "created" events always at the bottom
const sortEvents = (events) => {
  if (!events || events.length === 0) return [];
  
  // Separate created events (including task_created) from other events
  const createdEvents = events.filter(event => {
    const type = event.originalType?.toLowerCase() || '';
    return type === 'created' || type === 'task_created';
  });
  const otherEvents = events.filter(event => {
    const type = event.originalType?.toLowerCase() || '';
    return type !== 'created' && type !== 'task_created';
  });
  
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

const AuditTrailModal = ({ isOpen, onClose, auditEvents, loading = false, maintext = "bank", subtext = "record" }) => {
  if (!isOpen) return null;

  const apiData = React.useMemo(() => {
    const events = extractAuditEvents(auditEvents);
    console.log('AuditTrailModal - auditEvents:', auditEvents);
    console.log('AuditTrailModal - extracted events:', events);
    console.log('AuditTrailModal - isOpen:', isOpen);
    return events;
  }, [auditEvents, isOpen]);

  // Transform API data to match component expectations
  const transformApiData = (apiEvents) => {
    if (!apiEvents || !Array.isArray(apiEvents)) {
      console.log('transformApiData - No valid API events:', apiEvents);
      return [];
    }
    
    console.log('transformApiData - Processing events:', apiEvents);
    console.log('transformApiData - Events length:', apiEvents.length);
    
    // Handle nested arrays - flatten if needed
    let eventsToProcess = apiEvents;
    if (apiEvents.length === 1 && Array.isArray(apiEvents[0])) {
      console.log('transformApiData - Detected nested array, flattening...');
      eventsToProcess = apiEvents[0];
    }
    
    console.log('transformApiData - Events to process:', eventsToProcess);
    console.log('transformApiData - Events to process length:', eventsToProcess.length);
    
    return eventsToProcess.map((event, index) => {
      const normalizedType = event?.type?.toLowerCase() || '';
      const taskCustomId = event?.task_custom_id ?? event?.task?.custom_id ?? null;
      const tasklistCustomId = event?.tasklist_custom_id ?? event?.tasklist?.custom_id ?? null;
      const questionCustomId = event?.question_custom_id ?? event?.question?.custom_id ?? null;
      const isTaskEvent = taskCustomId !== null || (event?.task_id !== undefined && event?.task_id !== null);
      const isTaskListEvent = tasklistCustomId !== null || (event?.tasklist_id !== undefined && event?.tasklist_id !== null);

      // Determine context-specific text based on event type and ID
      const getContextText = (type, id) => {
        if (isTaskListEvent) {
          return 'OJT tasklist';
        }

        if (isTaskEvent || normalizedType.includes('task_')) {
          return 'task';
        }

        const typeLower = type?.toLowerCase() || '';
        
        // Check if this is a question bank creation first (before checking question_id)
        if (
          typeLower === 'created' &&
          event.description &&
          event.description.toLowerCase().includes('question bank created') &&
          !event.question_id
        ) {
          return 'bank';
        }
        
        // Check if this is a question operation
        if (
          typeLower.includes('question_') ||
          questionCustomId !== null ||
          (event.question_id && event.question_id !== null)
        ) {
          return 'question';
        }
        
        // Check if this is a created type without question_id
        if (typeLower === 'created') {
          return maintext;
        }
        
        return subtext !== undefined ? subtext : 'record';
      };

      const eventId = event.question_id ? `${event.question_id}` : "";
      
      // Get the formatted action first
      const formattedAction = formatActionType(event.type);
      
      // Test with hardcoded colors to debug - check the formatted action
      let testColor = '#2563eb'; // blue default
      
      if (formattedAction === 'Created') {
        testColor = '#00847E'; // teal green for created actions
      } else if (formattedAction === 'Deleted' || formattedAction === 'Removed') {
        testColor = '#FF0000'; // bright red for deleted actions
      } else if (formattedAction === 'Updated') {
        testColor = '#FFAB18'; // orange
      } else if (formattedAction === 'Added') {
        testColor = '#FFAB18'; // orange for added actions
      }

      const idPriorityMap = [
        {
          label: 'Task',
          value: taskCustomId ?? event?.task_id ?? null,
          shouldUse: isTaskEvent
        },
        {
          label: 'OJT Tasklist',
          value: tasklistCustomId ?? event?.tasklist_id ?? null,
          shouldUse: isTaskListEvent
        },
        {
          label: 'Question',
          value: questionCustomId ?? event?.question_id ?? null,
          shouldUse:
            questionCustomId !== null ||
            (event?.question_id !== undefined && event?.question_id !== null)
        },
        {
          label: 'Record',
          value: event?.custom_id ?? eventId,
          shouldUse: event?.custom_id !== undefined && event?.custom_id !== null
        }
      ];

      const idInfo = idPriorityMap.find((entry) => entry.shouldUse && entry.value !== undefined && entry.value !== null);
      const displayId = idInfo?.value ?? null;
      const displayIdLabel = idInfo?.label ?? null;
      const actionRequiresId = [
        'created',
        'updated',
        'deleted',
        'task_added',
        'task_removed',
        'task_created',
        'task_deleted',
        'task_updated'
      ];
      const shouldShowId = actionRequiresId.includes(normalizedType);

      return {
        id: eventId, // Use question_id if available
        custom_id: event.custom_id,
        date: formatDate(event.date),
        originalDate: event.date, // Keep original date for sorting
        originalType: event.type, // Keep original type for sorting
        userId: `User ${event.user?.custom_id || event.user?.id || String(event.user?.id || event.userId || "").padStart(4, "0")}`,
        userName: event.user?.username || 'Unknown User',
        action: formattedAction,
        actionColor: testColor, // Use hardcoded color for testing
        description: event.description || null,
        questionId: event.question_id || null,
        contextText: getContextText(event.type, eventId),
        type: event.type, // Add original type for debugging
        taskId: event?.task_id ?? null,
        tasklistId: event?.tasklist_id ?? null,
        taskCustomId,
        tasklistCustomId,
        displayId,
        displayIdLabel,
        showId: shouldShowId && displayId !== null
      };
    });
  };

  // Transform the API data for display
  const events = React.useMemo(() => {
    const transformed = transformApiData(apiData);
    const sorted = sortEvents(transformed);
    console.log('Final events to render:', sorted);
    console.log('Events length:', sorted.length);
    console.log('First event context:', sorted[0]?.contextText);
    console.log('First event action color:', sorted[0]?.actionColor);
    return sorted;
  }, [apiData]);

  return (
    <div className="fixed inset-0  flex items-center justify-center z-50" style={{zIndex: 9999}}>
     <div className="bg-black bg-opacity-20 absolute w-full h-full z-0" style={{opacity: 0.6}}></div>
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full z-10 mx-4 max-h-[80vh] overflow-hidden">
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
                <p className="mt-4 text-gray-600">Loading audit trail data...</p>
              </div>
            </div>
          ) : events.length === 0 ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <i className="fas fa-history text-gray-400 text-4xl mb-4"></i>
                <p className="text-gray-600">No audit trail data available</p>
              </div>
            </div>
          ) : (
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-20 top-0 bottom-0 w-0.5 bg-gray-300 ml-2"></div>
              
              {/* Timeline items */}
              <div className="space-y-8">
                {events.map((event, index) => (
                  <div key={index} className="relative flex items-start">
                    {/* Date on left side */}
                    <div className="absolute left-0 w-16 text-right mr-4">
                      <span className="text-sm font-medium text-gray-600">
                        {event.date ? (() => {
                          try {
                            const tempDate = event.date.split('T')[0];
                            return tempDate;
                            // const date = new Date(event.date);
                            // if (isNaN(date.getTime())) {
                            //   return "Invalid Date";
                            // }
                            // return date.toLocaleDateString('en-US', {
                            //   month: 'short',
                            //   day: 'numeric',
                            //   year: 'numeric'
                            // });
                          } catch (error) {
                            console.warn('Error parsing date:', event.date, error);
                            return "Invalid Date";
                          }
                        })() : "Unknown Date"}
                      </span>
                    </div>
                    
                    {/* Timeline dot */}
                    <div className="absolute left-20 ml-2 w-3 h-3 bg-teal-500 rounded-full border-2 border-white shadow-sm z-10 transform -translate-x-1/2"></div>
                    {/* Content with ID */}
                    <div className="ml-28 flex-1">
                      <div className="flex items-center gap-4 mb-2">
                        <span className="text-sm font-medium" style={{color:"#3685C0"}}>
                          {event.custom_id
                            ? event.custom_id
                            : event.displayId && event.displayIdLabel
                              ? ` ${event.displayId}`
                              : event.taskCustomId ?? event.tasklistCustomId ?? event.taskId ?? event.tasklistId ?? 'N/A'}
                        </span>
                      </div>
                      
                      <div className="bg-blue-50 rounded-lg px-4 py-3 inline-block">
                        <span className="text-sm text-gray-800">
                          {event.userId} {event.userName}{" "}
                          <span 
                            className="font-semibold"
                            style={{ 
                              color: event.actionColor,
                              fontWeight: 'bold',
                              fontSize: '14px'
                            }}
                          >
                            {event.action}
                          </span>{" "}
                          this {event.contextText}
                          {/* {event.showId && event.displayIdLabel && (
                            <> ({event.displayIdLabel}: {event.displayId})</>
                          )} */}
                          .
                        </span>
                        {/* {event.description && (
                          <div className="mt-2 text-xs text-gray-600 bg-white rounded p-2 border">
                            <div dangerouslySetInnerHTML={{ __html: event.description }} />
                          </div>
                        )} */}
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

export default AuditTrailModal;

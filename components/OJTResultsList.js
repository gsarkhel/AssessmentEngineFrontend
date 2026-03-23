"use client";

export default function OJTResultsList({ results, onItemClick }) {
  const resultsArray = Array.isArray(results) ? results : [];

  // Dummy data for demonstration when no real data is available
  const dummyData = [
    { id: "OJT-001", custom_id: "OJT-001", name: "New Employee Onboarding", title: "New Employee Onboarding", slug: "ojt-001" },
    { id: "OJT-002", custom_id: "OJT-002", name: "Equipment Operation Training", title: "Equipment Operation Training", slug: "ojt-002" },
    { id: "OJT-003", custom_id: "OJT-003", name: "Quality Control Procedures", title: "Quality Control Procedures", slug: "ojt-003" },
    { id: "OJT-004", custom_id: "OJT-004", name: "Safety Protocol Training", title: "Safety Protocol Training", slug: "ojt-004" },
    { id: "OJT-005", custom_id: "OJT-005", name: "Customer Interaction Skills", title: "Customer Interaction Skills", slug: "ojt-005" }
  ];

  // Use dummy data if no results available
  const displayResults = resultsArray.length > 0 ? resultsArray : [];
  const isDummyData = resultsArray.length === 0;

  return (
    <div className="space-y-4">
      {/* Dummy Data Notice */}
    
      
      {displayResults.map((item, index) => {
        // Extract display information from the item
        // For ID: prioritize actual ID fields from the API response
        const itemId = item.custom_id || item.id || item.originalId || item.slug;
        
        // For title/name: prioritize name/title fields, fallback to label, then value
        const itemName = item.name || item.title || item.label || item.description || 'Untitled OJT Task List';
        
        // Use the actual ID if available, otherwise show a message
        let displayId = itemId;
        let displayName = itemName;
        
        // If we don't have an actual ID, show a placeholder
        if (!itemId) {
          displayId = 'No ID';
        }
        
        return (
          <div 
            key={displayId}
            className="bg-white rounded-lg shadow-lg p-4 flex items-center justify-between cursor-pointer hover:shadow-xl transition-shadow"
            onClick={() => onItemClick && onItemClick(item)}
          >
            <div className="flex items-center space-x-4 flex-1">
              <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium">
                {displayId}
              </span>
              <div className="flex-1 min-w-0">
                <div
                  className="text-gray-800 font-medium truncate"
                  title={displayName}
                >
                  {displayName}
                </div>
              </div>
            </div>
            <button 
              className="text-blue-600 hover:text-blue-800 ml-4"
              title="View OJT details"
              onClick={(e) => {
                e.stopPropagation();
                onItemClick && onItemClick(item);
              }}
            >
              <i className="fas fa-chevron-right"></i>
            </button>
          </div>
        );
      })}
    </div>
  );
}

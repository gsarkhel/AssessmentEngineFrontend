export default function AssessmentResultsList({ results, onItemClick }) {
  const resultsArray = Array.isArray(results) ? results : [];
  
  // Dummy data for demonstration when no real data is available
  const dummyData = [
    { id: "ASSESS-001", custom_id: "ASSESS-001", name: "JavaScript Fundamentals Assessment", title: "JavaScript Fundamentals Assessment" },
    { id: "ASSESS-002", custom_id: "ASSESS-002", name: "React Advanced Concepts", title: "React Advanced Concepts" },
    { id: "ASSESS-003", custom_id: "ASSESS-003", name: "Node.js Backend Development", title: "Node.js Backend Development" },
    { id: "ASSESS-004", custom_id: "ASSESS-004", name: "Database Design Principles", title: "Database Design Principles" },
    { id: "ASSESS-005", custom_id: "ASSESS-005", name: "System Architecture Patterns", title: "System Architecture Patterns" }
  ];

  // Use dummy data if no results available
  const displayResults = resultsArray.length > 0 ? resultsArray : [];
  const isDummyData = resultsArray.length === 0;
  const hasResults = displayResults.length > 0;

  if (!hasResults) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-6 text-center text-gray-600">
        No assessment results match the selected filters.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Dummy Data Notice */}
      {/* {isDummyData && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-4 rounded">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-yellow-700 font-medium">
                <strong>Note:</strong> This is dummy data. No actual assessments were found for the selected filters.
              </p>
            </div>
          </div>
        </div>
      )} */}
      
      {displayResults.map((item, index) => {
        // Extract display information from the item
        const itemId = item.custom_id || item.id ;
        const itemName = item.name || item.title ;
        const itemTags = item.tags;
        
        // Format tags for display
        let displayTags = '';
        if (itemTags) {
          if (typeof itemTags === 'string') {
            displayTags = itemTags;
          } else if (Array.isArray(itemTags)) {
            displayTags = itemTags.map(tag => 
              typeof tag === 'string' ? tag : tag.name || tag
            ).join(', ');
          }
        }
        
        return (
          <div 
            key={itemId}
            className="bg-white rounded-lg shadow-lg p-4 flex items-center justify-between cursor-pointer hover:shadow-xl transition-shadow"
            onClick={() => onItemClick(item)}
          >
            <div className="flex flex-wrap items-center space-x-4 flex-1">
              <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium">
                {itemId}
              </span>
              <div className="flex-1 min-w-0">
                <div 
                  className="text-gray-800 font-medium mb-1 truncate"
                  title={itemName}
                >
                  {itemName}
                </div>
                {/* {displayTags && (
                  <div className="text-sm text-gray-600">
                    <span className="font-medium">Tags:</span> {displayTags}
                  </div>
                )} */}
              </div>
            </div>
            <button 
              className="text-blue-600 hover:text-blue-800 ml-4"
              title="View assessment details"
              onClick={(e) => {
                e.stopPropagation();
                onItemClick(item);
              }}
            >
              {/* <i className="fas fa-chevron-right"></i> */}
              <i className="fas fa-arrow-right"></i>

            </button>
          </div>
        );
      })}
    </div>
  );
}

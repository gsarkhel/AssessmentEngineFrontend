"use client";

export default function LearnerResultsList({ results, onItemClick }) {
  // Dummy data for demonstration when no real data is available
  const dummyData = [
    { id: "LEARN-001", studentId: "LEARN-001", name: "John Doe" },
    { id: "LEARN-002", studentId: "LEARN-002", name: "Jane Smith" },
    { id: "LEARN-003", studentId: "LEARN-003", name: "Robert Johnson" },
    { id: "LEARN-004", studentId: "LEARN-004", name: "Emily Williams" },
    { id: "LEARN-005", studentId: "LEARN-005", name: "Michael Brown" }
  ];

  // Use dummy data if no results available
  const displayResults = (results && results.length > 0) ? results : dummyData;
  const isDummyData = !results || results.length === 0;

  return (
    <div className="space-y-4">
      {/* Dummy Data Notice */}
      {isDummyData && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-4 rounded">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-yellow-700 font-medium">
                <strong>Note:</strong> This is dummy data. No actual learners were found for the selected filters.
              </p>
            </div>
          </div>
        </div>
      )}
      
      {displayResults.map((item, index) => (
        <div
          key={item.id || `learner-item-${index}`}
          onClick={() => onItemClick && onItemClick(item)}
          className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md hover:border-blue-300 transition-all duration-200 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium flex-shrink-0">
                {item.studentId || item.custom_id || item.id}
              </span>
              <h3 
                className="text-lg font-semibold text-gray-800 truncate"
                title={item.name}
              >
                {item.name}
              </h3>
            </div>
            
            <div 
              className="ml-4 flex-shrink-0 cursor-pointer"
              title="View learner details"
              onClick={(e) => {
                e.stopPropagation();
                onItemClick && onItemClick(item);
              }}
            >
              <svg
                className="h-5 w-5 text-blue-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

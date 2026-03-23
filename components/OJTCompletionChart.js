"use client";

export default function OJTCompletionChart({ completed, incomplete, chartData }) {
  // Use chartData if available, otherwise fall back to completed/incomplete props
  let completedValue, incompleteValue, completedPercentage, incompletePercentage;
  
  if (chartData && chartData.length > 0) {
    // Extract values from chartData array
    const completedData = chartData.find(item => item.label === 'Completed Tasks');
    const incompleteData = chartData.find(item => item.label === 'Incomplete Tasks');
    
    completedValue = completedData?.value || 0;
    incompleteValue = incompleteData?.value || 0;
    completedPercentage = completedData?.percentage || 0;
    incompletePercentage = incompleteData?.percentage || 0;
  } else {
    // Fallback to props
    completedValue = completed || 0;
    incompleteValue = incomplete || 0;
    const total = completedValue + incompleteValue;
    completedPercentage = total > 0 ? (completedValue / total) * 100 : 0;
    incompletePercentage = total > 0 ? (incompleteValue / total) * 100 : 0;
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-6">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">Overall Task List Completion Rate</h3>
      
      <div className="flex items-center justify-center mb-4">
        <div className="relative w-48 h-48">
          <svg className="w-48 h-48 transform -rotate-90" viewBox="0 0 100 100">
            {/* Background circle */}
            <circle
              cx="50"
              cy="50"
              r="35"
              fill="none"
              stroke="#e5e7eb"
              strokeWidth="20"
            />
            {/* Completed segment */}
            <circle
              cx="50"
              cy="50"
              r="35"
              fill="none"
              stroke="#10b981"
              strokeWidth="20"
              strokeDasharray={`${completedPercentage * 2.2} ${100 * 2.2}`}
              strokeDashoffset="0"
              className="transition-all duration-1000 ease-in-out"
            />
            {/* Incomplete segment */}
            <circle
              cx="50"
              cy="50"
              r="35"
              fill="none"
              stroke="#ef4444"
              strokeWidth="20"
              strokeDasharray={`${incompletePercentage * 2.2} ${100 * 2.2}`}
              strokeDashoffset={`-${completedPercentage * 2.2}`}
              className="transition-all duration-1000 ease-in-out"
            />
          </svg>
          {/* Center text */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-800">
                {Math.round(completedPercentage)}%
              </div>
              <div className="text-xs text-gray-500">Complete</div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Legend */}
      <div className="flex justify-center space-x-6">
        <div className="flex items-center">
          <div className="w-3 h-3 bg-green-500 rounded-full mr-2"></div>
          <span className="text-sm text-gray-600">
            Completed Tasks ({completedValue})
          </span>
        </div>
        <div className="flex items-center">
          <div className="w-3 h-3 bg-red-500 rounded-full mr-2"></div>
          <span className="text-sm text-gray-600">
            Incomplete Tasks ({incompleteValue})
          </span>
        </div>
      </div>
    </div>
  );
}

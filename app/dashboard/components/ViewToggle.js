import React from "react";

export default function ViewToggle({ listView, setListView }) {
  return (
    <div className="flex overflow-hidden w-max shadow">
      {/* List View Button - Active */}
      <button 
        className={`cursor-pointer px-4 py-2 flex items-center justify-center ${listView ? "bg-[#3884bc] text-white" : "bg-[#D9D9D9] text-gray-500"} rounded-tl-sm rounded-bl-sm relative group`} 
        onClick={() => setListView(true)}
        title="List View"
      >
        <i className="fas fa-list"></i>
        {/* Tooltip */}
        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10">
          List View
        </div>
      </button>

      <button 
        className={`cursor-pointer px-4 py-2 flex items-center justify-center ${!listView ? "bg-[#3884bc] text-white" : "bg-[#D9D9D9] text-gray-500"} rounded-tr-sm rounded-br-sm relative group`} 
        onClick={() => setListView(false)}
        title="Grid View"
      >
        <i className="fas fa-th"></i>
        {/* Tooltip */}
        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10">
          Grid View
        </div>
      </button>
    </div>
  );
}

import React from "react";

export default function InfoCardSkeleton() {
  return (
    <div className="list_dashboard_block animate-pulse">
     
      <div className="ldb_heading h-5 bg-gray-200 rounded w-1/8"></div>

      <div className="ldb_block_inner grid grid-cols-3 md:grid-cols-3 xl:grid-cols-3 gap-2 mt-6">
        <div className="ldb_block_inner_block">
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          <div className="ldb_block_inner_main h-4 mt-1 bg-gray-200 rounded w-full"></div>
        </div>
        <div className="ldb_block_inner_block">
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          <div className="ldb_block_inner_main h-4 mt-1 bg-gray-200 rounded w-full"></div>
        </div>
        <div className="ldb_block_inner_block">
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          <div className="ldb_block_inner_main h-4 mt-1 bg-gray-200 rounded w-full"></div>
        </div>
      </div>
      <div className="h-10 mt-1 bg-gray-300 rounded-2xl w-full"></div>
    </div>
  );
}

"use client";
import React from "react";
import OJTTaskPreview from "./OJTTaskPreview";

const OJTImportPreviewModal = ({ 
  isOpen, 
  onClose, 
  onConfirmImport, 
  tasks = [], 
  isImporting = false,
  previewData = null 
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-2 sm:p-4" style={{ zIndex: 9999 }}>
      <div className="bg-white rounded-lg flex flex-col max-h-[90vh] overflow-hidden w-full max-w-6xl">
        {/* Fixed Header */}
        <div
          className="bg-white border-b border-gray-200"
          style={{
            position: "sticky",
            top: 0,
            zIndex: 1000,
            paddingTop: "1rem",
            paddingBottom: "1rem",
          }}
        >
          <div className="flex justify-between items-center px-4 sm:px-6 relative">
            <div className="flex-1 min-w-0 pr-12">
              <h2 className="text-lg sm:text-xl font-semibold truncate" style={{ lineHeight: "1.5" }}>
                Import Preview ({tasks.length} tasks)
              </h2>
              {previewData && (
                <div className="text-xs sm:text-sm text-gray-600 mt-1 flex flex-wrap gap-2 items-center" style={{ lineHeight: "1.5" }}>
                  {previewData.summary && (
                    <>
                      {previewData.summary.total_tasks !== undefined && (
                        <span className="font-medium">Total: {previewData.summary.total_tasks}</span>
                      )}
                      {previewData.summary.valid_tasks !== undefined && (
                        <span className="text-green-600 font-medium">{previewData.summary.valid_tasks} valid</span>
                      )}
                      {previewData.summary.invalid_tasks > 0 && (
                        <span className="text-red-600 font-medium">{previewData.summary.invalid_tasks} invalid</span>
                      )}
                      {/* {previewData.summary.languages && Object.keys(previewData.summary.languages).length > 0 && (
                        <span className="text-blue-600">
                          Languages: {Object.keys(previewData.summary.languages).join(", ")}
                        </span>
                      )} */}
                    </>
                  )}
                </div>
              )}
            </div>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700 text-2xl absolute right-4 sm:right-6"
              style={{
                zIndex: 1001,
                top: "50%",
                transform: "translateY(-50%)",
              }}
            >
              <i className="fas fa-times"></i>
            </button>
          </div>
        </div>

        {/* Scrollable Tasks Preview */}
        <div className="flex-1 overflow-y-auto p-6 min-h-0">
          {tasks.length === 0 ? (
            <div className="text-center text-gray-500 py-8">
              <i className="fas fa-tasks text-4xl mb-4"></i>
              <p>No tasks to preview</p>
            </div>
          ) : (
            <OJTTaskPreview tasks={tasks} onClose={onClose} hideHeader={true} />
          )}
        </div>

      </div>
    </div>
  );
};

export default OJTImportPreviewModal;


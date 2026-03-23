import React, { useState, useMemo } from "react";
import TableRowLoading from "../user-management/components/TableRowLoading";
import { stripTags } from "@/app/utils/utils";
import { useRouter } from "next/navigation";

export const TABLE_PAGE_SIZE_OPTIONS = [100, 200, 500, 1000];

export default function TableWithFilters({
  columns,
  selectedRowIds = [],
  data,
  onCheckboxChenge,
  isCheckBox = true,
  headingClass = "",
  pageSize = 100,
  customPagination = false,
  canSelectRow = null,
  enableSearch = false,
  searchPlaceholder = "Search...",
  footerContent = null,
  totalItems = 0
}) {
  const router = useRouter();
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(pageSize);
  const [searchTerm, setSearchTerm] = useState("");
  const minPageNum = 100;
  // Ensure data is always an array for all calculations
  const dataArray = useMemo(() => Array.isArray(data) ? data : [], [data]);
  // console.log("customPagination---- ", customPagination);
  // Helper function to extract text from React elements recursively
  const extractTextFromReactElement = (element) => {
    if (typeof element === 'string' || typeof element === 'number') {
      return String(element);
    }
    if (!element || typeof element !== 'object') {
      return '';
    }
    
    // Handle React elements
    if (element.props) {
      // Check for title or data-title attributes first (common in custom cells)
      if (element.props.title) {
        return String(element.props.title);
      }
      if (element.props['data-title']) {
        return String(element.props['data-title']);
      }
      
      // Recursively extract from children
      if (element.props.children) {
        if (Array.isArray(element.props.children)) {
          return element.props.children.map(child => extractTextFromReactElement(child)).join(' ');
        }
        return extractTextFromReactElement(element.props.children);
      }
    }
    
    // Fallback: try to stringify the object
    return String(element);
  };

  // Filter data based on search term
  const filteredData = useMemo(() => {
    if (!enableSearch || !searchTerm.trim()) {
      return dataArray;
    }

    const searchLower = searchTerm.toLowerCase().trim();
    return dataArray.filter((row) => {
      // Search across all columns
      return columns.some((col) => {
        // First, try to search the rendered cell if it exists
        if (col.renderCell) {
          try {
            const cellValue = col.renderCell(row, 0);
            const textContent = extractTextFromReactElement(cellValue);
            if (textContent.toLowerCase().includes(searchLower)) {
              return true;
            }
          } catch (error) {
            // If renderCell fails, continue to search raw data
            console.warn('Error rendering cell for search:', error);
          }
        }
        
        // Also search the raw data value if available
        if (col.value) {
          const cellValue = row[col.value];
          if (cellValue !== null && cellValue !== undefined) {
            if (String(cellValue).toLowerCase().includes(searchLower)) {
              return true;
            }
          }
        }
        
        return false;
      });
    });
  }, [dataArray, searchTerm, columns, enableSearch]);

  const displayData = enableSearch ? filteredData : dataArray;

  // Calculate pagination based on filtered data
  // If customPagination is true, use all data (server-side pagination)
  // Otherwise, use client-side pagination
  const paginatedData = useMemo(() => {
    if (customPagination) {
      // When using custom pagination, display all data (pagination is handled server-side)
      return displayData;
    }
    // Client-side pagination
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return displayData.slice(startIndex, endIndex);
  }, [displayData, currentPage, itemsPerPage, customPagination]);

  const totalPages = Math.ceil((displayData.length || 0) / itemsPerPage);
  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, displayData.length || 0);

  // Reset to first page when data or search term changes
  React.useEffect(() => {
    setCurrentPage(1);
  }, [displayData.length, searchTerm, enableSearch]);

  // Helper to get selected rows from IDs (using tempId for selection)
  const getSelectedRows = () => dataArray.filter(row => selectedRowIds.includes(row.tempId || row.id));

  const handleRowSelector = (row) => {
    // Check if row can be selected
    if (canSelectRow && !canSelectRow(row)) {
      return;
    }
    
    const rowId = row.tempId || row.id; // Use tempId if available, fallback to id
    const exists = selectedRowIds.includes(rowId);
    let updated;
    if (exists) {
      updated = selectedRowIds.filter(id => id !== rowId);
    } else {
      updated = [...selectedRowIds, rowId];
    }
    // Return full row objects for the selected IDs, filtering out non-selectable rows
    const selectedRows = dataArray.filter(row => {
      const rowId = row.tempId || row.id;
      return updated.includes(rowId) && (!canSelectRow || canSelectRow(row));
    });
    onCheckboxChenge && onCheckboxChenge(selectedRows);
  };

  const handleSelectAll = (e) => {
    const { checked } = e.target;
    if (checked) {
      // Only select rows that can be selected
      const selectableRows = paginatedData.filter(row => !canSelectRow || canSelectRow(row));
      const updated = selectableRows.map(row => row.tempId || row.id);
      const selectedRows = dataArray.filter(row => {
        const rowId = row.tempId || row.id;
        return updated.includes(rowId) && (!canSelectRow || canSelectRow(row));
      });
      onCheckboxChenge && onCheckboxChenge(selectedRows);
    } else {
      onCheckboxChenge && onCheckboxChenge([]);
    }
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const handlePageSizeChange = (e) => {
    const newPageSize = parseInt(e.target.value);
    setItemsPerPage(newPageSize);
    setCurrentPage(1); // Reset to first page when changing page size
  };

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1); // Reset to first page when searching
  };

  return (
    <div className="box_gen p-4">
      {/* Search Input */}
      {enableSearch && (
        <div className="mb-4">
          <div className="flex justify-end">
            <div className="relative">
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={searchTerm}
                onChange={handleSearchChange}
                className="border border-gray-300 rounded-md px-3 py-2 pl-10 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                // style={{ width: '200px' }}
              />
              <svg
                className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              {searchTerm && (
                <button
                  onClick={() => {
                    setSearchTerm("");
                    setCurrentPage(1);
                  }}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  title="Clear search"
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              )}
            </div>
          </div>
          {searchTerm && (
            <div className="flex justify-end mt-2">
              <p className="text-xs text-gray-500">
                Found {filteredData.length} result{filteredData.length !== 1 ? "s" : ""}
              </p>
            </div>
          )}
        </div>
      )}
      <div className="user_table_block">
        <div id="no-more-tables">
          <table className="user_table w-full" style={{ tableLayout: 'fixed', width: '100%' }}>
            <thead>
              <tr>
                {isCheckBox && (
                  <th className={`!w-[60px] !min-w-[60px] !max-w-[60px] !text-center`}>
                    <input 
                      onChange={handleSelectAll} 
                      checked={
                        (() => {
                          const selectableRows = canSelectRow 
                            ? paginatedData.filter(row => canSelectRow(row))
                            : paginatedData;
                          return selectableRows.length > 0 && selectedRowIds?.length === selectableRows.length &&
                            selectableRows.every(row => selectedRowIds.includes(row.tempId || row.id));
                        })()
                      } 
                      type="checkbox" 
                      id="selectAll" 
                      className="cursor-pointer" 
                    />
                  </th>
                )}
                {columns?.map((column, ind) => {
                  return (
                    <th style={{ width: `${column?.width}%` }} className={`!text-[#959595] ${column?.headingClass}`} key={column.label + ind}>
                      {stripTags(column?.label)}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {paginatedData?.length > 0
                ? paginatedData?.map((row, index) => {
                    const rowId = row.tempId || row.id;
                    const isChecked = selectedRowIds.includes(rowId);
                    return (
                      <tr key={rowId || index + Math.random()}>
                        {isCheckBox && (() => {
                          const canSelect = !canSelectRow || canSelectRow(row);
                          return (
                            <td className="!w-[60px] !min-w-[60px] !max-w-[60px] !text-center">
                              <label className="flex items-center justify-center">
                                <input
                                  onChange={() => {
                                    handleRowSelector(row);
                                  }}
                                  checked={isChecked}
                                  disabled={!canSelect}
                                  type="checkbox"
                                  id="selectAll"
                                  className={canSelect ? "cursor-pointer" : "cursor-not-allowed opacity-50"}
                                  title={!canSelect ? "You don't have permission to select" : ""}
                                />
                              </label>
                            </td>
                          );
                        })()}
                        {columns?.map((col, colindex) => {
                          const cellValue = col?.renderCell ? col.renderCell(row, index) : row[col.value] || "";
                          
                          // Get tooltip text from original row data (more reliable than extracting from React elements)
                          let cellText = '';
                          
                          if (row[col.value] !== undefined && row[col.value] !== null) {
                            const rawValue = row[col.value];
                            if (typeof rawValue === 'string') {
                              // Strip HTML tags if present
                              cellText = rawValue.replace(/<[^>]*>/g, '').trim();
                            } else if (typeof rawValue === 'number' || typeof rawValue === 'boolean') {
                              cellText = String(rawValue);
                            } else if (typeof rawValue === 'object') {
                              // For objects like correctResponses: { count: 1, percentage: "100%" }
                              if (rawValue.count !== undefined && rawValue.percentage !== undefined) {
                                cellText = `${rawValue.count} (${rawValue.percentage})`;
                              } else if (rawValue.incorrectResponses) {
                                // Handle incorrectResponses object
                                if (rawValue.count !== undefined && rawValue.percentage !== undefined) {
                                  cellText = `${rawValue.count} (${rawValue.percentage})`;
                                }
                              } else {
                                // For other objects, try to get meaningful text
                                // Check if it's an array
                                if (Array.isArray(rawValue)) {
                                  cellText = rawValue.map(v => String(v)).join(', ').trim();
                                } else {
                                  // Try common properties that might contain text
                                  const textProps = ['name', 'label', 'title', 'text', 'value', 'id'];
                                  for (const prop of textProps) {
                                    if (rawValue[prop] !== undefined && rawValue[prop] !== null) {
                                      cellText = String(rawValue[prop]).trim();
                                      break;
                                    }
                                  }
                                  // If no text property found, stringify all values
                                  if (!cellText) {
                                    cellText = Object.values(rawValue)
                                      .filter(v => v !== null && v !== undefined && typeof v !== 'object')
                                      .map(v => String(v))
                                      .join(' ')
                                      .trim();
                                  }
                                }
                              }
                            } else {
                              cellText = String(rawValue).trim();
                            }
                          }
                          
                          // If still no text and we have a renderCell, try to extract from the rendered element
                          if (!cellText && col?.renderCell && cellValue) {
                            // Helper to extract text from React element
                            const extractFromElement = (element) => {
                              if (!element || typeof element !== 'object') return '';
                              if (element.props) {
                                // If children is a string or number, use it
                                if (typeof element.props.children === 'string') {
                                  return element.props.children.trim();
                                }
                                if (typeof element.props.children === 'number') {
                                  return String(element.props.children);
                                }
                                // If children is an array, join them
                                if (Array.isArray(element.props.children)) {
                                  return element.props.children
                                    .map(child => {
                                      if (typeof child === 'string') return child;
                                      if (typeof child === 'number') return String(child);
                                      return extractFromElement(child);
                                    })
                                    .filter(Boolean)
                                    .join(' ')
                                    .trim();
                                }
                                // Recurse for nested elements
                                if (element.props.children && typeof element.props.children === 'object') {
                                  return extractFromElement(element.props.children);
                                }
                              }
                              return '';
                            };
                            cellText = extractFromElement(cellValue);
                          }
                          
                          return (
                            <td
                              data-title={col?.label}
                              key={`${col?.label}-${index}-${colindex}`}
                              className="max-w-full whitespace-normal break-words text-sm sm:text-base md:truncate md:max-w-[200px] md:whitespace-nowrap md:overflow-hidden"
                              style={{ 
                                maxWidth: '100%',
                                wordBreak: 'break-word',
                                overflowWrap: 'break-word'
                              }}
                              title={cellText || col?.label || ''}
                            >
                              {cellValue}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                :
                <tr>
      <td colSpan={columns.length + (isCheckBox ? 1 : 0)} className="text-center py-4 text-gray-500">
        {enableSearch && searchTerm ? "No results found matching your search." : "No data found"}
      </td>
    </tr>}
            </tbody>

          </table>
        </div>
      </div>
                  {/* {displayData.length < pageSize && (
                    <span className="whitespace-nowrap">Showing {displayData.length || 0} entries</span>
                  )} */}
      {/* Pagination Controls - Only show if customPagination is false */}
      {(!customPagination ) && (
        <div className="flex flex-col sm:flex-row justify-between items-center mt-4 gap-4 w-full">
            <span className="whitespace-nowrap">
              Showing {startItem} to {endItem} of {displayData.length || 0} {displayData.length === 1 ? "entry" : "entries"}
            </span>
          <div className="flex items-center gap-2 text-sm text-gray-600 whitespace-nowrap flex-shrink-0">
            <select
              value={itemsPerPage}
              onChange={handlePageSizeChange}
              className="border border-gray-300 rounded px-2 py-1 text-sm cursor-pointer"
            >
              {TABLE_PAGE_SIZE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <span className="whitespace-nowrap">per page</span>
          </div>

          <div className="flex items-center gap-1 flex-wrap justify-center min-w-0">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="cursor-pointer px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 whitespace-nowrap"
            >
              Previous
            </button>
            {(() => {
              const maxVisible = 10; // Show max 7 page numbers
              const pages = [];
              const maxpageShow = 10
              
              if (totalPages <= maxVisible) {
                // Show all pages if total is less than max visible
                for (let i = 1; i <= totalPages; i++) {
                  pages.push(i);
                }
              } else {
                // Always show first page
                pages.push(1);
                
                if (currentPage <= (maxpageShow -1)) {
                  // Near the start: show 1, 2, 3, 4, 5, ..., last
                  for (let i = 2; i <= maxpageShow; i++) {
                    pages.push(i);
                  }
                  pages.push('ellipsis-end');
                  pages.push(totalPages);
                } else if (currentPage >= totalPages - (maxpageShow - 3)) {
                  // Near the end: show 1, ..., last-4, last-3, last-2, last-1, last
                  pages.push('ellipsis-start');
                  for (let i = totalPages - (maxpageShow - 1); i <= totalPages; i++) {
                    pages.push(i);
                  }
                } else {
                  // In the middle: show 1, ..., current-1, current, current+1, ..., last
                  pages.push('ellipsis-start');
                  for (let i = currentPage - 1; i <= currentPage + 1; i++) {
                    pages.push(i);
                  }
                  pages.push('ellipsis-end');
                  pages.push(totalPages);
                }
              }
              
              return pages.map((page, index) => {
                if (page === 'ellipsis-start' || page === 'ellipsis-end') {
                  return (
                    <span key={`ellipsis-${index}`} className="px-2 text-gray-500">
                      ...
                    </span>
                  );
                }
                
                return (
                  <button
                    key={page}
                    onClick={() => handlePageChange(page)}
                    className={`px-3 py-1 border rounded text-sm min-w-[36px] ${
                      currentPage === page
                        ? 'bg-[#3884BC] text-white border-[#3884BC]'
                        : 'border-gray-300 hover:bg-gray-50'
                    } cursor-pointer`}
                  >
                    {page}
                  </button>
                );
              });
            })()}
            
            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="cursor-pointer px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 whitespace-nowrap"
            >
              Next
            </button>
          </div>
        </div>
      ) }
      {customPagination && footerContent && (
        <div className="mt-6 pt-4 border-t border-gray-200 w-full overflow-hidden">
          {footerContent}
        </div>
      )}
    </div>
  );
}

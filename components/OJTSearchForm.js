"use client";

import { useState, useEffect } from "react";
import DropDownList from "./DropDownList";
import MultiSelectDropdown from "./MultiSelectDropdown";
import InputBox from "./InputBox";
import Button from "./Button";

export default function OJTSearchForm({ 
  filters, 
  filterOptions, 
  onSearchTypeChange, 
  onSelectFilterChange,
  onSearch 
}) {
  const [localFilters, setLocalFilters] = useState({
    searchType: filters.searchType || "",
    selectFilter: Array.isArray(filters.selectFilter) ? filters.selectFilter : [],
    startDate: filters.startDate || "",
    endDate: filters.endDate || ""
  });
  const [validationError, setValidationError] = useState("");

  // Update local filters when props change
  useEffect(() => {
    const safeFilters = {
      searchType: filters.searchType || "",
      selectFilter: Array.isArray(filters.selectFilter) ? filters.selectFilter : [],
      startDate: filters.startDate || "",
      endDate: filters.endDate || ""
    };
    console.log("=== OJT FORM: Syncing filters from props ===", safeFilters);
    setLocalFilters(safeFilters);
  }, [filters]);

  const handleSearchTypeChange = (searchType) => {
    console.log('=== OJT SEARCH TYPE CHANGED ===');
    console.log('Search type changed in OJT form:', searchType);
    const newFilters = { ...localFilters, searchType, selectFilter: [] };
    setLocalFilters(newFilters);
    onSearchTypeChange(searchType);
  };

  const handleSelectFilterChange = (selectedTags) => {
    console.log('=== OJT SELECT FILTER CHANGED ===');
    console.log('Selected tags changed in OJT form:', selectedTags);
    console.log('Selected tags type:', typeof selectedTags);
    console.log('Selected tags is array:', Array.isArray(selectedTags));
    
    // Store the selected values for API calls
    const processedTags = selectedTags.map(tag => {
      console.log('Processing tag:', tag, 'Type:', typeof tag);
      if (typeof tag === 'object') {
        return tag.value || tag.id || tag;
      }
      return tag;
    });
    
    console.log('Processed tags for API:', processedTags);
    const newFilters = { ...localFilters, selectFilter: processedTags };
    setLocalFilters(newFilters);
    
    // Call the parent's onSelectFilterChange callback
    if (onSelectFilterChange) {
      console.log('=== CALLING PARENT OJT SELECT FILTER CHANGE ===');
      console.log('Calling parent callback with:', processedTags);
      onSelectFilterChange(processedTags);
    }
  };

  const handleDateChange = (field, value) => {
    console.log('=== OJT DATE CHANGED ===');
    console.log('Date field:', field, 'Value:', value);
    setValidationError("");
    
    setLocalFilters(prev => {
      // Store previous valid value to restore if new value is invalid
      const prevValue = prev[field];
      const newFilters = { ...prev, [field]: value };

      // If Start Date is changed
      if (field === 'startDate') {
        // If start date is cleared, also clear end date
        if (!value || value === '') {
          newFilters.endDate = "";
        } else {
          // Validate date is complete
          if (!isCompleteDate(value)) {
            // If incomplete but was previously valid, keep previous value
            if (prevValue && isCompleteDate(prevValue)) {
              newFilters.startDate = prevValue;
            } else {
              setValidationError("Start Date must be a complete date (YYYY-MM-DD).");
            }
          } else {
            // Check if start date is greater than today
            const startDate = new Date(value);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            startDate.setHours(0, 0, 0, 0);
            if (startDate > today) {
              const todayStr = getTodayDate();
              setValidationError(`Start Date cannot be greater than today. Valid range: 1900-01-01 to ${todayStr}`);
              // Restore previous valid value if exists
              if (prevValue && isCompleteDate(prevValue)) {
                const prevDate = new Date(prevValue);
                prevDate.setHours(0, 0, 0, 0);
                if (prevDate <= today) {
                  newFilters.startDate = prevValue;
                }
              }
            } else if (prev.endDate) {
              // If start date is valid and end date exists, validate End Date
              const endDate = new Date(prev.endDate);
              endDate.setHours(0, 0, 0, 0);
              
              // If End Date is same or earlier than Start Date, clear End Date
              if (endDate <= startDate) {
                newFilters.endDate = "";
              }
              // If End Date is greater than or equal to today, clear End Date
              else if (endDate >= today) {
                newFilters.endDate = "";
              }
            }
          }
        }
      }
      
      // If End Date is changed
      if (field === 'endDate') {
        if (!value || value === '') {
          // Allow clearing end date
        } else {
          // Validate date is complete
          if (!isCompleteDate(value)) {
            // If incomplete but was previously valid, keep previous value
            if (prevValue && isCompleteDate(prevValue)) {
              newFilters.endDate = prevValue;
            } else {
              const minDate = prev.startDate ? getMinEndDate() : "1900-01-01";
              const maxDate = getMaxEndDate();
              setValidationError(`End Date must be a complete date (YYYY-MM-DD). Valid range: ${minDate} to ${maxDate}`);
            }
          } else {
            const endDate = new Date(value);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            endDate.setHours(0, 0, 0, 0);
            
            // Check if end date is greater than or equal to today
            if (endDate > today) {
              const minDate = prev.startDate ? getMinEndDate() : "1900-01-01";
              const maxDate = getMaxEndDate();
              setValidationError(`End Date must be less than today. Valid range: ${minDate} to ${maxDate}`);
              // Restore previous valid value if exists
              if (prevValue && isCompleteDate(prevValue)) {
                const prevDate = new Date(prevValue);
                prevDate.setHours(0, 0, 0, 0);
                if (prevDate < today) {
                  newFilters.endDate = prevValue;
                }
              }
            } else if (prev.startDate) {
              // Check if end date is greater than start date
              const startDate = new Date(prev.startDate);
              startDate.setHours(0, 0, 0, 0);
              
              // If End Date is same or earlier than Start Date, restore previous or clear
              if (endDate <= startDate) {
                const minDate = getMinEndDate();
                const maxDate = getMaxEndDate();
                setValidationError(`End Date must be greater than Start Date. Valid range: ${minDate} to ${maxDate}`);
                if (prevValue && isCompleteDate(prevValue)) {
                  const prevDate = new Date(prevValue);
                  prevDate.setHours(0, 0, 0, 0);
                  if (prevDate > startDate && prevDate < today) {
                    newFilters.endDate = prevValue;
                  } else {
                    newFilters.endDate = "";
                  }
                } else {
                  newFilters.endDate = "";
                }
              }
            }
          }
        }
      }

      return newFilters;
    });
  };

  // Get today's date in YYYY-MM-DD format
  const getTodayDate = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Reset time to avoid timezone issues
    return today.toISOString().split('T')[0];
  };

  // Calculate minimum date for End Date (Start Date + 1 day)
  const getMinEndDate = () => {
    if (!localFilters.startDate) {
      return "";
    }
    const startDate = new Date(localFilters.startDate);
    startDate.setDate(startDate.getDate() + 1);
    return startDate.toISOString().split('T')[0];
  };

  // Calculate maximum date for End Date (today, since end date must be < today)
 
  // Calculate maximum date for End Date (today, since end date must be < today)
  const getMaxEndDate = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    today.setDate(today.getDate() ); // Add 1 day to ensure today is always selectable
    return formatLocalDate(today);
  };

  // Format date in local timezone to YYYY-MM-DD format (avoids UTC timezone issues)
  const formatLocalDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Validate that date is complete (YYYY-MM-DD format) and is a valid date
  const isCompleteDate = (dateString) => {
    if (!dateString) return true; // Empty is valid (optional field)
    // Check if date matches YYYY-MM-DD format exactly
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (!datePattern.test(dateString)) {
      return false;
    }
    // Also verify it's a valid date (not like 2025-13-45)
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
      return false;
    }
    // Verify the date string matches the parsed date (catches invalid dates like 2025-02-30)
    const [year, month, day] = dateString.split('-').map(Number);
    return date.getFullYear() === year && 
           date.getMonth() + 1 === month && 
           date.getDate() === day;
  };

  const handleSearch = () => {
    console.log('=== OJT SEARCH BUTTON CLICKED ===');
    console.log('Search clicked with filters:', localFilters);
    
    // Validate dates are complete before searching
    if (localFilters.startDate && !isCompleteDate(localFilters.startDate)) {
      console.warn('Start date is incomplete, search blocked');
      return;
    }
    
    if (localFilters.endDate && !isCompleteDate(localFilters.endDate)) {
      console.warn('End date is incomplete, search blocked');
      return;
    }
    
    console.log('Selected tags data:', {
      searchType: localFilters.searchType,
      selectFilter: localFilters.selectFilter,
      selectedTagsCount: localFilters.selectFilter?.length || 0,
      selectedTags: localFilters.selectFilter || [],
      startDate: localFilters.startDate,
      endDate: localFilters.endDate
    });
    // Map search type for API
    const searchTypeMapping = {
      'name': 'name',
      'tags': 'tag',  // UI shows "tags" but API expects "tag"
    };
    const apiSearchType = searchTypeMapping[localFilters.searchType] || localFilters.searchType;
    
    console.log('Will send to API (GET request with query params):', {
      search_type: 'ojt',
      search_filter_id: localFilters.selectFilter?.join(',') || '',
      start_date: localFilters.startDate || undefined,
      end_date: localFilters.endDate || undefined
    });
    console.log('Search type mapping:', {
      'UI type': localFilters.searchType,
      'API type': apiSearchType
    });
    onSearch(localFilters);
  };

  const handleClearFilters = () => {
    console.log('=== OJT FILTERS CLEARED ===');
    const clearedFilters = {
      searchType: '',
      selectFilter: [],
      startDate: '',
      endDate: ''
    };
    setLocalFilters(clearedFilters);
    onSearchTypeChange('');
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border border-blue-200" style={{ backgroundColor: '#F0F9FF' }}>
      <form onSubmit={e => { e.preventDefault(); handleSearch(); }}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {/* Search Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2 font-sans">
              Search Type
            </label>
            <div className="relative">
              <select 
                className="w-full px-3 h-[38px] border border-blue-500 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white appearance-none"
                value={localFilters.searchType || filters.searchType || ""}
                onChange={(e) => {
                  handleSearchTypeChange(e.target.value);
                }}
              >
                <option value="">Search Type</option>
                {(filterOptions?.searchTypes || []).map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>
          
          {/* Select Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2 font-sans">
              Select Filter
            </label>
            <MultiSelectDropdown
              addStyle={{ minHeight: '38px', alignItems: 'center', padding: '0px 10px' }}
              options={filterOptions.selectFilters || []}
              selectedValues={localFilters.selectFilter || []}
              onChange={values => handleSelectFilterChange(values)}
              placeholder={
                !localFilters.searchType 
                  ? 'Select search type first' 
                  : filterOptions.loading 
                    ? 'Loading...' 
                    : (filterOptions.selectFilters?.length || 0) === 0
                      ? 'No data available'
                      : 'Select OJT'
              }
              disabled={filterOptions.loading || !localFilters.searchType || ((filterOptions.selectFilters?.length || 0) === 0 && (localFilters.selectFilter?.length || 0) === 0)}
              loading={filterOptions.loading}
            />
          </div>

          {/* Start Date */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2 font-sans">
              Start Date
            </label>
            <input
              type="date"
              className="w-full px-3 h-[38px] border border-blue-500 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              value={localFilters.startDate}
              onChange={(e) => handleDateChange('startDate', e.target.value)}
              onBlur={(e) => {
                const value = e.target.value;
                if (value && !isCompleteDate(value)) {
                  setValidationError("Start Date must be a complete date (YYYY-MM-DD).");
                  // Restore previous valid value
                  const prevValue = localFilters.startDate;
                  if (prevValue && isCompleteDate(prevValue)) {
                    e.target.value = prevValue;
                    handleDateChange('startDate', prevValue);
                  }
                } else if (value) {
                  const startDate = new Date(value);
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  startDate.setHours(0, 0, 0, 0);
                  if (startDate > today) {
                    const todayStr = getTodayDate();
                    setValidationError(`Start Date cannot be greater than today. Valid range: 1900-01-01 to ${todayStr}`);
                    // Restore previous valid value if exists
                    const prevValue = localFilters.startDate;
                    if (prevValue && isCompleteDate(prevValue)) {
                      const prevDate = new Date(prevValue);
                      prevDate.setHours(0, 0, 0, 0);
                      if (prevDate <= today) {
                        e.target.value = prevValue;
                        handleDateChange('startDate', prevValue);
                      }
                    }
                  }
                }
              }}
              min="1900-01-01"
              max={getTodayDate()}
              onKeyDown={(e) => {
                // Allow all keys for proper date editing - browser handles date input natively
                // Only block paste to prevent invalid date formats
                // Don't prevent any keyboard input to allow full date editing
              }}
              onPaste={(e) => e.preventDefault()}     // ⛔ block paste
            />
          </div>

          {/* End Date */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2 font-sans">
              End Date
            </label>
            <input
              type="date"
              className="w-full px-3 h-[38px] border border-blue-500 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white disabled:bg-gray-100 disabled:cursor-not-allowed"
              value={localFilters.endDate}
              onChange={(e) => handleDateChange('endDate', e.target.value)}
              onBlur={(e) => {
                const value = e.target.value;
                if (value && !isCompleteDate(value)) {
                  const minDate = localFilters.startDate ? getMinEndDate() : "1900-01-01";
                  const maxDate = getMaxEndDate();
                  setValidationError(`End Date must be a complete date (YYYY-MM-DD). Valid range: ${minDate} to ${maxDate}`);
                  // Restore previous valid value
                  const prevValue = localFilters.endDate;
                  if (prevValue && isCompleteDate(prevValue)) {
                    e.target.value = prevValue;
                    handleDateChange('endDate', prevValue);
                  }
                } else if (value) {
                  const endDate = new Date(value);
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  endDate.setHours(0, 0, 0, 0);
                  if (endDate > today) {
                    const minDate = localFilters.startDate ? getMinEndDate() : "1900-01-01";
                    const maxDate = getMaxEndDate();
                    setValidationError(`End Date must be less than today. Valid range: ${minDate} to ${maxDate}`);
                    // Restore previous valid value if exists
                    const prevValue = localFilters.endDate;
                    if (prevValue && isCompleteDate(prevValue)) {
                      const prevDate = new Date(prevValue);
                      prevDate.setHours(0, 0, 0, 0);
                      if (prevDate < today) {
                        e.target.value = prevValue;
                        handleDateChange('endDate', prevValue);
                      }
                    }
                  } else if (localFilters.startDate) {
                    // Check if end date is greater than start date
                    const startDate = new Date(localFilters.startDate);
                    startDate.setHours(0, 0, 0, 0);
                    if (endDate <= startDate) {
                      const minDate = getMinEndDate();
                      const maxDate = getMaxEndDate();
                      setValidationError(`End Date must be greater than Start Date. Valid range: ${minDate} to ${maxDate}`);
                      // Restore previous valid value if exists
                      const prevValue = localFilters.endDate;
                      if (prevValue && isCompleteDate(prevValue)) {
                        const prevDate = new Date(prevValue);
                        prevDate.setHours(0, 0, 0, 0);
                        if (prevDate > startDate && prevDate < today) {
                          e.target.value = prevValue;
                          handleDateChange('endDate', prevValue);
                        }
                      }
                    }
                  }
                }
              }}
              min={getMinEndDate()}
              max={getMaxEndDate()}
              disabled={!localFilters.startDate}
              onKeyDown={(e) => {
                // Allow all keys for proper date editing - browser handles date input natively
                // Only block paste to prevent invalid date formats
                // Don't prevent any keyboard input to allow full date editing
              }}
              onPaste={(e) => e.preventDefault()}     // ⛔ block paste
            />
          </div>
        </div>

        {/* Search Button */}
        <div className="flex flex-col items-center justify-center">
          <button 
            type="submit"
            className="px-8 py-2 text-white font-medium rounded-md hover:opacity-90 transition font-sans shadow-lg bg-[#3685C0]"
          >
            Search
          </button>
          {validationError && (
            <p className="mt-3 text-center text-sm text-red-600 font-sans">
              {validationError}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}

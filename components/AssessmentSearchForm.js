import { useState, useEffect } from 'react';
import MultiSelectDropdown from './MultiSelectDropdown';

export default function AssessmentSearchForm({ 
  filters, 
  filterOptions, 
  onSearchTypeChange, 
  onSelectFilterChange,
  onSearch 
}) {
  const [localFilters, setLocalFilters] = useState({
    searchType: filters.searchType || "",
    selectFilter: filters.selectFilter || [],
    startDate: filters.startDate || "",
    endDate: filters.endDate || ""
  });
  const [validationError, setValidationError] = useState("");

  // Sync local filters with props when they change
  useEffect(() => {
    console.log('=== ASSESSMENT SEARCH FORM ===');
    console.log('Filters received:', filters);
    console.log('Filter options received:', filterOptions);
    console.log('Search types available:', filterOptions.searchTypes);
    console.log('Current search type:', filters.searchType);
    const syncedFilters = {
      searchType: filters.searchType || "",
      selectFilter: filters.selectFilter || [],
      startDate: filters.startDate || "",
      endDate: filters.endDate || ""
    };
    setLocalFilters(syncedFilters);
  }, [filters]);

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

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log('=== FORM SUBMITTED ===');
    console.log('Form submitted with filters:', localFilters);
    
    // Validate dates are complete before submitting
    if (localFilters.startDate && !isCompleteDate(localFilters.startDate)) {
      console.warn('Start date is incomplete');
      return;
    }
    
    if (localFilters.endDate && !isCompleteDate(localFilters.endDate)) {
      console.warn('End date is incomplete');
      return;
    }
    
    console.log('Calling onSearch with:', localFilters);
    // Search API is only called when user clicks the Search button
    onSearch(localFilters);
  };

  const handleFilterChange = (field, value) => {
    // Clear validation error when filter changes (except for date fields which will set their own errors)
    if (field !== 'startDate' && field !== 'endDate') {
      setValidationError("");
    }
    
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
              // If End Date is greater than today, clear End Date
              else if (endDate > today) {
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
            
            // Check if end date is greater than today
            if (endDate > today) {
              const minDate = prev.startDate ? getMinEndDate() : "1900-01-01";
              const maxDate = getMaxEndDate();
              setValidationError(`End Date cannot be greater than today. Valid range: ${minDate} to ${maxDate}`);
              // Restore previous valid value if exists
              if (prevValue && isCompleteDate(prevValue)) {
                const prevDate = new Date(prevValue);
                prevDate.setHours(0, 0, 0, 0);
                if (prevDate <= today) {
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
                  if (prevDate > startDate && prevDate <= today) {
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
    
    // Call the onSelectFilterChange callback when selectFilter changes
    if (field === 'selectFilter' && onSelectFilterChange) {
      console.log('=== ASSESSMENT SELECT FILTER CHANGED IN FORM ===');
      console.log('New selected filters:', value);
      onSelectFilterChange(value);
    }
  };

  // Format date in local timezone to YYYY-MM-DD format (avoids UTC timezone issues)
  const formatLocalDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Get today's date in YYYY-MM-DD format
  const getTodayDate = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Reset time to avoid timezone issues
    return formatLocalDate(today);
  };

  // Calculate minimum date for End Date (Start Date + 1 day)
  const getMinEndDate = () => {
    if (!localFilters.startDate) {
      return "";
    }
    const startDate = new Date(localFilters.startDate);
    startDate.setDate(startDate.getDate() + 1);
    return formatLocalDate(startDate);
  };

  // Calculate maximum date for End Date (today + 1, to ensure today is selectable)
  const getMaxEndDate = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    today.setDate(today.getDate()); // Add 1 day to ensure today is always selectable
    return formatLocalDate(today);
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border border-blue-200" style={{ backgroundColor: '#F0F9FF' }}>
      <form onSubmit={handleSubmit}>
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
                console.log('Search type changed in dropdown:', e.target.value);
                handleFilterChange('searchType', e.target.value);
                onSearchTypeChange(e.target.value);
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
              options={filterOptions.selectFilters}
              selectedValues={localFilters.selectFilter}
              onChange={(values) => handleFilterChange('selectFilter', values)}
              placeholder={
                !localFilters.searchType 
                  ? 'Select search type first' 
                  : filterOptions.loading 
                    ? 'Loading...' 
                    : filterOptions.selectFilters.length === 0
                      ? 'No data available'
                      : 'Select Assessments...'
              }
              disabled={filterOptions.loading || !localFilters.searchType || filterOptions.selectFilters.length === 0}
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
              onChange={(e) => handleFilterChange('startDate', e.target.value)}
              onBlur={(e) => {
                const value = e.target.value;
                if (value && !isCompleteDate(value)) {
                  setValidationError("Start Date must be a complete date (YYYY-MM-DD).");
                  // Restore previous valid value
                  const prevValue = localFilters.startDate;
                  if (prevValue && isCompleteDate(prevValue)) {
                    e.target.value = prevValue;
                    handleFilterChange('startDate', prevValue);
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
                        handleFilterChange('startDate', prevValue);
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
              onChange={(e) => handleFilterChange('endDate', e.target.value)}
              onBlur={(e) => {
                const value = e.target.value;
                if (value && !isCompleteDate(value)) {
                  // Restore previous valid value
                  const prevValue = localFilters.endDate;
                  if (prevValue && isCompleteDate(prevValue)) {
                    e.target.value = prevValue;
                    handleFilterChange('endDate', prevValue);
                  }
                } else if (value) {
                  const endDate = new Date(value);
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  endDate.setHours(0, 0, 0, 0);
                  if (endDate > today) {
                    // Restore previous valid value if exists
                    const prevValue = localFilters.endDate;
                    if (prevValue && isCompleteDate(prevValue)) {
                      const prevDate = new Date(prevValue);
                      prevDate.setHours(0, 0, 0, 0);
                      if (prevDate <= today) {
                        e.target.value = prevValue;
                        handleFilterChange('endDate', prevValue);
                      }
                    }
                  } else if (localFilters.startDate) {
                    // Check if end date is greater than start date
                    const startDate = new Date(localFilters.startDate);
                    startDate.setHours(0, 0, 0, 0);
                    if (endDate <= startDate) {
                      // Restore previous valid value if exists
                      const prevValue = localFilters.endDate;
                      if (prevValue && isCompleteDate(prevValue)) {
                        const prevDate = new Date(prevValue);
                        prevDate.setHours(0, 0, 0, 0);
                        if (prevDate > startDate && prevDate <= today) {
                          e.target.value = prevValue;
                          handleFilterChange('endDate', prevValue);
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
        <div className="flex justify-center">
          <button 
            type="submit"
            className="px-8 py-2 text-white font-medium rounded-md hover:opacity-90 transition font-sans shadow-lg bg-[#3685C0]"
          >
            Search
          </button>
        </div>
      </form>
    </div>
  );
}

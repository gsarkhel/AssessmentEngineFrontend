"use client";

import { useState } from "react";
import MultiSelectDropdown from "./MultiSelectDropdown";

export default function ReportSection({ 
  title, 
  description, 
  headerBgColor, 
  buttonBgColor, 
  reportType,
  onSearch,
  filterData = { searchTypes: [], selectFilters: [], loading: false },
  onRefreshFilters,
  onSearchTypeChange
}) {
  // Debug logging for filter data
  console.log(`=== ${reportType.toUpperCase()} REPORT SECTION ===`);
  console.log('Filter data received:', filterData);
  console.log('Select filters:', filterData.selectFilters);
  console.log('Select filters length:', filterData.selectFilters?.length);
  const [filters, setFilters] = useState({
    searchType: "",
    selectFilter: [],
    startDate: "",
    endDate: ""
  });
  const [validationError, setValidationError] = useState("");

  // Validate that date is complete (YYYY-MM-DD format)
  const isCompleteDate = (dateString) => {
    if (!dateString) return true; // Empty is valid (optional field)
    // Check if date matches YYYY-MM-DD format exactly
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    return datePattern.test(dateString);
  };

  // Validate date values (including year range 1900-2100)
  const validateDate = (dateString, fieldName, showMinMax = false) => {
    if (!dateString) return { isValid: true, error: "" };
    
    // First check if date is complete (has all parts)
    if (!isCompleteDate(dateString)) {
      let error = `${fieldName} must be a complete date (YYYY-MM-DD).`;
      if (showMinMax) {
        if (fieldName === 'Start Date') {
          const today = getTodayDate();
          error += ` Valid range: 1900-01-01 to ${today}`;
        } else {
          const minDate = getMinEndDate();
          const maxDate = getMaxEndDate();
          error += ` Valid range: ${minDate} to ${maxDate}`;
        }
      }
      return { isValid: false, error };
    }
    
    // Check if date is valid
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
      let error = `${fieldName} is invalid.`;
      if (showMinMax) {
        if (fieldName === 'Start Date') {
          const today = getTodayDate();
          error += ` Valid range: 1900-01-01 to ${today}`;
        } else {
          const minDate = getMinEndDate();
          const maxDate = getMaxEndDate();
          error += ` Valid range: ${minDate} to ${maxDate}`;
        }
      }
      return { isValid: false, error };
    }
    
    // Check year range
    const year = date.getFullYear();
    if (year < 1900 || year > 2100) {
      let error = `${fieldName} year must be between 1900 and 2100.`;
      if (showMinMax) {
        if (fieldName === 'Start Date') {
          const today = getTodayDate();
          error += ` Valid range: 1900-01-01 to ${today}`;
        } else {
          const minDate = getMinEndDate();
          const maxDate = getMaxEndDate();
          error += ` Valid range: ${minDate} to ${maxDate}`;
        }
      }
      return { isValid: false, error };
    }
    
    return { isValid: true, error: "" };
  };

  const handleFilterChange = (field, value) => {
    setValidationError("");
    
    // Allow state update but validate and show errors
    setFilters(prev => {
      // Store previous valid value to restore if new value is invalid
      const prevValue = prev[field];
      
      const newFilters = {
        ...prev,
        [field]: value
      };

      // Validate dates when filter is selected (similar to other report pages)
      if (field === 'selectFilter' && value && value.length > 0) {
        // Check if dates are invalid when filter is selected
        if (prev.startDate && !isCompleteDate(prev.startDate)) {
          setValidationError("Start Date must be a complete date (YYYY-MM-DD).");
          // Still update the filter, but show error
        }
        
        if (prev.endDate && !isCompleteDate(prev.endDate)) {
          setValidationError("End Date must be a complete date (YYYY-MM-DD).");
          // Still update the filter, but show error
        }
      }

      // Validate date year range when date fields change
      if (field === 'startDate') {
        // If start date is cleared, also clear end date
        if (!value || value === '') {
          newFilters.endDate = "";
        } else {
          // Check if date is complete first
          if (!isCompleteDate(value)) {
            // If incomplete but was previously valid, keep previous value and show error
            if (prevValue && isCompleteDate(prevValue)) {
              newFilters.startDate = prevValue;
              setValidationError("Start Date must be a complete date (YYYY-MM-DD).");
            } else {
              setValidationError("Start Date must be a complete date (YYYY-MM-DD).");
            }
          } else {
            const validation = validateDate(value, 'Start Date', true);
            if (!validation.isValid) {
              // Restore previous valid value if exists
              if (prevValue && isCompleteDate(prevValue)) {
                newFilters.startDate = prevValue;
              }
              setValidationError(validation.error);
            } else {
              // Check if start date is greater than today
              const startDate = new Date(value);
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              startDate.setHours(0, 0, 0, 0);
              if (startDate > today) {
                const todayStr = getTodayDate();
                // Restore previous valid value if exists
                if (prevValue && isCompleteDate(prevValue)) {
                  const prevDate = new Date(prevValue);
                  prevDate.setHours(0, 0, 0, 0);
                  if (prevDate <= today) {
                    newFilters.startDate = prevValue;
                  }
                }
                setValidationError(`Start Date cannot be greater than today. Valid range: 1900-01-01 to ${todayStr}`);
              }
            }
          }
        }
      }
      
      if (field === 'endDate') {
        if (!value || value === '') {
          // Allow clearing end date
        } else {
          // Check if date is complete first
          if (!isCompleteDate(value)) {
            // If incomplete but was previously valid, keep previous value and show error
            if (prevValue && isCompleteDate(prevValue)) {
              newFilters.endDate = prevValue;
              setValidationError("End Date must be a complete date (YYYY-MM-DD).");
            } else {
              setValidationError("End Date must be a complete date (YYYY-MM-DD).");
            }
          } else {
            const validation = validateDate(value, 'End Date', true);
            if (!validation.isValid) {
              // Restore previous valid value if exists
              if (prevValue && isCompleteDate(prevValue)) {
                newFilters.endDate = prevValue;
              }
              setValidationError(validation.error);
            } else {
              // Check if end date is greater than or equal to today
              const endDate = new Date(value);
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              endDate.setHours(0, 0, 0, 0);
              if (endDate >= today) {
                const minDate = getMinEndDate();
                const maxDate = getMaxEndDate();
                // Restore previous valid value if exists
                if (prevValue && isCompleteDate(prevValue)) {
                  const prevDate = new Date(prevValue);
                  prevDate.setHours(0, 0, 0, 0);
                  if (prevDate < today) {
                    newFilters.endDate = prevValue;
                  }
                }
                setValidationError(`End Date must be less than today. Valid range: ${minDate} to ${maxDate}`);
              }
            }
          }
        }
      }

      // If Start Date is changed and End Date is set, validate End Date is greater than start date and less than today
      if (field === 'startDate' && value && prev.endDate) {
        const startDate = new Date(value);
        const endDate = new Date(prev.endDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(0, 0, 0, 0);
        
        // Only validate if both dates are valid
        if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
          const minDate = getMinEndDate();
          const maxDate = getMaxEndDate();
          // If End Date is same or earlier than Start Date, show error with min/max
          if (endDate <= startDate) {
            setValidationError(`End Date must be greater than Start Date. Valid range: ${minDate} to ${maxDate}`);
            // Don't clear - keep the entered value to show min/max
          }
          // If End Date is greater than or equal to today, show error with min/max
          else if (endDate >= today) {
            setValidationError(`End Date must be less than today. Valid range: ${minDate} to ${maxDate}`);
            // Don't clear - keep the entered value to show min/max
          }
        }
      }
      
      // If End Date is changed and Start Date is set, validate End Date is greater than start date and less than today
      if (field === 'endDate' && value && prev.startDate) {
        const startDate = new Date(prev.startDate);
        const endDate = new Date(value);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(0, 0, 0, 0);
        
        // Only validate if both dates are valid
        if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
          const minDate = getMinEndDate();
          const maxDate = getMaxEndDate();
          // If End Date is same or earlier than Start Date, show error with min/max
          if (endDate <= startDate) {
            setValidationError(`End Date must be greater than Start Date. Valid range: ${minDate} to ${maxDate}`);
            // Don't clear - keep the entered value to show min/max
          }
          // If End Date is greater than or equal to today, show error with min/max
          else if (endDate >= today) {
            setValidationError(`End Date must be less than today. Valid range: ${minDate} to ${maxDate}`);
            // Don't clear - keep the entered value to show min/max
          }
        }
      }

      return newFilters;
    });

    // If search type is changed, trigger API call to fetch filter data
    if (field === 'searchType' && onSearchTypeChange) {
      onSearchTypeChange(value);
      // Reset select filter when search type changes
      setFilters(prev => ({
        ...prev,
        selectFilter: []
      }));
    }
  };

  // Get today's date in YYYY-MM-DD format
  const getTodayDate = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Reset time to avoid timezone issues
    return today.toISOString().split('T')[0];
  };

  // Calculate minimum date for End Date (Start Date + 1 day)
  const getMinEndDate = () => {
    if (!filters.startDate) {
      return "1900-01-01";
    }
    const startDate = new Date(filters.startDate);
    // Validate the date is valid
    if (isNaN(startDate.getTime())) {
      return "1900-01-01";
    }
    startDate.setDate(startDate.getDate() + 1);
    return startDate.toISOString().split('T')[0];
  };

  // Calculate maximum date for End Date (today - 1 day, since end date must be < today)
  const getMaxEndDate = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    today.setDate(today.getDate()); // End date must be less than today
    return today.toISOString().split('T')[0];
  };

  const handleSearch = () => {
    // Clear any previous errors
    setValidationError("");
    
    // Validate filters
    if (!filters.searchType) {
      setValidationError("Please select a search type.");
      return; // Stop execution, no navigation
    }
    
    if (filters.selectFilter.length === 0 && !filters.startDate && !filters.endDate) {
      setValidationError("Select at least one "+ (reportType.charAt(0).toUpperCase() + reportType.slice(1)) +", start date, or end date.");
      return; // Stop execution, no navigation
    }
    
    // Helper function to check for invalid date patterns (like "01/01/yyyy", "mm/dd/yyyy")
    const hasInvalidDatePattern = (dateString) => {
      if (!dateString) return false;
      const str = String(dateString).toLowerCase();
      // Check for common invalid patterns
      return str.includes('yyyy') || 
             str.includes('mm/dd') || 
             str.includes('dd/mm') ||
             str.match(/^\d{2}\/\d{2}\/\d{4}$/) && !str.match(/^\d{4}-\d{2}-\d{2}$/); // MM/DD/YYYY format (not YYYY-MM-DD)
    };

    // Validate start date if provided - if date is added, it must be valid
    if (filters.startDate) {
      const startDateTrimmed = String(filters.startDate).trim();
      
      // Check if date contains invalid patterns (like "01/01/yyyy", "mm/dd/yyyy")
      if (hasInvalidDatePattern(startDateTrimmed)) {
        const today = getTodayDate();
        setValidationError(`Start Date is invalid. Please enter a valid date (YYYY-MM-DD) or leave empty. Valid range: 1900-01-01 to ${today}`);
        return; // Stop execution, no navigation
    }
    
      // Check if date is empty or just whitespace
      if (!startDateTrimmed || startDateTrimmed === '') {
        // Empty date is allowed (optional field), so skip validation
      } else {
        // First check if date is complete (YYYY-MM-DD format)
        if (!isCompleteDate(startDateTrimmed)) {
          const today = getTodayDate();
          setValidationError(`Start Date must be a complete date (YYYY-MM-DD). Add valid date or leave empty. Valid range: 1900-01-01 to ${today}`);
          return; // Stop execution, no navigation
    }
    
        // Then validate date is actually valid (not like 2025-13-45)
        const startValidation = validateDate(startDateTrimmed, 'Start Date', true);
      if (!startValidation.isValid) {
          setValidationError(`${startValidation.error} Add valid date or leave empty.`);
          return; // Stop execution, no navigation
        }
        
        // Check if start date is greater than today
        const startDate = new Date(startDateTrimmed);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        startDate.setHours(0, 0, 0, 0);
        if (startDate > today) {
          const todayStr = getTodayDate();
          setValidationError(`Start Date cannot be greater than today. Valid range: 1900-01-01 to ${todayStr}`);
          return; // Stop execution, no navigation
        }
      }
    }
    
    // Validate end date if provided - if date is added, it must be valid
    if (filters.endDate) {
      const endDateTrimmed = String(filters.endDate).trim();
      
      // Check if date contains invalid patterns (like "01/01/yyyy", "mm/dd/yyyy")
      if (hasInvalidDatePattern(endDateTrimmed)) {
        const minDate = getMinEndDate();
        const maxDate = getMaxEndDate();
        setValidationError(`End Date is invalid. Please enter a valid date (YYYY-MM-DD) or leave empty. Valid range: ${minDate} to ${maxDate}`);
        return; // Stop execution, no navigation
      }
      
      // Check if date is empty or just whitespace
      if (!endDateTrimmed || endDateTrimmed === '') {
        // Empty date is allowed (optional field), so skip validation
      } else {
        // First check if date is complete (YYYY-MM-DD format)
        if (!isCompleteDate(endDateTrimmed)) {
          const minDate = getMinEndDate();
          const maxDate = getMaxEndDate();
          setValidationError(`End Date must be a complete date (YYYY-MM-DD). Add valid date or leave empty. Valid range: ${minDate} to ${maxDate}`);
          return; // Stop execution, no navigation
        }
        
        // Then validate date is actually valid (not like 2025-13-45)
        const endValidation = validateDate(endDateTrimmed, 'End Date', true);
      if (!endValidation.isValid) {
          setValidationError(`${endValidation.error} Add valid date or leave empty.`);
          return; // Stop execution, no navigation
        }
        
        // Check if end date is greater than or equal to today
        const endDate = new Date(endDateTrimmed);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        endDate.setHours(0, 0, 0, 0);
        if (endDate >= today) {
          const minDate = getMinEndDate();
          const maxDate = getMaxEndDate();
          setValidationError(`End Date must be less than today. Valid range: ${minDate} to ${maxDate}`);
          return; // Stop execution, no navigation
        }
      }
    }
    
    // Validate end date is greater than start date and less than today (only if both are provided and valid)
    if (filters.startDate && filters.endDate) {
      const startDateTrimmed = String(filters.startDate).trim();
      const endDateTrimmed = String(filters.endDate).trim();
      
      // Only validate if both dates are non-empty and valid
      if (startDateTrimmed && endDateTrimmed && 
          isCompleteDate(startDateTrimmed) && isCompleteDate(endDateTrimmed)) {
        const startDate = new Date(startDateTrimmed);
        const endDate = new Date(endDateTrimmed);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(0, 0, 0, 0);
        
        if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
          const minDate = getMinEndDate();
          const maxDate = getMaxEndDate();
          if (endDate <= startDate) {
            setValidationError(`End Date must be greater than Start Date. Valid range: ${minDate} to ${maxDate}`);
            return; // Stop execution, no navigation
          }
          if (endDate >= today) {
            setValidationError(`End Date must be less than today. Valid range: ${minDate} to ${maxDate}`);
            return; // Stop execution, no navigation
          }
        }
      }
    }
    
    // All validations passed - clear error and proceed
    setValidationError("");
    
    // Call the parent's search handler only if all validations pass
    if (onSearch) {
      onSearch(reportType, filters);
    }
  };

  return (
    <div className="mb-8 relative">
      {/* Header */}
      <div 
        className={`h-32 rounded-t-lg flex flex-col justify-center px-6 relative shadow-lg`}
        style={{ 
          background: `linear-gradient(to bottom, ${headerBgColor}, ${adjustColor(headerBgColor, 20)})`
        }}
      >
        <h2 className="text-xl font-bold text-white mb-2 font-sans">{title}</h2>
        <p className="text-white text-sm opacity-90 font-sans">{description}</p>
      </div>

      <div className="relative pb-10">
        {/* Filter Card */}
        <div className="-mt-4 mx-4 relative">
          {/* Background layer */}
          <div 
            className="absolute inset-0 bg-white rounded-lg shadow-lg border border-gray-100" 
            style={{ minHeight: '135px' }}
          />
          
          {/* Content layer */}
          <div className="relative z-10 p-6">
            {/* Filter Grid */}
            <div className="relative z-20 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Search Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2 font-sans">Search Type</label>
                <div className="relative">
                  <select 
                    className="w-full px-3 h-[38px] border border-blue-500 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white appearance-none"
                    value={filters.searchType}
                    onChange={(e) => handleFilterChange('searchType', e.target.value)}
                    disabled={filterData.loading}
                  >
                    <option value="">{filterData.loading ? 'Loading...' : 'Search Type'}</option>
                    {filterData.searchTypes.map((type) => (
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
                <label className="block text-sm font-medium text-gray-700 mb-2 font-sans">Select Filter</label>
                <MultiSelectDropdown
                addStyle={{ minHeight: '38px', alignItems: 'center', padding: '0px 10px' }}
                  options={filterData.selectFilters}
                  selectedValues={filters.selectFilter}
                  onChange={(values) => handleFilterChange('selectFilter', values)}
                  placeholder={
                    !filters.searchType 
                      ? 'Select search type first' 
                      : filterData.loading 
                        ? 'Loading...' 
                        : filterData.selectFilters.length === 0
                          ? 'No data available'
                          : 'Select ' + (reportType == "ojt"? reportType.toUpperCase(): (reportType.charAt(0).toUpperCase() + reportType.slice(1)))
                  }
                  className="relative relative z-30"
                  disabled={filterData.loading || !filters.searchType || filterData.selectFilters.length === 0}
                  loading={filterData.loading}
                />
              </div>

              {/* Start Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2 font-sans">Start Date</label>
                <div className="relative">
                  <input
                    type="date"
                    className="w-full px-3 h-[38px] border border-blue-500 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    value={filters.startDate}
                    onChange={(e) => handleFilterChange('startDate', e.target.value)}
                    onBlur={(e) => {
                      // Validate on blur to catch invalid dates
                      const value = e.target.value;
                      if (value && !isCompleteDate(value)) {
                        setValidationError("Start Date must be a complete date (YYYY-MM-DD).");
                        // Restore previous valid value
                        const prevValue = filters.startDate;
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
                          const prevValue = filters.startDate;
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
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* End Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2 font-sans">End Date</label>
                <div className="relative">
                  {/* <input
                    type="date"
                    className="w-full px-3 h-[38px] border border-blue-500 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    value={filters.endDate}
                    onChange={(e) => handleFilterChange('endDate', e.target.value)}
                    min={getMinEndDate() || "1900-01-01"}
                    max="2100-12-31"
                    onKeyDown={(e) => {
                      // Only block Backspace and Delete to prevent partial deletion
                      // All other keys (including arrow keys) are allowed for date editing
                      if (e.key === 'Backspace' || e.key === 'Delete') {
                        e.preventDefault();
                      }
                      // Don't prevent default for any other keys - let browser handle them
                    }}
                    onPaste={(e) => e.preventDefault()}     // ⛔ block paste
                    disabled={!filters.startDate}
                  /> */}
                  <input
                    type="date"
                    className="w-full px-3 h-[38px] border border-blue-500 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white disabled:bg-gray-100 disabled:cursor-not-allowed"
                    value={filters.endDate}
                    onChange={(e) => handleFilterChange('endDate', e.target.value)}
                    onBlur={(e) => {
                      // Validate on blur to catch invalid dates
                      const value = e.target.value;
                      if (value && !isCompleteDate(value)) {
                        setValidationError("End Date must be a complete date (YYYY-MM-DD).");
                        // Restore previous valid value
                        const prevValue = filters.endDate;
                        if (prevValue && isCompleteDate(prevValue)) {
                          e.target.value = prevValue;
                          handleFilterChange('endDate', prevValue);
                        }
                      } else if (value) {
                        const endDate = new Date(value);
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        endDate.setHours(0, 0, 0, 0);
                        if (endDate >= today) {
                          const minDate = getMinEndDate();
                          const maxDate = getMaxEndDate();
                          setValidationError(`End Date must be less than today. Valid range: ${minDate} to ${maxDate}`);
                          // Restore previous valid value if exists
                          const prevValue = filters.endDate;
                          if (prevValue && isCompleteDate(prevValue)) {
                            const prevDate = new Date(prevValue);
                            prevDate.setHours(0, 0, 0, 0);
                            if (prevDate < today) {
                              e.target.value = prevValue;
                              handleFilterChange('endDate', prevValue);
                            }
                          }
                        } else if (filters.startDate) {
                          // Check if end date is greater than start date
                          const startDate = new Date(filters.startDate);
                          startDate.setHours(0, 0, 0, 0);
                          if (endDate <= startDate) {
                            const minDate = getMinEndDate();
                            const maxDate = getMaxEndDate();
                            setValidationError(`End Date must be greater than Start Date. Valid range: ${minDate} to ${maxDate}`);
                            // Restore previous valid value if exists
                            const prevValue = filters.endDate;
                            if (prevValue && isCompleteDate(prevValue)) {
                              const prevDate = new Date(prevValue);
                              prevDate.setHours(0, 0, 0, 0);
                              if (prevDate > startDate && prevDate < today) {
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
                    disabled={!filters.startDate}
                    onKeyDown={(e) => {
                      // Allow all keys for proper date editing - browser handles date input natively
                      // Only block paste to prevent invalid date formats
                      // Don't prevent any keyboard input to allow full date editing
                    }}
                    onPaste={(e) => e.preventDefault()}     // ⛔ block paste
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Search Button - anchored to card edge */}
        <div className="relative  flex flex-col items-center justify-center">
          <button
            onClick={handleSearch}
            className={`px-8 py-2 text-white font-medium rounded-md hover:opacity-90 transition font-sans shadow-lg relative z-0`}
            style={{ backgroundColor: buttonBgColor }}
            title={`Search for ${reportType} reports based on selected filters`}
          >
            Search
          </button>
          {validationError && (
            <p className="mt-3 text-center text-sm text-red-600 font-sans">
              {validationError}
            </p>
          )}
        </div>
      </div>

      {/* </div> */}
    </div>
  );
}

// Helper function to adjust color brightness for gradient
function adjustColor(color, amount) {
  // Check if color is valid
  if (!color || typeof color !== 'string') {
    return '#000000'; // Return black as fallback
  }
  
  const usePound = color[0] === '#';
  const col = usePound ? color.slice(1) : color;
  
  // Check if we have a valid hex color
  if (!col || col.length !== 6 || !/^[0-9A-Fa-f]{6}$/.test(col)) {
    return color; // Return original color if invalid
  }
  
  const num = parseInt(col, 16);
  if (isNaN(num)) {
    return color; // Return original color if parsing fails
  }
  
  let r = (num >> 16) + amount;
  let g = (num >> 8 & 0x00FF) + amount;
  let b = (num & 0x0000FF) + amount;
  
  r = r > 255 ? 255 : r < 0 ? 0 : r;
  g = g > 255 ? 255 : g < 0 ? 0 : g;
  b = b > 255 ? 255 : b < 0 ? 0 : b;
  
  return (usePound ? '#' : '') + (r << 16 | g << 8 | b).toString(16).padStart(6, '0');
}

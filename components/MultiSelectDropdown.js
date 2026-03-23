"use client";

import { useState, useRef, useEffect } from "react";

export default function MultiSelectDropdown({
  addStyle = {},
  options = [],
  selectedValues = [],
  onChange,
  placeholder = "Select options",
  disabled = false,
  loading = false,
  className = "",
  maxHeight = "200px"
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);
  const inputRef = useRef(null);

  // Debug logging for options
  console.log('MultiSelectDropdown - Options received:', options);
  console.log('MultiSelectDropdown - Options length:', options?.length);
  console.log('MultiSelectDropdown - Selected values received:', selectedValues);
  console.log('MultiSelectDropdown - Selected values length:', selectedValues?.length);
  console.log('MultiSelectDropdown - Placeholder:', placeholder);
  console.log('MultiSelectDropdown - Disabled:', disabled);
  console.log('MultiSelectDropdown - Loading:', loading);

  // Validate and clean options to ensure they have proper structure
  const validOptions = (options || []).map((option, index) => {
    if (!option || typeof option !== 'object') {
      console.warn(`Invalid option at index ${index}:`, option);
      return { value: `invalid-${index}`, label: `Invalid Option ${index + 1}` };
    }
    
    const value = String(option.value || option.id || `option-${index}`);
    const label = String(option.label || option.name || option.title || value);
    
    return { value, label };
  }).filter(option => option.value && option.label);

  console.log('MultiSelectDropdown - Valid options:', validOptions);

  // Filter options based on search term (search both label and value)
  const filteredOptions = validOptions.filter(option => {
    const searchLower = searchTerm.toLowerCase();
    const labelLower = option.label.toLowerCase();
    const valueLower = option.value.toLowerCase();
    return labelLower.includes(searchLower) || valueLower.includes(searchLower);
  });

  // Handle clicking outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
        setSearchTerm("");
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener("mousedown", handleClickOutside);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, []);

  // Handle option selection
  const handleOptionClick = (option) => {
    const isSelected = selectedValues.includes(option.value);
    let newSelectedValues;

    if (isSelected) {
      // Remove option
      newSelectedValues = selectedValues.filter(value => value !== option.value);
    } else {
      // Add option
      newSelectedValues = [...selectedValues, option.value];
    }

    onChange(newSelectedValues);
  };

  // Handle removing a selected option
  const handleRemoveOption = (valueToRemove) => {
    const newSelectedValues = selectedValues.filter(value => value !== valueToRemove);
    onChange(newSelectedValues);
  };

  // Handle clear all
  const handleClearAll = () => {
    onChange([]);
  };

  // Get selected options for display
  const selectedOptions = validOptions.filter(option => selectedValues.includes(option.value));
  
  // Create fallback options for selected values that aren't in the options yet
  const fallbackOptions = selectedValues
    .filter(value => !validOptions.some(option => option.value === value))
    .map(value => ({ value, label: value })); // Use value as label as fallback
  
  // Combine selected options with fallback options
  const allSelectedOptions = [...selectedOptions, ...fallbackOptions];

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {/* Input/Display Area */}
      <div
        className={`w-full min-h-[38px] max-h-[120px] px-2 py-2 align-items-center flex border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700 bg-white cursor-pointer ${
          disabled ? 'opacity-50 cursor-not-allowed' : ''
        }`}
        style={{
          ...(addStyle || {}),
          overflow: addStyle && addStyle.overflow !== undefined ? addStyle.overflow : 'hidden',
          overflowX: addStyle && addStyle.overflowX !== undefined ? addStyle.overflowX : 'hidden',
          overflowY: addStyle && addStyle.overflowY !== undefined ? addStyle.overflowY : 'auto',
          wordWrap: addStyle && addStyle.wordWrap !== undefined ? addStyle.wordWrap : 'break-word',
        }}
        onClick={() => !disabled && !loading && setIsOpen(!isOpen)}
      >
        {allSelectedOptions.length > 0 ? (
          <>
            <style dangerouslySetInnerHTML={{
              __html: `
                .multi-select-scroll::-webkit-scrollbar {
                  width: 6px;
                }
                .multi-select-scroll::-webkit-scrollbar-track {
                  background: #f7fafc;
                  border-radius: 3px;
                }
                .multi-select-scroll::-webkit-scrollbar-thumb {
                  background: #cbd5e0;
                  border-radius: 3px;
                }
                .multi-select-scroll::-webkit-scrollbar-thumb:hover {
                  background: #a0aec0;
                }
              `
            }} />
            <div 
              className={`pr-8 ${allSelectedOptions.length > 1 ? 'max-h-[100px] overflow-y-auto multi-select-scroll' : ''}`}
              style={{
                scrollbarWidth: 'thin',
                scrollbarColor: '#cbd5e0 #f7fafc',
                overflowX: 'hidden',
                overflowY: allSelectedOptions.length > 1 ? 'auto' : 'visible'
              }}
            >
              <div className="flex flex-wrap items-center gap-2" style={{ minWidth: 0 }}>
              {allSelectedOptions.map((option) => (
                <span
                  key={option.value} 
                  className="bg-gray-100 text-gray-800 px-1.5 py-1 rounded-md text-xs flex items-center gap-1"
                  style={{
                    border:"1px solid #DEDEDE",
                    wordBreak: "break-word",
                    overflowWrap: "break-word",
                    maxWidth: "100%",
                    minWidth: 0,
                    flexShrink: 1
                  }}
                >
                  {!disabled && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleRemoveOption(option.value);
                        }}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        className="rounded-md p-0.5 transition-colors text-l flex-shrink-0 hover:bg-gray-200 cursor-pointer"
                        style={{ 
                          minWidth: "16px", 
                          lineHeight: "1",
                          pointerEvents: "auto",
                          zIndex: 10
                        }}
                      >
                        ×
                      </button>
                      <div className="h-6 w-[2px] bg-gray-300 flex-shrink-0"></div>
                    </>
                  )}
                  <span 
                    style={{ 
                      minWidth: 0, 
                      wordBreak: "break-word",
                      overflowWrap: "break-word",
                      whiteSpace: "normal"
                    }}
                  >
                    {option.label}
                  </span>
                </span>
              ))}
              {!disabled && allSelectedOptions.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleClearAll();
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  className="text-blue-600 hover:text-blue-800 text-xs underline cursor-pointer"
                  style={{
                    pointerEvents: "auto",
                    zIndex: 10
                  }}
                >
                  Clear all
                </button>
              )}
              </div>
            </div>
          </>
        ) : (
          <span className="text-gray-500">
            {loading ? 'Loading...' : placeholder}
          </span>
        )}
        
        {/* Dropdown Arrow */}
        <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
          <svg 
            className={`h-5 w-5 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      {/* Dropdown Menu */}
      {isOpen && !disabled && (
        <div 
          className="absolute z-[1000] w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg flex flex-col"
          style={{ maxHeight, overflow: 'hidden' }}
        >
          {/* Search Input */}
          <div className="p-2 border-b border-gray-200 flex-shrink-0">
            <input
              ref={inputRef}
              type="text"
              placeholder="Search options..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              onClick={(e) => e.stopPropagation()}
            />
          </div>

          {/* Options List */}
          <div className="overflow-y-auto flex-1 min-h-0">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option) => {
                const isSelected = selectedValues.includes(option.value);
                return (
                  <div
                    key={option.value}
                    className={`px-3 py-2 cursor-pointer flex items-start gap-3 transition-colors ${
                      isSelected 
                        ? 'bg-blue-50 hover:bg-blue-100' 
                        : 'bg-white hover:bg-gray-100'
                    }`}
                    style={{
                      minWidth: '100%',
                      maxWidth: '100%',
                      width: '100%'
                    }}
                    onClick={() => handleOptionClick(option)}
                  >
                    <span className="text-sm text-gray-800 break-words whitespace-normal leading-snug flex-1" style={{
                      minWidth: 0,
                      maxWidth: '100%'
                    }}>
                      {option.label}
                    </span>
                    {isSelected && (
                      <svg className="h-4 w-4 text-blue-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="px-3 py-2 text-sm text-gray-500 text-center">
                {searchTerm ? 'No options found' : 'No options available'}
              </div>
            )}
          </div>

          {/* Footer with selection count */}
          {allSelectedOptions.length > 0 && (
            <div className="px-3 py-2 border-t border-gray-200 bg-gray-50 text-xs text-gray-600 flex-shrink-0">
              {allSelectedOptions.length} option{allSelectedOptions.length !== 1 ? 's' : ''} selected
            </div>
          )}
        </div>
      )}
    </div>
  );
}

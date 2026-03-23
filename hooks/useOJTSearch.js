"use client";

import { useState, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { endpoints } from "@/app/utils/constants";
import { searchReports, getOJTFilterOptions } from "@/modules/report/api";

export function useOJTSearch(apiSession) {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [userInitiatedSearch, setUserInitiatedSearch] = useState(false);
  const [searchDates, setSearchDates] = useState({ startDate: null, endDate: null });

  const search = useCallback(async (filters, isUserInitiated = true) => {
    console.log('=== OJT SEARCH FUNCTION CALLED ===');
    console.log('Search function called with params:', filters);
    
    if (!apiSession?.accessToken) {
      console.log('No authentication token available');
      setError('No authentication token available');
      return;
    }

    // Validate search parameters
    if (!filters || typeof filters !== 'object') {
      console.log('Invalid search parameters provided');
      setError('Invalid search parameters provided');
      return;
    }

    // Extract parameters from form data
    const searchType = filters.searchType || 'name';
    const type = filters.type || searchType; // Use type if provided, otherwise use searchType
    const selectFilter = filters.search_filter_id || [];
    const startDate = filters.startDate || '';
    const endDate = filters.endDate || '';

    // Map form parameters to API parameters
    const apiParams = {
      search_type: 'ojt', // This is always 'ojt' for OJT reports
    };

    // Note: type parameter is not sent to API (matching Assessment behavior)
    // The API uses search_type to determine the report type

    // Only include search_filter_id if it's provided and not empty
    if (selectFilter && (Array.isArray(selectFilter) ? selectFilter.length > 0 : selectFilter)) {
      apiParams.search_filter_id = selectFilter;
    }

    // Add optional date parameters (only if they have values)
    if (startDate && startDate.trim() !== '') {
      apiParams.start_date = startDate;
    }
    if (endDate && endDate.trim() !== '') {
      apiParams.end_date = endDate;
    }

    console.log('=== OJT SEARCH API PARAMETERS ===');
    console.log('Form search type:', searchType);
    console.log('Form select filter:', selectFilter);
    console.log('Form start date:', startDate);
    console.log('Form end date:', endDate);
    console.log('API parameters:', apiParams);

    setLoading(true);
    setError(null);
    // Don't clear results here - preserve existing results while loading

    try {
      // Call the search API with proper parameters
      console.log('=== CALLING OJT SEARCH API ===');
      console.log('API parameters:', apiParams);
      
      // Use the searchReports API function
      const response = await searchReports(apiSession, apiParams);
      
      if (response.success) {
        console.log('=== OJT SEARCH API SUCCESS ===');
        console.log('Search results:', response.data);
        
        // Extract OJT data from the response data structure
        let ojtResults = response.data?.data?.ojt_tasklists;
        
        // Try fallback structures if primary extraction fails
        if (!Array.isArray(ojtResults)) {
          if (response.data?.ojt && Array.isArray(response.data.ojt)) {
            ojtResults = response.data.ojt;
          } else if (Array.isArray(response.data?.data)) {
            ojtResults = response.data.data;
          } else if (Array.isArray(response.data)) {
            ojtResults = response.data;
          } else if (response.data?.ojt_tasklists && Array.isArray(response.data.ojt_tasklists)) {
            ojtResults = response.data.ojt_tasklists;
          }
        }
        
        // Ensure ojtResults is always an array
        if (!Array.isArray(ojtResults)) {
          ojtResults = [];
        }
        
        console.log('Extracted OJT results:', ojtResults);
        
        // Extract start_date and end_date from API response
        // The API returns dates at the root level of the response: { message: "...", data: {...}, start_date: "...", end_date: "..." }
        const startDate = response.data?.start_date || null;
        const endDate = response.data?.end_date || null;
        console.log('Extracted dates from API response:', { startDate, endDate });
        setSearchDates({ startDate, endDate });
        
        setResultsDirectly(ojtResults);
      } else {
        console.log('=== OJT SEARCH API ERROR ===');
        console.log('Search error:', response.error);
        setError(response.error || 'Search failed');
        setResults([]);
      }

    } catch (error) {
      console.error('=== OJT SEARCH ERROR ===');
      console.error('Search error:', error);
      
      // Extract error message from response if available
      let errorMessage = error.message || 'An error occurred during search';
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      }
      
      // Handle specific database column errors
      if (errorMessage.includes("publish_status") && errorMessage.includes("Column not found")) {
        errorMessage = "Database configuration error: The OJT tasklists table structure is incorrect. Please contact the administrator. (Missing publish_status column)";
      } else if (errorMessage.includes("Column not found")) {
        errorMessage = "Database configuration error: A required database column is missing. Please contact the administrator.";
      }
      
      setError(errorMessage);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [apiSession?.accessToken]);

  const clearResults = useCallback(() => {
    setResults([]);
    setError(null);
    setUserInitiatedSearch(false);
    setSearchDates({ startDate: null, endDate: null });
  }, []);

  const setResultsDirectly = useCallback((data) => {
    // Ensure data is always an array
    const safeData = Array.isArray(data) ? data : [];
    setResults(safeData);
    setError(null);
    setUserInitiatedSearch(false);
    // Don't clear dates when setting results directly (e.g., from filter changes)
  }, []);

  return {
    results,
    loading,
    error,
    searchDates,
    search,
    clearResults,
    setResultsDirectly
  };
}

export function useOJTFilters(apiSession, onFilterOptionsLoaded) {
  const [filterOptions, setFilterOptions] = useState({
    searchTypes: [
      { value: 'name', label: 'Name' },
      { value: 'tags', label: 'Tags' },
    ],
    selectFilters: [],
    loading: false
  });

  const loadFilterOptions = useCallback(async (searchType) => {
    console.log('=== OJT LOAD FILTER OPTIONS CALLED ===');
    console.log('Search type:', searchType);
    console.log('Session access token available:', !!apiSession?.accessToken);
    
    if (!apiSession?.accessToken) {
      console.log('No authentication token available for filter options');
      return;
    }

    console.log('=== LOADING OJT FILTER OPTIONS ===');
    console.log('Loading filter options for search type:', searchType);

    setFilterOptions(prev => ({ ...prev, loading: true }));

    try {
      // Call the actual API
      console.log('=== CALLING OJT API ===');
      console.log('API call parameters:', { searchType, sessionToken: !!apiSession?.accessToken });

      const response = await getOJTFilterOptions(apiSession, searchType);
      
      console.log('=== OJT API RESPONSE ===');
      console.log('Response success:', response.success);
      console.log('Response data:', response.data);
      console.log('Response error:', response.error);
      
      if (response.success) {
        console.log('=== OJT FILTER OPTIONS LOADED ===');
        console.log('Filter options response:', response.data);
        
        // Extract select filters from API response
        let selectFilters = [];

        if (response.data?.data && Array.isArray(response.data.data)) {
          // If we have an array of OJT data, we need to extract unique tags for the dropdown
          if (searchType === 'tags') {
            console.log('OJT: Extracting unique tags from OJT array for dropdown');
            const uniqueTags = new Set();
            response.data.data.forEach(ojt => {
              if (ojt.tags) {
                // Handle comma-separated tag strings
                if (typeof ojt.tags === 'string') {
                  const tagArray = ojt.tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
                  tagArray.forEach(tag => {
                    uniqueTags.add(tag);
                  });
                } else if (Array.isArray(ojt.tags)) {
                  ojt.tags.forEach(tag => {
                    if (typeof tag === 'string') {
                      uniqueTags.add(tag);
                    } else if (typeof tag === 'object' && tag.name) {
                      uniqueTags.add(tag.name);
                    }
                  });
                }
              }
            });
            
            // Convert Set to array and create filter options
            selectFilters = Array.from(uniqueTags).map(tag => ({
              value: tag,
              label: tag,
              originalId: tag,
              id: tag,
              name: tag,
              title: tag
            }));
            console.log('OJT: Extracted unique tags for dropdown:', selectFilters);
          } else {
            selectFilters = response.data.data.map(item => ({
              value: item.name || item.title || item.id,
              label: item.name || item.title || item.id,
              originalId: item.id,
              id: item.id,
              name: item.name || item.title,
              title: item.name || item.title,
              description: item.description,
              status: item.status,
              tags: item.tags
            }));
          }
        } else if (Array.isArray(response.data)) {
          // If we have an array of OJT data, we need to extract unique tags for the dropdown
          if (searchType === 'tags') {
            console.log('OJT: Extracting unique tags from OJT array (direct data) for dropdown');
            const uniqueTags = new Set();
            response.data.forEach(ojt => {
              if (ojt.tags) {
                // Handle comma-separated tag strings
                if (typeof ojt.tags === 'string') {
                  const tagArray = ojt.tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
                  tagArray.forEach(tag => {
                    uniqueTags.add(tag);
                  });
                } else if (Array.isArray(ojt.tags)) {
                  ojt.tags.forEach(tag => {
                    if (typeof tag === 'string') {
                      uniqueTags.add(tag);
                    } else if (typeof tag === 'object' && tag.name) {
                      uniqueTags.add(tag.name);
                    }
                  });
                }
              }
            });
            
            // Convert Set to array and create filter options
            selectFilters = Array.from(uniqueTags).map(tag => ({
              value: tag,
              label: tag,
              originalId: tag,
              id: tag,
              name: tag,
              title: tag
            }));
            console.log('OJT: Extracted unique tags for dropdown (direct):', selectFilters);
          } else {
            selectFilters = response.data.map(item => ({
              value: item.name || item.title || item.id,
              label: item.name || item.title || item.id,
              originalId: item.id,
              id: item.id,
              name: item.name || item.title,
              title: item.name || item.title,
              description: item.description,
              status: item.status,
              tags: item.tags
            }));
          }
        } else if (response.data?.selectFilters && Array.isArray(response.data.selectFilters)) {
          // If API returns selectFilters directly, check if we need to split tags
          if (searchType === 'tags') {
            console.log('OJT: Processing selectFilters from API response for tags');
            const uniqueTags = new Set();
            response.data.selectFilters.forEach(item => {
              // Handle both string tags and object tags
              if (typeof item === 'string') {
                // Split comma-separated tag strings
                const tagArray = item.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
                tagArray.forEach(tag => uniqueTags.add(tag));
              } else if (typeof item === 'object' && item !== null) {
                // Handle object with tags property
                if (item.tags) {
                  if (typeof item.tags === 'string') {
                    const tagArray = item.tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
                    tagArray.forEach(tag => uniqueTags.add(tag));
                  } else if (Array.isArray(item.tags)) {
                    item.tags.forEach(tag => {
                      if (typeof tag === 'string') {
                        uniqueTags.add(tag);
                      } else if (typeof tag === 'object' && tag.name) {
                        uniqueTags.add(tag.name);
                      }
                    });
                  }
                } else if (item.value || item.label || item.name) {
                  // If it's already a formatted filter option, use it as-is
                  const tagValue = item.value || item.label || item.name;
                  uniqueTags.add(tagValue);
                }
              }
            });
            
            // Convert Set to array and create filter options
            selectFilters = Array.from(uniqueTags).map(tag => ({
              value: tag,
              label: tag,
              originalId: tag,
              id: tag,
              name: tag,
              title: tag
            }));
            console.log('OJT: Extracted unique tags from selectFilters:', selectFilters);
          } else {
            selectFilters = response.data.selectFilters;
          }
        } else {
          console.log('OJT: No data found in response, returning empty filters');
          selectFilters = [];
        }
        
        console.log('Raw OJT select filters before formatting:', selectFilters);
        
        // Format select filters properly with originalId
        // For tags search type, if tags were already split correctly, they should already have the right structure
        // For other search types or if formatting is needed, process them
        let formattedSelectFilters = [];
        
        if (Array.isArray(selectFilters)) {
          // Check if tags were already split correctly (they'll have value, label, originalId)
          const areTagsAlreadySplit = selectFilters.length > 0 && 
            selectFilters.every(item => 
              typeof item === 'object' && 
              item !== null && 
              item.value && 
              item.label && 
              item.originalId
            );
          
          if (areTagsAlreadySplit && searchType === 'tags') {
            // Tags are already split correctly, use them as-is
            console.log('OJT: Tags already split correctly, using as-is');
            formattedSelectFilters = selectFilters;
          } else {
            // Need to format the filters
            formattedSelectFilters = selectFilters.map((item, index) => {
              // If item already has the correct structure, return as-is
              if (typeof item === 'object' && item !== null && item.value && item.label && item.originalId) {
                return item;
              }
              
              if (typeof item === 'string') {
                // For string items, check if it's a comma-separated tag string
                if (searchType === 'tags' && item.includes(',')) {
                  // Split comma-separated tags - this should have been handled earlier, but handle it here as fallback
                  console.warn('OJT: Found comma-separated tag string in formatting step, splitting:', item);
                  const tagArray = item.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
                  // Return array of tag objects - will be flattened later
                  return tagArray.map(tag => ({
                    value: tag,
                    label: tag,
                    originalId: tag,
                    id: tag,
                    name: tag,
                    title: tag
                  }));
                }
                // For string items, use the string as both ID and title
                return { 
                  value: item, 
                  label: item, 
                  originalId: item,
                  id: item,
                  name: item,
                  title: item
                };
              }
              if (typeof item === 'object' && item !== null) {
                // Special handling for OJT tags
                if (searchType === 'tags' || searchType === 'tag') {
                  // For OJT tags, if tags field exists and is comma-separated, split it
                  if (item.tags && typeof item.tags === 'string' && item.tags.includes(',')) {
                    // Split comma-separated tags - this should have been handled earlier, but handle it here as fallback
                    console.warn('OJT: Found comma-separated tags in object, splitting:', item.tags);
                    const tagArray = item.tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
                    // Return array of tag objects - will be flattened later
                    return tagArray.map(tag => ({
                      value: tag,
                      label: tag,
                      originalId: tag,
                      id: tag,
                      name: tag,
                      title: tag
                    }));
                  }
                  // For OJT tags, prioritize tags field (plural) for both value and label
                  const tagName = item.tags || item.tag || item.tagName || item.name || item.title || item.value || `ojt-tag-${index}`;
                  const originalId = item.id || item.originalId || item.custom_id || item.slug || tagName;
                  const value = String(tagName);
                  const label = String(tagName);
                  console.log(`OJT Tag Filter Item ${index}:`, { original: item, originalId, value, label });
                  return { value, label, originalId, id: originalId, name: tagName, title: tagName };
                } else {
                  // For non-tag searches (name), prioritize name field for both value and label
                  const itemName = item.name || item.title || item.label || item.value || `OJT Item ${index + 1}`;
                  const actualId = item.id || item.originalId || item.custom_id || item.slug || itemName;
                  const value = String(itemName);
                  const label = String(itemName);
                  console.log(`OJT Filter Item ${index}:`, { original: item, actualId, value, label, itemName });
                  return { 
                    value, 
                    label, 
                    originalId: actualId, 
                    id: actualId, 
                    name: itemName, 
                    title: itemName,
                    description: item.description,
                    status: item.status,
                    tags: item.tags
                  };
                }
              }
              return { 
                value: `Item ${index + 1}`, 
                label: `Item ${index + 1}`, 
                originalId: null,
                id: null,
                name: `Item ${index + 1}`,
                title: `Item ${index + 1}`
              };
            }).flat(); // Flatten in case any tag splitting returned arrays
          }
        }

        // Validate formatted filters to ensure they have proper structure
        const validatedSelectFilters = formattedSelectFilters.filter(filter => {
          const isValid = filter && 
                         typeof filter === 'object' && 
                         typeof filter.value === 'string' && 
                         typeof filter.label === 'string' &&
                         typeof filter.originalId !== 'undefined' &&
                         filter.value.trim() !== '' &&
                         filter.label.trim() !== '';
          
          if (!isValid) {
            console.warn('Invalid OJT filter item removed:', filter);
          }
          return isValid;
        });

        // Remove duplicates based on value (keep first occurrence)
        const uniqueSelectFilters = [];
        const seenValues = new Set();
        const seenLabels = new Set(); // Also track labels to avoid label duplicates
        
        validatedSelectFilters.forEach((filter, index) => {
          const isValueDuplicate = seenValues.has(filter.value);
          const isLabelDuplicate = seenLabels.has(filter.label);
          
          if (!isValueDuplicate && !isLabelDuplicate) {
            seenValues.add(filter.value);
            seenLabels.add(filter.label);
            uniqueSelectFilters.push(filter);
          } else {
            if (isValueDuplicate) {
              console.log(`Duplicate OJT filter value removed: ${filter.value} (${filter.label}) - value already exists`);
            }
            if (isLabelDuplicate) {
              console.log(`Duplicate OJT filter label removed: ${filter.value} (${filter.label}) - label already exists`);
            }
          }
        });

        console.log(`Original OJT filters: ${validatedSelectFilters.length}, Unique filters: ${uniqueSelectFilters.length}`);
        console.log('OJT Duplicate removal summary:', {
          original: validatedSelectFilters.length,
          unique: uniqueSelectFilters.length,
          removed: validatedSelectFilters.length - uniqueSelectFilters.length
        });

        console.log('Unique OJT select filters:', uniqueSelectFilters);
        console.log('Number of unique OJT filters:', uniqueSelectFilters.length);
        
        const newFilterOptions = {
          searchTypes: [
        { value: 'name', label: 'Name' },
        { value: 'tags', label: 'Tags' },
          ],
          selectFilters: uniqueSelectFilters,
          loading: false
        };

      setFilterOptions(newFilterOptions);

      // Call the callback if provided
      console.log('=== CALLING OJT CALLBACK ===');
      console.log('Callback function available:', !!onFilterOptionsLoaded);
      if (onFilterOptionsLoaded) {
        console.log('Calling onFilterOptionsLoaded with:', { searchType, selectFilters: uniqueSelectFilters });
        onFilterOptionsLoaded(searchType, uniqueSelectFilters);
        console.log('OJT callback called successfully');
      } else {
        console.log('No callback function provided for OJT');
      }
      } else {
        console.error('Failed to load OJT filter options:', response.error);
        
        // Check for specific database column errors
        let errorMessage = response.error || 'Failed to load filter options';
        if (errorMessage.includes("publish_status") && errorMessage.includes("Column not found")) {
          errorMessage = "Database configuration error: The OJT tasklists table structure is incorrect. Please contact the administrator.";
        }
        
        setFilterOptions({
          searchTypes: [
            { value: 'name', label: 'Name' },
            { value: 'tags', label: 'Tags' },
          ],
          selectFilters: [],
          loading: false
        });
        
        // Log the error for debugging
        console.error('OJT Filter Options Error:', errorMessage);
      }

    } catch (error) {
      console.error('Error loading OJT filter options:', error);
      
      // Extract and format error message
      let errorMessage = error.message || 'Failed to load filter options';
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      
      // Handle specific database column errors
      if (errorMessage.includes("publish_status") && errorMessage.includes("Column not found")) {
        errorMessage = "Database configuration error: The OJT tasklists table structure is incorrect. Please contact the administrator.";
      }
      
      setFilterOptions({
        searchTypes: [
          { value: 'name', label: 'Name' },
          { value: 'tags', label: 'Tags' },
        ],
        selectFilters: [],
        loading: false
      });
      
      console.error('OJT Filter Options Exception:', errorMessage);
    }
  }, [apiSession?.accessToken, onFilterOptionsLoaded]);

  const resetFilters = useCallback(() => {
    setFilterOptions({
      searchTypes: [
        { value: 'name', label: 'Name' },
        { value: 'tags', label: 'Tags' },
      ],
      selectFilters: [],
      loading: false
    });
  }, []);

  return {
    filterOptions,
    loadFilterOptions,
    resetFilters
  };
}



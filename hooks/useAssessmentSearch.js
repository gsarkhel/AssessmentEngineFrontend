import { useState, useCallback } from 'react';
import { searchAssessments, getAssessmentFilterOptions, searchAssessmentsAdvanced, searchReports } from '@/modules/report/api';

export const useAssessmentSearch = (apiSession) => {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [searchDates, setSearchDates] = useState({ startDate: null, endDate: null });

  const search = useCallback(async (searchParams) => {
    console.log('=== SEARCH FUNCTION CALLED ===');
    console.log('Search function called with params:', searchParams);
    
    if (!apiSession?.accessToken) {
      console.log('No authentication token available');
      setError('No authentication token available');
      return;
    }

    // Validate search parameters
    if (!searchParams || typeof searchParams !== 'object') {
      console.log('Invalid search parameters provided');
      setError('Invalid search parameters provided');
      return;
    }

    // Extract parameters from form data (searchParams comes from the form)
    const searchType = searchParams.searchType || searchParams.type || 'name';
    const selectFilter = searchParams.search_filter_id;
    const startDate = searchParams.startDate || searchParams.start_date || '';
    const endDate = searchParams.endDate || searchParams.end_date || '';

    // Map form parameters to API parameters
    const apiParams = {
      search_type: 'assessment', // This is always 'assessment' for assessment reports
    };

    // Only include search_filter_id if it's provided and not empty
    if (selectFilter && (Array.isArray(selectFilter) ? selectFilter.length > 0 : selectFilter)) {
      apiParams.search_filter_id = selectFilter;
    }

    // Add optional date parameters
    if (startDate) {
      apiParams.start_date = startDate;
    }
    if (endDate) {
      apiParams.end_date = endDate;
    }

    console.log('=== SEARCH API PARAMETERS ===');
    console.log('Form search type:', searchType);
    console.log('Form select filter:', selectFilter);
    console.log('Form start date:', startDate);
    console.log('Form end date:', endDate);
    console.log('API parameters:', apiParams);

    console.log('Starting search with loading state');
    setLoading(true);
    setError(null);
    // Don't clear results here - preserve existing results while loading

    try {
      // Call the search API with proper parameters
      console.log('=== CALLING SEARCH API ===');
      console.log('API parameters:', apiParams);
      
      // Use the searchReports API function
      const response = await searchReports(apiSession, apiParams);
      
      if (response.success) {
        console.log('=== SEARCH API SUCCESS ===');
        console.log('Search results:', response.data);
        
        // Extract assessments from the response data structure
        let assessments = response.data?.data?.assessments;
        
        // Try fallback structures if primary extraction fails
        if (!Array.isArray(assessments)) {
          if (Array.isArray(response.data?.data)) {
            assessments = response.data.data;
          } else if (Array.isArray(response.data)) {
            assessments = response.data;
          } else if (response.data?.assessments && Array.isArray(response.data.assessments)) {
            assessments = response.data.assessments;
          }
        }
        
        // Ensure assessments is always an array
        if (!Array.isArray(assessments)) {
          assessments = [];
        }
        
        console.log('Extracted assessments:', assessments);
        
        // Extract start_date and end_date from API response
        // The API returns dates at the root level of the response: { message: "...", data: {...}, start_date: "...", end_date: "..." }
        const startDate = response.data?.start_date || null;
        const endDate = response.data?.end_date || null;
        console.log('Extracted dates from API response:', { startDate, endDate });
        setSearchDates({ startDate, endDate });
        
        setResultsDirectly(assessments);
        setPagination(response.pagination || null);
      } else {
        console.log('=== SEARCH API ERROR ===');
        console.log('Search error:', response.error);
        console.log('Error details:', response.details);
        
        // Parse validation errors from API response
        let errorMessage = response.error || 'Search failed';
        
        if (response.details?.errors) {
          // Format validation errors into a readable message
          const errorMessages = [];
          
          // Helper function to format field names (e.g., "end_date" -> "End date")
          const formatFieldName = (field) => {
            return field
              .split('_')
              .map(word => word.charAt(0).toUpperCase() + word.slice(1))
              .join(' ');
          };
          
          Object.keys(response.details.errors).forEach((field) => {
            const fieldErrors = response.details.errors[field];
            const formattedFieldName = formatFieldName(field);
            
            if (Array.isArray(fieldErrors)) {
              fieldErrors.forEach((err) => {
                errorMessages.push(`${formattedFieldName}: ${err}`);
              });
            } else {
              errorMessages.push(`${formattedFieldName}: ${fieldErrors}`);
            }
          });
          
          if (errorMessages.length > 0) {
            errorMessage = errorMessages.join('\n');
          }
        }
        
        setError(errorMessage);
        setResults([]);
      }

    } catch (error) {
      console.error('=== SEARCH ERROR ===');
      console.error('Search error:', error);
      setError(error.message || 'An error occurred during search');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [apiSession]);

  const clearResults = useCallback(() => {
    setResults([]);
    setError(null);
    setPagination(null);
    setSearchDates({ startDate: null, endDate: null });
  }, []);

  const setResultsDirectly = useCallback((data) => {
    // Ensure data is always an array
    const safeData = Array.isArray(data) ? data : [];
    setResults(safeData);
    setError(null);
    setPagination(null);
    // Don't clear dates when setting results directly (e.g., from filter changes)
  }, []);

  return {
    results,
    loading,
    error,
    pagination,
    searchDates,
    search,
    clearResults,
    setResultsDirectly
  };
};

// Hook for managing assessment filter options
export const useAssessmentFilters = (apiSession, onFilterOptionsLoaded) => {
  const [filterOptions, setFilterOptions] = useState({
    searchTypes: [
      { value: 'tags', label: 'Tags' },
      { value: 'name', label: 'Name' }
    ],
    selectFilters: [],
    loading: false
  });

  const loadFilterOptions = useCallback(async (searchType) => {
    console.log('=== ASSESSMENT LOAD FILTER OPTIONS CALLED ===');
    console.log('Search type:', searchType);
    console.log('Session access token available:', !!apiSession?.accessToken);
    
    if (!apiSession?.accessToken) {
      console.log('No authentication token available for filter options');
      return;
    }

    // Convert 'tags' to 'tag' for API call
    const apiSearchType = searchType === 'tags' ? 'tag' : searchType;

    console.log('=== LOADING ASSESSMENT FILTER OPTIONS ===');
    console.log('Loading filter options for search type:', searchType);
    console.log('API search type (converted):', apiSearchType);

    setFilterOptions(prev => ({ ...prev, loading: true }));

    try {
      const response = await getAssessmentFilterOptions(apiSession, apiSearchType);
      
      if (response.success) {
        console.log('=== FILTER OPTIONS LOADED ===');
        console.log('Filter options response:', response.data);
        
        // Extract select filters from API response - handle multiple possible structures
        let selectFilters = [];
        
        // Special handling for Assessment based on search type
        console.log('=== ASSESSMENT DATA EXTRACTION ===');
        
        // For Assessment, the response structure might be different
        if (response.data?.data?.selectFilters) {
          selectFilters = response.data.data.selectFilters;
          console.log('Assessment: Found selectFilters in data.data.selectFilters:', selectFilters);
        } else if (response.data?.selectFilters) {
          selectFilters = response.data.selectFilters;
          console.log('Assessment: Found selectFilters in data.selectFilters:', selectFilters);
        } else if (response.data?.data && Array.isArray(response.data.data)) {
          // If we have an array of assessments, we need to extract tags from them
          if (apiSearchType === 'tag') {
            console.log('Assessment: Extracting tags from assessment array');
            const allTags = [];
            response.data.data.forEach(assessment => {
              if (assessment.tags) {
                // Handle comma-separated tag strings
                if (typeof assessment.tags === 'string') {
                  const tagArray = assessment.tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
                  tagArray.forEach(tag => {
                    allTags.push({ value: tag, label: tag, tag: tag });
                  });
                } else if (Array.isArray(assessment.tags)) {
                  assessment.tags.forEach(tag => {
                    if (typeof tag === 'string') {
                      allTags.push({ value: tag, label: tag, tag: tag });
                    } else if (typeof tag === 'object' && tag.name) {
                      allTags.push({ value: tag.name, label: tag.name, tag: tag.name });
                    }
                  });
                }
              }
            });
            selectFilters = allTags;
            console.log('Assessment: Extracted tags from assessments:', selectFilters);
          } else {
            selectFilters = response.data.data;
            console.log('Assessment: Found array data in data.data:', selectFilters);
          }
        } else if (Array.isArray(response.data)) {
          // If we have an array of assessments, we need to extract tags from them
          if (apiSearchType === 'tag') {
            console.log('Assessment: Extracting tags from assessment array (direct data)');
            const allTags = [];
            response.data.forEach(assessment => {
              if (assessment.tags) {
                // Handle comma-separated tag strings
                if (typeof assessment.tags === 'string') {
                  const tagArray = assessment.tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
                  tagArray.forEach(tag => {
                    allTags.push({ value: tag, label: tag, tag: tag });
                  });
                } else if (Array.isArray(assessment.tags)) {
                  assessment.tags.forEach(tag => {
                    if (typeof tag === 'string') {
                      allTags.push({ value: tag, label: tag, tag: tag });
                    } else if (typeof tag === 'object' && tag.name) {
                      allTags.push({ value: tag.name, label: tag.name, tag: tag.name });
                    }
                  });
                }
              }
            });
            selectFilters = allTags;
            console.log('Assessment: Extracted tags from assessments (direct data):', selectFilters);
          } else {
            selectFilters = response.data;
            console.log('Assessment: Found array data in data:', selectFilters);
          }
        } else if (response.data?.data && typeof response.data.data === 'object') {
          // Handle case where data.data is an object with different structure
          const dataObj = response.data.data;
          console.log('Assessment: data.data is object:', dataObj);
          
          // Try to extract from common object structures
          if (dataObj.tags && Array.isArray(dataObj.tags)) {
            selectFilters = dataObj.tags;
            console.log('Assessment: Found tags array:', selectFilters);
          } else if (dataObj.items && Array.isArray(dataObj.items)) {
            selectFilters = dataObj.items;
            console.log('Assessment: Found items array:', selectFilters);
          } else {
            // Convert object to array if it has properties
            selectFilters = Object.keys(dataObj).map(key => ({
              value: key,
              label: dataObj[key] || key
            }));
            console.log('Assessment: Converted object keys to array:', selectFilters);
          }
        }
        
        console.log('Raw selectFilters before formatting:', selectFilters);
        
        // Format select filters properly with originalId
        const formattedSelectFilters = Array.isArray(selectFilters) 
          ? selectFilters.map((item, index) => {
              if (typeof item === 'string') {
                return { value: item, label: item, originalId: item };
              }
              if (typeof item === 'object' && item !== null) {
                // Special handling for assessment tags
                if (searchType === 'tag') {
                  // For assessment tags, prioritize tag-related fields
                  const originalId = item.id || item.value || item.tag || item.tagName || item.name || `assessment-tag-${index}`;
                  const value = String(item.tag || item.tagName || item.value || item.name || `assessment-tag-${index}`);
                  const label = String(item.tag || item.tagName || item.name || item.value || `Assessment Tag ${index + 1}`);
                  console.log(`Assessment Tag Filter Item ${index}:`, { original: item, originalId, value, label });
                  return { value, label, originalId };
                } else {
                  // For non-tag searches
                  const originalId = item.id || item.value || item.name || item.title || `item-${index}`;
                  const value = String(item.name || item.title || item.value || `item-${index}`);
                  const label = String(item.name || item.title || item.label || item.value || `Item ${index + 1}`);
                  return { value, label, originalId };
                }
              }
              return { value: `item-${index}`, label: `Item ${index + 1}`, originalId: `item-${index}` };
            })
          : [];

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
            console.warn('Invalid filter item removed:', filter);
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
              console.log(`Duplicate filter value removed: ${filter.value} (${filter.label}) - value already exists`);
            }
            if (isLabelDuplicate) {
              console.log(`Duplicate filter label removed: ${filter.value} (${filter.label}) - label already exists`);
            }
          }
        });

        console.log(`Original filters: ${validatedSelectFilters.length}, Unique filters: ${uniqueSelectFilters.length}`);
        console.log('Duplicate removal summary:', {
          original: validatedSelectFilters.length,
          unique: uniqueSelectFilters.length,
          removed: validatedSelectFilters.length - uniqueSelectFilters.length
        });

        console.log('Unique select filters:', uniqueSelectFilters);
        console.log('Number of unique filters:', uniqueSelectFilters.length);

        const newFilterOptions = {
          searchTypes: [
            { value: 'tags', label: 'Tags' },
            { value: 'name', label: 'Name' }
          ],
          selectFilters: uniqueSelectFilters,
        loading: false
        };
      
        setFilterOptions(newFilterOptions);
      
        // Call the callback if provided
      if (onFilterOptionsLoaded) {
          onFilterOptionsLoaded(searchType, formattedSelectFilters);
        }
      } else {
        console.error('Failed to load filter options:', response.error);
        setFilterOptions(prev => ({ ...prev, loading: false }));
      }
    } catch (error) {
      console.error('Error loading filter options:', error);
      setFilterOptions(prev => ({ ...prev, loading: false }));
    }
  }, [apiSession, onFilterOptionsLoaded]);

  const resetFilters = useCallback(() => {
    setFilterOptions({
      searchTypes: [
        { value: 'tags', label: 'Tags' },
        { value: 'name', label: 'Name' }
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
};
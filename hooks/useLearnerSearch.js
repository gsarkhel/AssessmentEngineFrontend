import { useState, useCallback } from 'react';
import { searchReports, getLearnerFilterOptions } from '@/modules/report/api';

export const useLearnerSearch = (apiSession) => {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchDates, setSearchDates] = useState({ startDate: null, endDate: null });

  const search = useCallback(async (searchParams) => {
    console.log('=== LEARNER SEARCH FUNCTION CALLED ===');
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

    // Extract parameters from form data
    const searchType = searchParams.searchType || 'name';
    const selectFilter = searchParams.selectFilter || [];
    const startDate = searchParams.startDate || '';
    const endDate = searchParams.endDate || '';

    // Map form parameters to API parameters
    const apiParams = {
      search_type: 'learner', // This is always 'learner' for learner reports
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

    console.log('=== LEARNER SEARCH API PARAMETERS ===');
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
      console.log('=== CALLING LEARNER SEARCH API ===');
      console.log('API parameters:', apiParams);
      
      // Use the searchReports API function
      const response = await searchReports(apiSession, apiParams);
      
      if (response.success) {
        console.log('=== LEARNER SEARCH API SUCCESS ===');
        console.log('Search results:', response.data);
        console.log('Response data structure:', {
          hasData: !!response.data,
          hasDataData: !!response.data?.data,
          hasLearners: !!response.data?.data?.learners,
          isDataArray: Array.isArray(response.data),
          dataKeys: response.data ? Object.keys(response.data) : []
        });
        
        // Extract learner data from the response data structure
        // API response structure: { message: "...", data: { learners: [...], assessments: [...], ojt_tasklists: [...] } }
        let learnerResults = [];
        
        // Check for nested data.learners structure (most common)
        if (response.data?.data?.learners && Array.isArray(response.data.data.learners)) {
          learnerResults = response.data.data.learners;
          console.log('Found learners in response.data.data.learners');
        } 
        // Check for direct learners property
        else if (response.data?.learners && Array.isArray(response.data.learners)) {
          learnerResults = response.data.learners;
          console.log('Found learners in response.data.learners');
        } 
        // Check if data itself is an array of learners
        else if (Array.isArray(response.data)) {
          learnerResults = response.data;
          console.log('Found learners as direct array in response.data');
        } 
        // Check for nested data.data array
        else if (response.data?.data && Array.isArray(response.data.data)) {
          learnerResults = response.data.data;
          console.log('Found learners in response.data.data array');
        }
        
        // Ensure learnerResults is always an array
        if (!Array.isArray(learnerResults)) {
          learnerResults = [];
          console.warn('No learners found in response, setting empty array');
        }
        
        console.log('Extracted learner results:', learnerResults);
        console.log('Number of learners found:', learnerResults.length);
        
        // Extract start_date and end_date from API response
        // The API returns dates at the root level of the response: { message: "...", data: {...}, start_date: "...", end_date: "..." }
        const startDate = response.data?.start_date || null;
        const endDate = response.data?.end_date || null;
        console.log('Extracted dates from API response:', { startDate, endDate });
        setSearchDates({ startDate, endDate });
        
        setResults(learnerResults);
      } else {
        console.log('=== LEARNER SEARCH API ERROR ===');
        console.log('Search error:', response.error);
        setError(response.error || 'Search failed');
        setResults([]);
      }

    } catch (error) {
      console.error('=== LEARNER SEARCH ERROR ===');
      console.error('Search error:', error);
      setError(error.message || 'An error occurred during search');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [apiSession?.accessToken]);

  const clearResults = useCallback(() => {
    console.log('=== CLEARING LEARNER RESULTS ===');
    setResults([]);
    setError(null);
    setSearchDates({ startDate: null, endDate: null });
  }, []);

  const setResultsDirectly = useCallback((data) => {
    // Ensure data is always an array
    const safeData = Array.isArray(data) ? data : [];
    setResults(safeData);
    setError(null);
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
};

// Hook for managing learner filter options
export const useLearnerFilters = (apiSession, onFilterOptionsLoaded) => {
  const [filterOptions, setFilterOptions] = useState({
    searchTypes: [
      { value: 'name', label: 'Name' },
      { value: 'id', label: 'ID' }
    ],
    selectFilters: [],
    loading: false
  });

  const loadFilterOptions = useCallback(async (searchType) => {
    if (!apiSession?.accessToken) {
      console.log('No authentication token available for filter options');
      return;
    }

    console.log('=== LOADING LEARNER FILTER OPTIONS ===');
    console.log('Loading filter options for search type:', searchType);

    setFilterOptions(prev => ({ ...prev, loading: true }));

    try {
      // Call the actual API
      console.log('=== CALLING LEARNER API ===');
      console.log('API call parameters:', { searchType, sessionToken: !!apiSession?.accessToken });

      const response = await getLearnerFilterOptions(apiSession, searchType);
      
      console.log('=== LEARNER API RESPONSE ===');
      console.log('Response success:', response.success);
      console.log('Response data:', response.data);
      console.log('Response error:', response.error);
      
      if (response.success) {
        console.log('=== LEARNER FILTER OPTIONS LOADED ===');
        console.log('Filter options response:', response.data);
        
        // Extract select filters from API response
        let selectFilters = [];
        
        // Helper function to format filter items based on search type
        const formatFilterItem = (item) => {
          // For 'id' search type, prioritize ID fields for both value and label
          if (searchType === 'id') {
            const idValue = item.id || item.studentId || item.learnerId || item.userId || item.value || '';
            return {
              value: String(idValue),
              label: String(idValue),
              originalId: item.id || item.studentId || item.learnerId || item.userId || idValue
            };
          }
          // For 'name' search type, use name field
          return {
            value: item.name || item.id || item.value || '',
            label: item.name || item.id || item.value || '',
            originalId: item.id || item.studentId || item.learnerId || item.userId
          };
        };
        
        if (response.data?.data && Array.isArray(response.data.data)) {
          selectFilters = response.data.data.map(formatFilterItem);
        } else if (Array.isArray(response.data)) {
          selectFilters = response.data.map(formatFilterItem);
        } else if (response.data?.selectFilters && Array.isArray(response.data.selectFilters)) {
          // Format selectFilters array based on search type
          selectFilters = response.data.selectFilters.map(formatFilterItem);
        } else if (response.data?.data?.selectFilters && Array.isArray(response.data.data.selectFilters)) {
          selectFilters = response.data.data.selectFilters.map(formatFilterItem);
        } else {
          console.log('Learner: No data found in response, returning empty filters');
          selectFilters = [];
        }
        
        console.log('Processed Learner select filters:', selectFilters);
        
        const newFilterOptions = {
          searchTypes: [
            { value: 'name', label: 'Name' },
            { value: 'id', label: 'ID' }
          ],
          selectFilters: selectFilters,
          loading: false
        };
        
        setFilterOptions(newFilterOptions);

      // Call the callback if provided
      console.log('=== CALLING LEARNER CALLBACK ===');
      console.log('Callback function available:', !!onFilterOptionsLoaded);
      if (onFilterOptionsLoaded) {
        console.log('Calling onFilterOptionsLoaded with:', { searchType, selectFilters });
        onFilterOptionsLoaded(searchType, selectFilters);
        console.log('Learner callback called successfully');
      } else {
        console.log('No callback function provided for Learner');
      }
      } else {
        console.error('Failed to load Learner filter options:', response.error);
        setFilterOptions({
          searchTypes: [
            { value: 'name', label: 'Name' },
            { value: 'id', label: 'ID' }
          ],
          selectFilters: [],
          loading: false
        });
      }

    } catch (error) {
      console.error('Error loading learner filter options:', error);
      setFilterOptions({
        searchTypes: [
          { value: 'name', label: 'Name' },
          { value: 'id', label: 'ID' }
        ],
        selectFilters: [],
        loading: false
      });
    }
  }, [apiSession, onFilterOptionsLoaded]);

  const resetFilters = useCallback(() => {
    console.log('=== RESETTING LEARNER FILTERS ===');
    setFilterOptions({
      searchTypes: [
        { value: 'name', label: 'Name' },
        { value: 'id', label: 'ID' }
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
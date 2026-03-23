"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";
import { useLearnerSearch, useLearnerFilters } from "@/hooks/useLearnerSearch";
import LearnerSearchForm from "@/components/LearnerSearchForm";
import LearnerResultsList from "@/components/LearnerResultsList";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorMessage from "@/components/ErrorMessage";
import { setBackNavigation } from "@/store/slices/global";
import { useDispatch } from "react-redux";

export default function LearnerReportPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();
  const dispatch = useDispatch();
  
  // Use unified authentication method detection
  const {
    authMethod,
    isAuthenticated,
    isLoading: authLoading,
    error: authError,
    userInfo,
    isNextAuth,
    isWorkday,
    nextAuthSession
  } = useAuthMethod();
  
  // API Session state
  const [apiSession, setApiSession] = useState(null);
  
  // Update apiSession whenever authentication data changes
  useEffect(() => {
    const session = getApiSession({ isNextAuth, isWorkday, session: nextAuthSession, userInfo });
    setApiSession(session);
  }, [isNextAuth, isWorkday, nextAuthSession, userInfo]);

  // Back navigation
  useEffect(() => {
    dispatch(
      setBackNavigation({
        isBackEnable: true,
        label: "Back to Learner Reports",
      })
    );
  }, [dispatch]);

  // Custom hooks
  const {
    results,
    loading,
    error,
    search,
    clearResults,
    setResultsDirectly,
    searchDates,
  } = useLearnerSearch(apiSession);

  // Clear results on mount
  useEffect(() => {
    clearResults();
  }, [clearResults]);

  const [filters, setFilters] = useState({
    searchType: "name",
    selectFilter: [],
    startDate: "",
    endDate: "",
  });
  const [validationError, setValidationError] = useState("");
  const lastSyncedQuery = useRef(null);
  const isInitialLoad = useRef(true); // guard for auto-filtering

  // Helper to keep result building logic consistent (URL hydration + live select)
  const buildResultsFromSelection = useCallback((selectedValues, availableFilters) => {
    const available = Array.isArray(availableFilters) ? availableFilters : [];
    const selected = Array.isArray(selectedValues) ? selectedValues : [];

    if (selected.length === 0) {
      return [];
    }

    // Normalize selected values - keep original case for exact matching
    const normalizedSelected = selected.map((value) => (value ?? "").toString());
    const normalizedSelectedLower = normalizedSelected.map((v) => v.toLowerCase());

    const filtered =
      available.filter((filter) => {
        const value = (filter.value ?? filter.label ?? "").toString();
        const valueLower = value.toLowerCase();
        const label = (filter.label ?? filter.value ?? "").toString();
        const labelLower = label.toLowerCase();
        const originalId = (filter.originalId ?? filter.id ?? "").toString();
        const originalIdLower = originalId.toLowerCase();

        return normalizedSelectedLower.some(
          (sel) => 
            sel === valueLower || 
            sel === labelLower || 
            (originalIdLower && sel === originalIdLower) ||
            // Also check exact match (case-sensitive) for IDs
            (originalId && normalizedSelected.includes(originalId)) ||
            (value && normalizedSelected.includes(value))
        );
      }) || [];

    return filtered.map((filter) => ({
      id: filter.originalId || filter.value,
      name: filter.label || filter.value,
      ...filter,
    }));
  }, []);

  // ✅ Callback must come before useLearnerFilters
  const handleFilterOptionsLoaded = useCallback((searchType, selectFilters) => {
    console.log("=== FILTER OPTIONS LOADED ===", searchType);

    if (isInitialLoad.current) {
      const urlSelectFilter = searchParams.get("selectFilter")
        ? searchParams.get("selectFilter").split(",")
        : [];
      const urlStartDate = searchParams.get("startDate") || "";
      const urlEndDate = searchParams.get("endDate") || "";

      if (urlSelectFilter.length > 0) {
        console.log("=== AUTO-FILTERING ON FIRST LOAD ===", urlSelectFilter);
        
        // For ID search type, we need to trigger actual API search
        // For name search type, we can use filter options directly
        if (searchType === 'id') {
          // Find matching filter options to get originalId
          const searchFilterIds = [];
          urlSelectFilter.forEach((selectedValue) => {
            const selectedValueStr = String(selectedValue || "").toLowerCase().trim();
            const matchingOption = selectFilters.find((option) => {
              const optionValue = String(option.value || "").toLowerCase().trim();
              const optionLabel = String(option.label || "").toLowerCase().trim();
              const originalId = String(option.originalId || "").toLowerCase().trim();
              return (
                optionValue === selectedValueStr ||
                optionLabel === selectedValueStr ||
                originalId === selectedValueStr ||
                optionValue === selectedValueStr ||
                String(option.value || "") === selectedValue
              );
            });

            if (matchingOption?.originalId) {
              searchFilterIds.push(matchingOption.originalId);
            } else if (selectedValue) {
              // If no match found, use the value directly (might be an ID)
              searchFilterIds.push(selectedValue);
            }
          });

          // Trigger actual search API call
          if (searchFilterIds.length > 0 || urlStartDate || urlEndDate) {
            console.log("=== TRIGGERING AUTO-SEARCH FOR ID ===", { searchFilterIds, urlStartDate, urlEndDate });
            const searchPayload = {
              searchType: searchType,
              startDate: urlStartDate,
              endDate: urlEndDate,
            };
            if (searchFilterIds.length > 0) {
              searchPayload.selectFilter = searchFilterIds;
            }
            search(searchPayload, true);
          }
        } else {
          // For name and other search types, build results from filter options
          const resultsData = buildResultsFromSelection(urlSelectFilter, selectFilters);
          setResultsDirectly(resultsData);
          setFilters((prev) => ({ ...prev, selectFilter: urlSelectFilter }));
        }
      }

      isInitialLoad.current = false;
    } else {
      // On subsequent filter option loads, update results if filters are selected
      if (filters.selectFilter?.length > 0 && selectFilters?.length > 0) {
        const resultsData = buildResultsFromSelection(filters.selectFilter, selectFilters);
        setResultsDirectly(resultsData);
      } else {
        // only clear results on subsequent loads if no filters selected
        setResultsDirectly([]);
      }
    }
  }, [searchParams, search, filters.selectFilter, buildResultsFromSelection, setResultsDirectly, setFilters]);

  const { filterOptions, loadFilterOptions, resetFilters } = useLearnerFilters(
    apiSession,
    handleFilterOptionsLoaded
  );

  // Sync filters from URL params
  useEffect(() => {
    if (!apiSession?.accessToken) {
      console.log("⚠️ Session not ready, skipping loadFilterOptions");
      return;
    }

    const currentQuery = searchParams.toString();
    if (lastSyncedQuery.current === currentQuery) {
      return;
    }

    lastSyncedQuery.current = currentQuery;

    const searchType = searchParams.get("searchType") || "name";
    const selectFilterParam = searchParams.get("selectFilter") || "";
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";

    const selectFilter = selectFilterParam ? selectFilterParam.split(",") : [];
    const newFilters = { searchType, selectFilter, startDate, endDate };

    console.log("=== INIT FILTERS FROM URL ===", newFilters);
    setFilters(newFilters);

    if (searchType) {
      console.log("=== CALLING loadFilterOptions ===", searchType);
      loadFilterOptions(searchType);
    }

    // ✅ AUTO SEARCH CASES
    if (selectFilter.length > 0) {
      // For ID search type, handleSelectFilterChange will trigger API search
      // For name search type, handleFilterOptionsLoaded will handle it
      // This is handled in handleFilterOptionsLoaded callback
    } 
    else if (startDate && endDate) {
      console.log("=== AUTO SEARCH: DATE RANGE ===");
      handleSearch({
        searchType: searchType,
        selectFilter: [],
        startDate,
        endDate,
      });
    } 
    else {
      setResultsDirectly([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiSession, searchParams, loadFilterOptions, setResultsDirectly]);

  // Handle search type change
  const handleSearchTypeChange = (searchType) => {
    setFilters((prev) => ({ ...prev, searchType, selectFilter: [] }));
    setValidationError("");
    setResultsDirectly([]);
    if (searchType) {
      loadFilterOptions(searchType);
    } else {
      resetFilters();
    }
  };

  // Get today's date in YYYY-MM-DD format
  const getTodayDate = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Validate that date is complete (YYYY-MM-DD format)
  const isCompleteDate = (dateString) => {
    if (!dateString) return true; // Empty is valid (optional field)
    // Check if date matches YYYY-MM-DD format exactly
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    return datePattern.test(dateString);
  };

  // Validate date values and check against today
  const validateDateRange = (startDate, endDate) => {
    const errors = [];
    
    if (startDate) {
      const start = new Date(startDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      start.setHours(0, 0, 0, 0);
      
      if (start > today) {
        const todayStr = getTodayDate();
        errors.push(`Start Date cannot be greater than today. Valid range: 1900-01-01 to ${todayStr}`);
      }
    }
    
    if (endDate) {
      const end = new Date(endDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      end.setHours(0, 0, 0, 0);
      
      if (end > today) {
        const todayStr = getTodayDate();
        const minDate = startDate ? (() => {
          const start = new Date(startDate);
          start.setDate(start.getDate() + 1);
          return start.toISOString().split('T')[0];
        })() : "1900-01-01";
        errors.push(`End Date must be less than  or equal to today. Valid range: ${minDate} to ${todayStr}`);
      }
    }
    
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      start.setHours(0, 0, 0, 0);
      end.setHours(0, 0, 0, 0);
      
      if (end <= start) {
        const minDate = (() => {
          const start = new Date(startDate);
          start.setDate(start.getDate() + 1);
          return start.toISOString().split('T')[0];
        })();
        const todayStr = getTodayDate();
        errors.push(`End Date must be greater than Start Date. Valid range: ${minDate} to ${todayStr}`);
      }
    }
    
    return errors;
  };

  // Handle select filter change
  const handleSelectFilterChange = (selectedFilters, availableSelectFilters = null) => {
    console.log("handleSelectFilterChange called with:", selectedFilters);

    if (!selectedFilters || selectedFilters.length === 0) {
      setResultsDirectly([]);
      setFilters((prev) => ({ ...prev, selectFilter: [] }));
      return;
    }

    // Validate dates before showing results
    if (filters.startDate && !isCompleteDate(filters.startDate)) {
      const today = getTodayDate();
      setValidationError(`Start Date must be a complete date (YYYY-MM-DD). Valid range: 1900-01-01 to ${today}`);
      setResultsDirectly([]);
      setFilters((prev) => ({ ...prev, selectFilter: selectedFilters }));
      return;
    }
    
    if (filters.endDate && !isCompleteDate(filters.endDate)) {
      const today = getTodayDate();
      const minDate = filters.startDate ? (() => {
        const start = new Date(filters.startDate);
        start.setDate(start.getDate() + 1);
        return start.toISOString().split('T')[0];
      })() : "1900-01-01";
      setValidationError(`End Date must be a complete date (YYYY-MM-DD). Valid range: ${minDate} to ${today}`);
      setResultsDirectly([]);
      setFilters((prev) => ({ ...prev, selectFilter: selectedFilters }));
      return;
    }
    
    // Validate date ranges
    const dateErrors = validateDateRange(filters.startDate, filters.endDate);
    if (dateErrors.length > 0) {
      setValidationError(dateErrors[0]);
      setResultsDirectly([]);
      setFilters((prev) => ({ ...prev, selectFilter: selectedFilters }));
      return;
    }

    // Update filters state
    const updatedFilters = {
      ...filters,
      selectFilter: selectedFilters,
    };
    setFilters(updatedFilters);

    // Get current search type
    const currentSearchType = filters.searchType || "name";

    // If dates are present, call search API instead of local filtering
    const hasStartDate = filters.startDate && filters.startDate.trim() !== "";
    const hasEndDate = filters.endDate && filters.endDate.trim() !== "";
    if (hasStartDate || hasEndDate) {
      console.log("=== DATES PRESENT, CALLING SEARCH API ===");
      handleSearch(updatedFilters);
      return;
    }

    // For ID search type, trigger API search immediately
    if (currentSearchType === 'id') {
      console.log("ID search type detected, triggering API search immediately");
      
      // Extract IDs from selected filters
      const searchFilterIds = [];
      const filtersToUse = availableSelectFilters || filterOptions?.selectFilters || [];
      
      selectedFilters.forEach((selectedValue) => {
        if (selectedValue) {
          // Try to find matching option to get originalId
          if (filtersToUse.length > 0) {
            const selectedValueStr = String(selectedValue || "").trim();
            const selectedValueStrLower = selectedValueStr.toLowerCase();
            
            const matchingOption = filtersToUse.find(
              (option) => {
                const optionValue = String(option.value || "").trim();
                const optionValueLower = optionValue.toLowerCase();
                const optionLabel = String(option.label || "").trim();
                const optionLabelLower = optionLabel.toLowerCase();
                const originalId = String(option.originalId || "").trim();
                const originalIdLower = originalId.toLowerCase();
                
                return (
                  optionValue === selectedValueStr ||
                  optionValueLower === selectedValueStrLower ||
                  originalId === selectedValueStr ||
                  originalIdLower === selectedValueStrLower ||
                  optionLabel === selectedValueStr ||
                  optionLabelLower === selectedValueStrLower
                );
              }
            );

            if (matchingOption?.originalId) {
              searchFilterIds.push(matchingOption.originalId);
            } else {
              // Use the selected value directly (it's already an ID)
              searchFilterIds.push(selectedValue);
            }
          } else {
            // No filter options loaded, use selected value directly
            searchFilterIds.push(selectedValue);
          }
        }
      });

      // Trigger search API immediately
      if (searchFilterIds.length > 0) {
        const searchPayload = {
          searchType: currentSearchType,
          startDate: filters.startDate || "",
          endDate: filters.endDate || "",
          selectFilter: searchFilterIds
        };
        
        console.log("=== TRIGGERING IMMEDIATE SEARCH FOR ID ===", searchPayload);
        search(searchPayload, true);
      }
      
      setValidationError("");
      return;
    }

    // For name search type, use filter options directly
    // Use provided selectFilters or fall back to filterOptions state
    const filtersToUse = availableSelectFilters || filterOptions?.selectFilters || [];

    if (!filtersToUse.length) {
      setResultsDirectly([]);
      return;
    }

    const resultsData = buildResultsFromSelection(
      selectedFilters,
      filtersToUse
    );

    console.log("Learner filtered results:", resultsData);
    setResultsDirectly(resultsData);
    setValidationError("");
  };

  // Handle search action
  const handleSearch = (newFilters) => {
    // Validate dates are complete before searching
    if (newFilters.startDate && !isCompleteDate(newFilters.startDate)) {
      const today = getTodayDate();
      setValidationError(`Start Date must be a complete date (YYYY-MM-DD). Valid range: 1900-01-01 to ${today}`);
      setResultsDirectly([]);
      clearResults();
      return;
    }
    
    if (newFilters.endDate && !isCompleteDate(newFilters.endDate)) {
      const today = getTodayDate();
      const minDate = newFilters.startDate ? (() => {
        const start = new Date(newFilters.startDate);
        start.setDate(start.getDate() + 1);
        return start.toISOString().split('T')[0];
      })() : "1900-01-01";
      setValidationError(`End Date must be a complete date (YYYY-MM-DD). Valid range: ${minDate} to ${today}`);
      setResultsDirectly([]);
      clearResults();
      return;
    }
    
    // Validate date ranges
    const dateErrors = validateDateRange(newFilters.startDate, newFilters.endDate);
    if (dateErrors.length > 0) {
      setValidationError(dateErrors[0]);
      setResultsDirectly([]);
      clearResults();
      return;
    }

    const currentSearchType = newFilters.searchType || "name";
    const searchFilterIds = [];

    // Check if dates are provided
    const hasStartDate = newFilters.startDate && newFilters.startDate.trim() !== "";
    const hasEndDate = newFilters.endDate && newFilters.endDate.trim() !== "";
    const hasBothDates = hasStartDate && hasEndDate;
    const hasAnyDate = hasStartDate || hasEndDate;
    const hasSelectFilter = newFilters.selectFilter?.length > 0;

    // If using date-only search (no selectFilter), require BOTH dates
    if (!hasSelectFilter && hasAnyDate && !hasBothDates) {
      setValidationError("Both start date and end date are required for date range search.");
      setResultsDirectly([]);
      clearResults();
      return;
    }

    // If no filters and no dates, show error
    if (!hasSelectFilter && !hasAnyDate) {
      setValidationError("Please select at least one learner or provide date range.");
      setResultsDirectly([]);
      clearResults();
      return;
    }

    // Process selectFilter if provided
    if (hasSelectFilter) {
      // For ID search type, prioritize using selected values directly
      if (currentSearchType === 'id') {
        newFilters.selectFilter.forEach((selectedValue) => {
          if (selectedValue) {
            // Try to find matching option to get originalId
            if (Array.isArray(filterOptions?.selectFilters) && filterOptions.selectFilters.length > 0) {
              const selectedValueStr = String(selectedValue || "").trim();
              const selectedValueStrLower = selectedValueStr.toLowerCase();
              
              const matchingOption = filterOptions.selectFilters.find(
                (option) => {
                  const optionValue = String(option.value || "").trim();
                  const optionValueLower = optionValue.toLowerCase();
                  const optionLabel = String(option.label || "").trim();
                  const optionLabelLower = optionLabel.toLowerCase();
                  const originalId = String(option.originalId || "").trim();
                  const originalIdLower = originalId.toLowerCase();
                  
                  return (
                    optionValue === selectedValueStr ||
                    optionValueLower === selectedValueStrLower ||
                    originalId === selectedValueStr ||
                    originalIdLower === selectedValueStrLower ||
                    optionLabel === selectedValueStr ||
                    optionLabelLower === selectedValueStrLower
                  );
                }
              );

              if (matchingOption?.originalId) {
                searchFilterIds.push(matchingOption.originalId);
              } else {
                // Use the selected value directly (it's already an ID)
                searchFilterIds.push(selectedValue);
              }
            } else {
              // No filter options loaded, use selected value directly
              searchFilterIds.push(selectedValue);
            }
          }
        });
      } else {
        // For name search type, use filter options matching
        if (Array.isArray(filterOptions?.selectFilters) && filterOptions.selectFilters.length > 0) {
          newFilters.selectFilter.forEach((selectedValue) => {
            const selectedValueStr = String(selectedValue || "").trim();
            const selectedValueStrLower = selectedValueStr.toLowerCase();
            
            const matchingOption = filterOptions.selectFilters.find(
              (option) => {
                const optionValue = String(option.value || "").trim();
                const optionValueLower = optionValue.toLowerCase();
                const optionLabel = String(option.label || "").trim();
                const optionLabelLower = optionLabel.toLowerCase();
                const originalId = String(option.originalId || "").trim();
                const originalIdLower = originalId.toLowerCase();
                
                return (
                  optionValueLower === selectedValueStrLower ||
                  optionLabelLower === selectedValueStrLower ||
                  originalIdLower === selectedValueStrLower ||
                  optionValueLower.includes(selectedValueStrLower) ||
                  optionLabelLower.includes(selectedValueStrLower)
                );
              }
            );

            if (matchingOption?.originalId) {
              searchFilterIds.push(matchingOption.originalId);
            }
          });
        }
      }

      // Fallback: Use IDs from existing results if matching failed (only for name search)
      if (searchFilterIds.length === 0 && currentSearchType !== 'id' && results && results.length > 0) {
        searchFilterIds.push(...results.map((r) => r.id || r.studentId || r.learnerId).filter(Boolean));
        console.log("Using IDs from existing results:", searchFilterIds);
      }
    }

    setValidationError("");
    setFilters(newFilters);

    const searchPayload = {
      searchType: currentSearchType,
    };

    // Only include dates if both have values (don't send empty strings or partial dates)
    if (hasBothDates) {
      searchPayload.startDate = newFilters.startDate;
      searchPayload.endDate = newFilters.endDate;
    }

    // Only include selectFilter if we have filter IDs
    // If only dates are provided, selectFilter will be empty/undefined and API should return all learners in date range
    if (searchFilterIds && searchFilterIds.length > 0) {
      searchPayload.selectFilter = searchFilterIds;
    }

    console.log("=== LEARNER SEARCH PAYLOAD ===", {
      searchType: currentSearchType,
      searchFilterIds: searchFilterIds,
      searchPayload: searchPayload,
      hasSelectFilter: hasSelectFilter,
      hasBothDates: hasBothDates,
      hasAnyDate: hasAnyDate
    });

    search(searchPayload, true);
  };

  // Add report to schedule
  const handleAddReportToSchedule = () => {
    const learnerIds = results.map((r) => r.id).join(",");
    const queryParams = new URLSearchParams();
    if (learnerIds) queryParams.set("learnerIds", learnerIds);
    router.push(
      `/dashboard/reports/email-scheduler/learner${
        queryParams.toString() ? "?" + queryParams.toString() : ""
      }`
    );
  };

  
  // Show loading while checking authentication
  if (authLoading || status === "loading") {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated || (!apiSession && !userInfo)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Authentication Required</h1>
          <p className="text-gray-600 mb-4">Please log in to access this page.</p>
          <button 
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.location.href = '/login';
              }
            }}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 bg-gray-50 " style={{ overflowY: "auto" , height: "calc(100vh - 100px)", paddingRight: "10px"}}>
      <div className=" mx-auto pr-6 pl-6">
        {/* Action Button */}
        {/* <div className="mb-4 flex items-center justify-between">
          {results.length > 0 && (
            <button onClick={handleAddReportToSchedule} className="button_gen">
              Add Report to Schedule
            </button>
          )}
        </div> */}

        {/* Search Form */}
        <LearnerSearchForm
          filters={filters}
          filterOptions={filterOptions}
          onSearchTypeChange={handleSearchTypeChange}
          onSelectFilterChange={handleSelectFilterChange}
          onSearch={handleSearch}
        />

        {/* Results */}
        <div className="mt-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4">
            Result {results.length > 0 && `(${results.length})`}
          </h2>

          {loading && <LoadingSpinner message="Loading results..." />}
          {(validationError || error) && (
            <ErrorMessage message={validationError || error} />
          )}

          {!loading && !error && results.length > 0 && (
            <LearnerResultsList
              results={results}
              onItemClick={(item) => {
                console.log('=== LEARNER ITEM CLICKED ===');
                console.log('Item:', item);
                console.log('SearchDates:', searchDates);
                
                const params = new URLSearchParams();
                
                let startDate = null;
                let endDate = null;
                
                // First, try to get dates from searchDates (from search API)
                if (searchDates?.startDate) {
                  startDate = searchDates.startDate;
                }
                if (searchDates?.endDate) {
                  endDate = searchDates.endDate;
                }
                
                // If no dates from search API, use created_at as startDate and current date as endDate
                if (!startDate || !endDate) {
                  // Try to get start date from various possible fields
                  if (!startDate) {
                    if (item.created_at) {
                      const createdDate = new Date(item.created_at);
                      if (!isNaN(createdDate.getTime())) {
                        startDate = createdDate.toISOString().split('T')[0];
                        console.log('Using created_at as startDate:', startDate);
                      }
                    } else if (item.joined_date) {
                      const joinedDate = new Date(item.joined_date);
                      if (!isNaN(joinedDate.getTime())) {
                        startDate = joinedDate.toISOString().split('T')[0];
                        console.log('Using joined_date as startDate:', startDate);
                      }
                    } else if (item.created_date) {
                      const createdDate = new Date(item.created_date);
                      if (!isNaN(createdDate.getTime())) {
                        startDate = createdDate.toISOString().split('T')[0];
                        console.log('Using created_date as startDate:', startDate);
                      }
                    }
                  }
                  
                  // Always set endDate to current date if not already set
                  if (!endDate) {
                    endDate = getTodayDate();
                    console.log('Using current date as endDate:', endDate);
                  }
                  
                  // If we still don't have a startDate, use a default (e.g., 1 year ago or joined_date from learner profile)
                  if (!startDate) {
                    // Use a default start date (1 year ago) as last resort
                    const oneYearAgo = new Date();
                    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
                    startDate = oneYearAgo.toISOString().split('T')[0];
                    console.log('Using default (1 year ago) as startDate:', startDate);
                  }
                }
                
                // Always set dates in params
                if (startDate) {
                  params.set('startDate', startDate);
                }
                if (endDate) {
                  params.set('endDate', endDate);
                }
                
                console.log('Final params:', params.toString());
                const queryString = params.toString();
                router.push(
                  `/dashboard/reports/learner/${item.id || item.studentId}${queryString ? `?${queryString}` : ''}`
                );
              }}
            />
          )}

          {!loading && !error && results.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              {filters.searchType ||
              filters.selectFilter?.length > 0 ||
              filters.startDate ||
              filters.endDate ? (
                <div>
                  <p>No results found for the applied filters.</p>
                  <p className="text-sm mt-2">
                    Try adjusting your search criteria or clearing the filters.
                  </p>
                </div>
              ) : (
                <p>
                  No search performed yet. Please select filters and click
                  "Search" to see results.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

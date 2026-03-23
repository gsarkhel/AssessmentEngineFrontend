"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";
import { useOJTSearch, useOJTFilters } from "@/hooks/useOJTSearch";
import { getOJTFilterOptions } from "@/modules/report/api";
import OJTSearchForm from "@/components/OJTSearchForm";
import OJTResultsList from "@/components/OJTResultsList";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorMessage from "@/components/ErrorMessage";
import { setBackNavigation } from "@/store/slices/global";
import { useDispatch } from "react-redux";

export default function OJTReportPage() {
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

  const { results, loading, error, search, clearResults, setResultsDirectly, searchDates } =
    useOJTSearch(apiSession);

  // Initialize filters from URL params if available
  const getInitialFilters = () => {
    // Only read from URL if searchParams is available (client-side)
    if (typeof window === 'undefined' || !searchParams) {
      return {
        searchType: "",
        selectFilter: [],
        startDate: "",
        endDate: "",
      };
    }
    
    const searchTypeParam = searchParams?.get("searchType") || "";
    const selectFilterParam = searchParams?.get("selectFilter") || "";
    const startDate = searchParams?.get("startDate") || "";
    const endDate = searchParams?.get("endDate") || "";
    const selectFilter = selectFilterParam ? selectFilterParam.split(",") : [];
    
    return {
      searchType: searchTypeParam,
      selectFilter,
      startDate,
      endDate,
    };
  };

  const [filters, setFilters] = useState(getInitialFilters);
  const [validationError, setValidationError] = useState("");
  const lastSyncedQuery = useRef(null);

  const isInitialLoad = useRef(true);

  // back button
  useEffect(() => {
    dispatch(
      setBackNavigation({
        isBackEnable: true,
        label: "Back to OJT Reports",
      })
    );
  }, [dispatch]);

  // When filter options load
  const handleFilterOptionsLoaded = (searchType, selectFilters) => {
    console.log("=== FILTER OPTIONS LOADED ===", searchType);

    if (isInitialLoad.current) {
      const urlSelectFilter = searchParams.get("selectFilter")
        ? searchParams.get("selectFilter").split(",")
        : [];

      if (urlSelectFilter.length > 0) {
        console.log("=== AUTO-FILTERING FIRST LOAD ===", urlSelectFilter);
        handleSelectFilterChange(urlSelectFilter);
      }

      isInitialLoad.current = false;
    } else {
      setResultsDirectly([]);
    }
  };

  const { filterOptions, loadFilterOptions, resetFilters } =
    useOJTFilters(apiSession, handleFilterOptionsLoaded);

  const updateUrlParams = useCallback(
    (filterState) => {
      const params = new URLSearchParams();

      if (filterState.searchType) {
        params.set("searchType", filterState.searchType);
      }

      if (filterState.selectFilter?.length) {
        params.set("selectFilter", filterState.selectFilter.join(","));
      }

      if (filterState.startDate) {
        params.set("startDate", filterState.startDate);
      }

      if (filterState.endDate) {
        params.set("endDate", filterState.endDate);
      }

      const queryString = params.toString();
      router.push(
        `/dashboard/reports/ojt${queryString ? `?${queryString}` : ""}`,
        { scroll: false }
      );
    },
    [router]
  );

  // Init from URL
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

    const searchTypeParam = searchParams?.get("searchType") || "name";
    const selectFilterParam = searchParams?.get("selectFilter") || "";
    const startDate = searchParams?.get("startDate") || "";
    const endDate = searchParams?.get("endDate") || "";

    const selectFilter = selectFilterParam ? selectFilterParam.split(",") : [];

    const newFilters = {
      searchType: searchTypeParam,
      selectFilter,
      startDate,
      endDate,
    };

    console.log("=== INIT FILTERS FROM URL ===", newFilters);

    setFilters(newFilters);

    if (searchTypeParam) {
      console.log("=== CALLING loadFilterOptions ===", searchTypeParam);
      loadFilterOptions(searchTypeParam);
    }

    // ✅ AUTO SEARCH CASES
    if (selectFilter.length > 0) {
      // This is handled in handleFilterOptionsLoaded callback
      // handleSelectFilterChange will be called there
    } 
    else if (startDate && endDate) {
      console.log("=== AUTO SEARCH: DATE RANGE ===");
      handleSearch({
        searchType: searchTypeParam,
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

  const handleSearchTypeChange = (searchType) => {
    setFilters((prev) => ({ ...prev, searchType, selectFilter: [] }));
    setValidationError("");

    if (searchType) {
      setResultsDirectly([]);
      loadFilterOptions(searchType);
    } else {
      resetFilters();
      setResultsDirectly([]);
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
        errors.push(`End Date must be less than or equal to today. Valid range: ${minDate} to ${todayStr}`);
      }
    }
    
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      start.setHours(0, 0, 0, 0);
      end.setHours(0, 0, 0, 0);
      if (end < start) {
        const minDate = startDate; // Allow same date, so minDate is the startDate itself
        const todayStr = getTodayDate();
        errors.push(`End Date must be greater than or equal to Start Date. Valid range: ${minDate} to ${todayStr}`);
      }
      // if (end <= start) {
      //   const minDate = (() => {
      //     const start = new Date(startDate);
      //     start.setDate(start.getDate() + 1);
      //     return start.toISOString().split('T')[0];
      //   })();
      //   const todayStr = getTodayDate();
      //   errors.push(`End Date must be greater than Start Date. Valid range: ${minDate} to ${todayStr}`);
      // }
    }
    
    return errors;
  };

  const handleSelectFilterChange = async (selectedFilters) => {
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

    // Get current searchType BEFORE updating state
    const currentSearchType = filters.searchType || "name";
    
    // Update filters state
    const updatedFilters = {
      ...filters,
      selectFilter: selectedFilters,
    };
    setFilters(updatedFilters);

    // If dates are present, call search API instead of local filtering
    const hasStartDate = filters.startDate && filters.startDate.trim() !== "";
    const hasEndDate = filters.endDate && filters.endDate.trim() !== "";
    if (hasStartDate || hasEndDate) {
      console.log("=== DATES PRESENT, CALLING SEARCH API ===");
      handleSearch(updatedFilters);
      return;
    }

    let filteredOJTs = [];

    try {
      if (currentSearchType === "tags") {
        const tagResponse = await getOJTFilterOptions(apiSession, "tag");
        const ojtItems = Array.isArray(tagResponse?.data?.data)
          ? tagResponse.data.data
          : Array.isArray(tagResponse?.data)
          ? tagResponse.data
          : [];

        filteredOJTs = ojtItems.filter((item) => {
          if (!item.tags) return false;

          const tags = Array.isArray(item.tags)
            ? item.tags.map((t) =>
                typeof t === "string" ? t : t.name || t
              )
            : item.tags.split(",").map((t) => t.trim());

          return selectedFilters.some((sel) =>
            tags.some(
              (tag) => tag.toLowerCase().trim() === sel.toLowerCase().trim()
            )
          );
        });
      } else if (currentSearchType === "name") {
        const nameResponse = await getOJTFilterOptions(apiSession, "name");
        const ojtItems = Array.isArray(nameResponse?.data?.data)
          ? nameResponse.data.data
          : Array.isArray(nameResponse?.data)
          ? nameResponse.data
          : [];

        filteredOJTs = ojtItems.filter((item) => {
          const name = (
            item.name || item.title || item.description || ""
          ).toLowerCase();
          const id = (item.id || item.custom_id || "").toString().toLowerCase();

          return selectedFilters.some((sel) => {
            const s = sel.toLowerCase().trim();
            return name.includes(s) || id.includes(s);
          });
        });
      } else if (
        currentSearchType === "select" &&
        Array.isArray(filterOptions?.selectFilters) &&
        filterOptions.selectFilters.length > 0
      ) {
        const matchedOptions = [];

        selectedFilters.forEach((sel) => {
          const s = String(sel || "").toLowerCase().trim();

          const matches = filterOptions.selectFilters.filter((opt) => {
            const label = String(opt.label || "").toLowerCase().trim();
            const value = String(opt.value || "").toLowerCase().trim();
            const originalId = String(opt.originalId || "").toLowerCase().trim();
            
            return (
              label === s || 
              value === s || 
              originalId === s ||
              label.includes(s) || 
              value.includes(s) ||
              originalId.includes(s)
            );
          });

          if (matches.length > 0) {
            matchedOptions.push(...matches);
          }
        });

        // Remove duplicates based on id/originalId
        const uniqueMatches = Array.from(
          new Map(matchedOptions.map((opt) => [opt.originalId || opt.value || opt.id, opt])).values()
        );

        filteredOJTs = uniqueMatches.map((opt) => ({
          id: opt.originalId || opt.value || opt.id,
          name: opt.label || opt.value || opt.name,
          title: opt.label || opt.value || opt.title,
          ...opt,
        }));
      }

      console.log("Filtered OJTs ===", filteredOJTs);
      setResultsDirectly(filteredOJTs || []);
      setValidationError("");
    } catch (err) {
      console.error("Error filtering OJT:", err);
      setResultsDirectly([]);
    }
  };

  const handleSearch = async (newFilters) => {
    // Validate dates are complete before searching
    if (newFilters.startDate && !isCompleteDate(newFilters.startDate)) {
      const today = getTodayDate();
      setValidationError(`Start Date must be a complete date (YYYY-MM-DD). Valid range: 1900-01-01 to ${today}`);
      setResultsDirectly([]);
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
      return;
    }
    
    // Validate date ranges
    const dateErrors = validateDateRange(newFilters.startDate, newFilters.endDate);
    if (dateErrors.length > 0) {
      setValidationError(dateErrors[0]);
      setResultsDirectly([]);
      return;
    }

    let searchFilterIds = [];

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
      return;
    }

    // If no filters and no dates, show error
    if (!hasSelectFilter && !hasAnyDate) {
      setValidationError("Please select at least one OJT or provide date range.");
      setResultsDirectly([]);
      return;
    }

    // Process selectFilter if provided
    if (hasSelectFilter) {
      if (newFilters.searchType === "tags") {
        const tagResponse = await getOJTFilterOptions(apiSession, "tag");
        const ojtItems = Array.isArray(tagResponse?.data?.data)
          ? tagResponse.data.data
          : Array.isArray(tagResponse?.data)
          ? tagResponse.data
          : [];

        const idSet = new Set();

        newFilters.selectFilter.forEach((sel) => {
          ojtItems.forEach((item) => {
            if (!item.tags) return; // skip if tags is null/undefined
        
            const tags = Array.isArray(item.tags)
              ? item.tags.map((t) =>
                  typeof t === "string" ? t : t.name || t
                )
              : String(item.tags)
                  .split(",")
                  .map((t) => t.trim())
                  .filter(Boolean);
        
            if (
              tags.some((tag) => tag.toLowerCase() === sel.toLowerCase())
            ) {
              idSet.add(item.id || item.custom_id);
            }
          });
        });
        

        searchFilterIds = Array.from(idSet);
      } else {
        const matchedOptions = [];

        if (Array.isArray(filterOptions?.selectFilters) && filterOptions.selectFilters.length > 0) {
          newFilters.selectFilter.forEach((sel) => {
            const s = String(sel || "").toLowerCase().trim();
            const matches = filterOptions.selectFilters.filter((opt) => {
              const label = String(opt.label || "").toLowerCase().trim();
              const value = String(opt.value || "").toLowerCase().trim();
              const originalId = String(opt.originalId || "").toLowerCase().trim();
              return (
                label === s || 
                value === s || 
                originalId === s ||
                label.includes(s) || 
                value.includes(s) ||
                originalId.includes(s)
              );
            });
            if (matches.length > 0) {
              matchedOptions.push(...matches);
            }
          });

          searchFilterIds = [
            ...new Set(matchedOptions.map((opt) => opt.originalId).filter(Boolean)),
          ];
        }
      }
    }

    // Get id list from existing results if searchFilterIds is empty (fallback)
    // This ensures we don't lose results when filterOptions.selectFilters is not available
    if ((!searchFilterIds || searchFilterIds.length === 0) && hasSelectFilter) {
      if (results?.length > 0) {
        // Use IDs from existing results
        searchFilterIds = results.map((r) => r.id).filter(Boolean);
        console.log("Using IDs from existing results:", searchFilterIds);
      } else if (Array.isArray(filterOptions?.selectFilters) && filterOptions.selectFilters.length > 0) {
        // Try to match by extracting IDs directly from selected filter values
        const directMatches = [];
        newFilters.selectFilter.forEach((sel) => {
          const s = String(sel || "").toLowerCase().trim();
          filterOptions.selectFilters.forEach((opt) => {
            const label = String(opt.label || "").toLowerCase().trim();
            const value = String(opt.value || "").toLowerCase().trim();
            if ((label === s || value === s) && opt.originalId) {
              directMatches.push(opt.originalId);
            }
          });
        });
        if (directMatches.length > 0) {
          searchFilterIds = [...new Set(directMatches)];
          console.log("Using direct matches from filterOptions:", searchFilterIds);
        }
      }
    }

    
    console.log("SearchFilterIds:", searchFilterIds);

    const searchPayload = {
      searchType: newFilters.searchType === "tags" ? "tag" : (newFilters.searchType || "name"),
      type: newFilters.searchType === "tags" ? "tag" : (newFilters.searchType || "name"),
    };

    // Only include dates if both have values (don't send empty strings or partial dates)
    if (hasBothDates) {
      searchPayload.startDate = newFilters.startDate;
      searchPayload.endDate = newFilters.endDate;
    }

    // Only include search_filter_id if we have filter IDs
    // If only dates are provided, search_filter_id will be empty/undefined and API should return all OJTs in date range
    if (searchFilterIds && searchFilterIds.length > 0) {
      searchPayload.search_filter_id = searchFilterIds;
    }

    // Validation already checked at the beginning - proceed with search
    setValidationError("");
    setFilters(newFilters);
    updateUrlParams(newFilters);
    search(searchPayload);
  };

  const handleBackToReports = () => {
    router.push("/dashboard/reports");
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
        {/* Header */}
        {/* <div className="mb-4 flex items-center justify-between">
          <button
            onClick={handleBackToReports}
            className="flex items-center text-gray-600 hover:text-gray-800"
          >
            <svg
              className="h-5 w-5 mr-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
            Back to Reports
          </button>
        </div> */}

        {/* Search Form */}
        <OJTSearchForm
          filters={filters}
          filterOptions={filterOptions}
          onSearchTypeChange={handleSearchTypeChange}
          onSelectFilterChange={handleSelectFilterChange}
          onSearch={handleSearch}
        />

        {/* Results */}
        <div className="mt-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4">
            Results {results.length > 0 && `(${results.length})`}
          </h2>

          {loading && <LoadingSpinner message="Loading results..." />}
          {(validationError || error) && (
            <ErrorMessage message={validationError || error} />
          )}

          {!loading && !error && results.length > 0 && (
            <OJTResultsList
              results={results}
              onItemClick={(item) => {
                const params = new URLSearchParams();
                
                // If searchDates exists (from search API), use them
                if (searchDates?.startDate) {
                  params.set('startDate', searchDates.startDate);
                }
                if (searchDates?.endDate) {
                  params.set('endDate', searchDates.endDate);
                }
                
                // If no dates from search API, use created_at as startDate and current date as endDate
                if (!searchDates?.startDate && !searchDates?.endDate) {
                  if (item.created_at) {
                    // Extract date part from ISO string (YYYY-MM-DD)
                    const createdDate = new Date(item.created_at);
                    if (!isNaN(createdDate.getTime())) {
                      const startDate = createdDate.toISOString().split('T')[0];
                      params.set('startDate', startDate);
                      
                      // Set endDate as current date (today)
                      const endDate = getTodayDate();
                      params.set('endDate', endDate);
                    }
                  }
                }
                
                const queryString = params.toString();
                router.push(`/dashboard/reports/ojt/${item.id}${queryString ? `?${queryString}` : ''}`);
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

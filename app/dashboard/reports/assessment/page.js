"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";
import { useAssessmentSearch, useAssessmentFilters } from "@/hooks/useAssessmentSearch";
import { getAssessmentFilterOptions } from "@/modules/report/api";
import AssessmentSearchForm from "@/components/AssessmentSearchForm";
import AssessmentResultsList from "@/components/AssessmentResultsList";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorMessage from "@/components/ErrorMessage";
import { setBackNavigation } from "@/store/slices/global";
import { useDispatch } from "react-redux";

export default function AssessmentReportPage() {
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
    useAssessmentSearch(apiSession);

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

  const isInitialLoad = useRef(true); // guard for auto-filtering

  // Set back button label
  useEffect(() => {
    dispatch(
      setBackNavigation({
        isBackEnable: true,
        label: "Back to Assessment Reports",
      })
    );
  }, [dispatch]);

  // ✅ Callback must come before useAssessmentFilters
  const handleFilterOptionsLoaded = (searchType, selectFilters) => {
    console.log("=== FILTER OPTIONS LOADED ===", searchType);
  
    if (isInitialLoad.current) {
      const urlSelectFilter = searchParams.get("selectFilter")
        ? searchParams.get("selectFilter").split(",")
        : [];
  
      // Only auto-filter if selectFilter exists and hasn't been handled yet
      // (it may have been handled in useEffect if handleSelectFilterChange was called)
      if (urlSelectFilter.length > 0) {
        console.log("=== AUTO-FILTERING ON FIRST LOAD ===", urlSelectFilter);
        // Pass searchType to avoid state timing issues
        const urlSearchType = searchParams.get("searchType") || searchType || "name";
        handleSelectFilterChange(urlSelectFilter, urlSearchType); // ✅ sets results
      }
  
      isInitialLoad.current = false;
    } else {
      // only clear results on subsequent loads
      setResultsDirectly([]);
    }
  };
  
  

  const { filterOptions, loadFilterOptions, resetFilters } =
    useAssessmentFilters(apiSession, handleFilterOptionsLoaded);

  // Load initial filters from URL params
  useEffect(() => {
    if (!apiSession?.accessToken) {
      console.log("⚠️ API Session not ready, skipping init");
      return;
    }

    const currentQuery = searchParams.toString();
    if (lastSyncedQuery.current === currentQuery) {
      return;
    }
    lastSyncedQuery.current = currentQuery;
  
    const searchTypeParam = searchParams?.get("searchType") || "name"; // fallback
    const selectFilterParam = searchParams?.get("selectFilter") || "";
    const startDate = searchParams?.get("startDate") || "";
    const endDate = searchParams?.get("endDate") || "";
  
    const selectFilter = selectFilterParam ? selectFilterParam.split(",") : [];
  // console.log('searchParams === ', searchParams)
    const newFilters = {
      searchType: searchTypeParam,
      selectFilter,
      startDate,
      endDate,
    };
   
    console.log("=== INIT FILTERS FROM URL ===", newFilters);
  
    setFilters(newFilters);
  
    // Load filter options ONLY if needed
    if (searchTypeParam) {
      console.log("=== CALLING loadFilterOptions ===", searchTypeParam);
      loadFilterOptions(searchTypeParam);
    }
  
    // ✅ AUTO SEARCH CASES
    if (selectFilter.length > 0) {
      // Pass searchTypeParam directly to avoid state timing issues
      handleSelectFilterChange(selectFilter, searchTypeParam);
      // Mark initial load as complete to prevent handleFilterOptionsLoaded from calling it again
      isInitialLoad.current = false;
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
  
  useEffect(()=>{
    if(results){
  
      console.log('result filter data ', results)
    }
  },[results])
  const handleSearchTypeChange = (searchType) => {
    setFilters((prev) => ({ ...prev, searchType, selectFilter: [] }));
    if (searchType) {
      setResultsDirectly([]);
      loadFilterOptions(searchType);
    } else {
      resetFilters();
      setResultsDirectly([]);
    }
  };

  // Get today's date in YYYY-MM-DD format (using local timezone)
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

//   const handleSelectFilterChange = async (selectedFilters) => {
//     setFilters((prev) => ({ ...prev, selectFilter: selectedFilters }));

//     if (!selectedFilters || selectedFilters.length === 0) {
//       setResultsDirectly([]);
//       return;
//     }

//     let filteredAssessments = [];

//     try {
//       if (filters.searchType === "tags") {
//         const tagResponse = await getAssessmentFilterOptions(session, "tag");
//         if (tagResponse.success && tagResponse.data) {
//           let assessments = Array.isArray(tagResponse.data?.data)
//             ? tagResponse.data.data
//             : tagResponse.data;

//           filteredAssessments = assessments.filter((assessment) => {
//             if (!assessment.tags) return false;

//             let assessmentTags = Array.isArray(assessment.tags)
//               ? assessment.tags.map((tag) =>
//                   typeof tag === "string" ? tag : tag.name || tag
//                 )
//               : assessment.tags.split(",").map((tag) => tag.trim());

//             return selectedFilters.some((selectedTag) =>
//               assessmentTags.some(
//                 (tag) =>
//                   tag.toLowerCase().trim() === selectedTag.toLowerCase().trim()
//               )
//             );
//           });
//         }
//       } else if (filters.searchType === "name") {
//         const nameResponse = await getAssessmentFilterOptions(session, "name");
//         if (nameResponse.success && nameResponse.data) {
//           let assessments = Array.isArray(nameResponse.data?.data)
//             ? nameResponse.data.data
//             : nameResponse.data;

//           filteredAssessments = assessments.filter((assessment) => {
//             const name = (
//               assessment.name ||
//               assessment.title ||
//               ""
//             ).toLowerCase().trim();
//             const id = (
//               assessment.id ||
//               assessment.custom_id ||
//               ""
//             )
//               .toString()
//               .toLowerCase()
//               .trim();

//             return selectedFilters.some(
//               (sel) =>
//                 name.includes(sel.toLowerCase().trim()) ||
//                 id.includes(sel.toLowerCase().trim())
//             );
//           });
//         }
//       } else {
//         const matchedOptions = [];

//         selectedFilters.forEach((selectedValue) => {
//           const matchingOptions = filterOptions.selectFilters.filter(
//             (option) => {
//               const optionLabel = option.label?.toLowerCase() || "";
//               const optionValue = option.value?.toLowerCase() || "";
//               const selectedValueLower = selectedValue.toLowerCase();

//               return (
//                 optionLabel === selectedValueLower ||
//                 optionValue === selectedValueLower ||
//                 optionLabel.includes(selectedValueLower) ||
//                 optionValue.includes(selectedValueLower)
//               );
//             }
//           );

//           if (matchingOptions.length > 0) {
//             matchedOptions.push(...matchingOptions);
//           }
//         });

//         filteredAssessments = matchedOptions.map((option) => ({
//           id: option.originalId || option.value,
//           name: option.label || option.value,
//           title: option.label || option.value,
//           ...option,
//         }));
//       }
// console.log('filteredAssessments === ', filteredAssessments)
//       setResultsDirectly(filteredAssessments || []);
//     } catch (err) {
//       console.error("Error in auto-filter:", err);
//       setResultsDirectly([]);
//     }
//   };
  const handleSelectFilterChange = async (selectedFilters, overrideSearchType = null) => {
  console.log("handleSelectFilterChange called with:", selectedFilters, "overrideSearchType:", overrideSearchType);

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

  // Get current searchType - use override if provided, otherwise use state
  const currentSearchType = overrideSearchType || filters.searchType || "name";
  console.log("Current searchType:", currentSearchType);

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

  let filteredAssessments = [];

  try {

    if (currentSearchType === "tags") {
      const tagResponse = await getAssessmentFilterOptions(apiSession, "tag");
      console.log("Tag response:", tagResponse);

      if (tagResponse.success && tagResponse.data) {
        let assessments = Array.isArray(tagResponse.data?.data)
          ? tagResponse.data.data
          : tagResponse.data;

        filteredAssessments = assessments.filter((assessment) => {
          if (!assessment.tags) return false;

          let assessmentTags = Array.isArray(assessment.tags)
            ? assessment.tags.map((tag) =>
                typeof tag === "string" ? tag : tag.name || tag
              )
            : assessment.tags.split(",").map((tag) => tag.trim());

          return selectedFilters.some((selectedTag) =>
            assessmentTags.some(
              (tag) =>
                tag.toLowerCase().trim() === selectedTag.toLowerCase().trim()
            )
          );
        });
      }
    } else if (currentSearchType === "name") {
      const nameResponse = await getAssessmentFilterOptions(apiSession, "name");
      console.log("Name response:", nameResponse);

      if (nameResponse.success && nameResponse.data) {
        let assessments = Array.isArray(nameResponse.data?.data)
          ? nameResponse.data.data
          : nameResponse.data;

        filteredAssessments = assessments.filter((assessment) => {
          const name = (
            assessment.name ||
            assessment.title ||
            ""
          ).toLowerCase().trim();
          const id = (
            assessment.id ||
            assessment.custom_id ||
            ""
          )
            .toString()
            .toLowerCase()
            .trim();

          return selectedFilters.some(
            (sel) =>
              name.includes(sel.toLowerCase().trim()) ||
              id.includes(sel.toLowerCase().trim())
          );
        });
      }
    } else if (
      currentSearchType === "select" &&
      Array.isArray(filterOptions?.selectFilters) &&
      filterOptions.selectFilters.length > 0
    ) {
      console.log("Matching from selectFilters:", filterOptions.selectFilters);

      const matchedOptions = [];

      selectedFilters.forEach((selectedValue) => {
        const selectedValueLower = String(selectedValue || "").toLowerCase().trim();

        const matchingOptions = filterOptions.selectFilters.filter((option) => {
          const optionLabel = String(option.label || "").toLowerCase().trim();
          const optionValue = String(option.value || "").toLowerCase().trim();
          const originalId = String(option.originalId || "").toLowerCase().trim();

          return (
            optionLabel === selectedValueLower ||
            optionValue === selectedValueLower ||
            originalId === selectedValueLower ||
            optionLabel.includes(selectedValueLower) ||
            optionValue.includes(selectedValueLower) ||
            originalId.includes(selectedValueLower)
          );
        });

        if (matchingOptions.length > 0) {
          matchedOptions.push(...matchingOptions);
        }
      });

      // Remove duplicates based on id/originalId
      const uniqueMatches = Array.from(
        new Map(matchedOptions.map((opt) => [opt.originalId || opt.value || opt.id, opt])).values()
      );

      filteredAssessments = uniqueMatches.map((option) => ({
        id: option.originalId || option.value || option.id,
        name: option.label || option.value || option.name,
        title: option.label || option.value || option.title,
        ...option,
      }));
    }

    console.log("filteredAssessments === ", filteredAssessments);
    setResultsDirectly(filteredAssessments || []);
    setValidationError("");
  } catch (err) {
    console.error("Error in auto-filter:", err);
    setResultsDirectly([]);
  }
};

  const handleSearch = async (newFilters) => {
    // Ensure apiSession is available
    if (!apiSession?.accessToken) {
      setValidationError("Session not ready. Please try again.");
      return;
    }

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
      setValidationError("Please select at least one assessment or provide date range.");
      setResultsDirectly([]);
      return;
    }

    // Process selectFilter if provided
    if (hasSelectFilter) {
      if (newFilters.searchType === "tags") {
        try {
          const tagResponse = await getAssessmentFilterOptions(apiSession, "tag");
          if (tagResponse.success && tagResponse.data) {
            const assessments = Array.isArray(tagResponse.data?.data)
              ? tagResponse.data.data
              : tagResponse.data;
            const idSet = new Set();

            newFilters.selectFilter.forEach((selectedTag) => {
              assessments.forEach((assessment) => {
                if (!assessment.tags) return; // Skip if tags is null/undefined
                
                let tags = Array.isArray(assessment.tags)
                  ? assessment.tags.map((tag) =>
                      typeof tag === "string" ? tag : tag.name || tag
                    )
                  : assessment.tags.split(",").map((tag) => tag.trim());

                if (
                  tags.some(
                    (tag) => tag.toLowerCase() === selectedTag.toLowerCase()
                  )
                ) {
                  idSet.add(assessment.id || assessment.custom_id);
                }
              });
            });

            searchFilterIds = Array.from(idSet);
          }
        } catch (err) {
          console.error("Tag search error:", err);
        }
      } else {
        const matchedOptions = [];

        if (Array.isArray(filterOptions?.selectFilters) && filterOptions.selectFilters.length > 0) {
          newFilters.selectFilter.forEach((selectedValue) => {
            const selectedValueLower = String(selectedValue || "").toLowerCase().trim();
            const matchingOptions = filterOptions.selectFilters.filter(
              (option) => {
                const optionLabel = String(option.label || "").toLowerCase().trim();
                const optionValue = String(option.value || "").toLowerCase().trim();
                const originalId = String(option.originalId || "").toLowerCase().trim();

                return (
                  optionLabel === selectedValueLower ||
                  optionValue === selectedValueLower ||
                  originalId === selectedValueLower ||
                  optionLabel.includes(selectedValueLower) ||
                  optionValue.includes(selectedValueLower) ||
                  originalId.includes(selectedValueLower)
                );
              }
            );

            if (matchingOptions.length > 0) {
              matchedOptions.push(...matchingOptions);
            }
          });

          searchFilterIds = [
            ...new Set(matchedOptions.map((option) => option.originalId).filter(Boolean)),
          ];
        }
      }
    }

    // Get id list from existing results if searchFilterIds is empty (fallback)
    // This ensures we don't lose results when filterOptions.selectFilters is not available
    if ((!searchFilterIds || searchFilterIds.length === 0) && hasSelectFilter) {
      if (results && results.length > 0) {
        // Use IDs from existing results
        searchFilterIds = results.map(r => r.id).filter(Boolean);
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
    
    console.log(searchFilterIds , '=====================searchFilterIds ')
    
    const searchParamsObj = {
      search_type: "assessment",
      type: newFilters.searchType === "tags" ? "tag" : newFilters.searchType,
    };

    // Only include dates if both have values (don't send empty strings or partial dates)
    if (hasBothDates) {
      searchParamsObj.start_date = newFilters.startDate;
      searchParamsObj.end_date = newFilters.endDate;
    }

    // Only include search_filter_id if we have filter IDs
    // If only dates are provided, search_filter_id will be empty/undefined and API should return all assessments in date range
    if (searchFilterIds && searchFilterIds.length > 0) {
      searchParamsObj.search_filter_id = searchFilterIds;
    }

    // Validation already handled above - this check is redundant but kept for safety
    if (!hasSelectFilter && !hasAnyDate) {
      console.warn("Search blocked: no filters provided.");
      setValidationError("Please select at least one assessment or provide date range.");
      setResultsDirectly([]);
      return;
    }

    setValidationError("");
    setFilters(newFilters);
    search(searchParamsObj);
  };

  const handleBackToReports = () => {
    router.push("/dashboard/reports");
  };

  const handleAddReportToSchedule = () => {
    const learnerIds = results.map((r) => r.id).join(",");
    const url = `/dashboard/reports/email-scheduler/assessment${
      learnerIds ? `?learnerIds=${learnerIds}` : ""
    }`;
    router.push(url);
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
        <div className="mb-4 flex items-center justify-between">
          {/* <button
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
          </button> */}
{/* 
          {results.length > 0 && (
            <button onClick={handleAddReportToSchedule} className="button_gen">
              Add Report to Schedule
            </button>
          )} */}
        </div>

        {/* Search Form */}
        <AssessmentSearchForm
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
            <AssessmentResultsList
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
                router.push(`/dashboard/reports/assessment/${item.id}${queryString ? `?${queryString}` : ''}`);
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

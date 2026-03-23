"use client";

import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";
import { useDispatch } from "react-redux";
import ReportSection from "@/components/ReportSection";
import { endpoints } from "@/app/utils/constants";
import { setBackNavigation } from "@/store/slices/global";
import { 
  getAssessmentFilterOptions, 
  getOJTTaskListsBySelectType, 
  getLearnersBySelectType
} from "@/modules/report/api";

export default function ReportsPage() {
  const router = useRouter();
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
  
  
  // State for dynamic filter data for all report types
  const [filterData, setFilterData] = useState({
    assessment: {
      searchTypes: [],
      selectFilters: [],
      loading: false
    },
    ojt: {
      searchTypes: [],
      selectFilters: [],
      loading: false
    },
    learner: {
      searchTypes: [],
      selectFilters: [],
      loading: false
    }
  });


  // Function to fetch filter data for all report types using select-type APIs
  const fetchFilterData = async (reportType, searchType = null) => {
    console.log("🔄 fetchFilterData() called", { reportType, searchType });
    
    if (!apiSession) {
      console.log('❌ No valid session available for API calls');
      return;
    }
    
    setFilterData(prev => ({
      ...prev,
      [reportType]: { ...prev[reportType], loading: true }
    }));

    try {
      // Convert 'tags' to 'tag' for API call
      const apiSearchType = searchType === 'tags' ? 'tag' : searchType;
      const params = { type: apiSearchType };

      // Call the appropriate API method based on report type
      let apiResponse;
      switch (reportType) {
        case 'assessment':
          apiResponse = await getAssessmentFilterOptions(apiSession, apiSearchType);
          break;
        case 'ojt':
          apiResponse = await getOJTTaskListsBySelectType(apiSession, params);
          break;
        case 'learner':
          apiResponse = await getLearnersBySelectType(apiSession, params);
          break;
        default:
          throw new Error(`Unknown report type: ${reportType}`);
      }

      console.log(`📦 API Response for ${reportType}:`, {
        success: apiResponse.success,
        hasData: !!apiResponse.data,
        dataType: typeof apiResponse.data,
        dataKeys: apiResponse.data ? Object.keys(apiResponse.data) : [],
        error: apiResponse.error
      });

      if (!apiResponse.success) {
        console.error(`❌ API call failed for ${reportType}:`, apiResponse.error);
        throw new Error(apiResponse.error || 'API call failed');
      }

      // Check if API returned data but it's null/undefined
      if (!apiResponse.data) {
        console.warn(`⚠️ API returned success but no data for ${reportType}`);
        throw new Error('API returned success but no data');
      }

      // Extract select filters from API response - handle multiple possible structures
      let selectFilters = [];
      
      // Log raw API response structure for debugging
      console.log(`🔍 Raw API response structure for ${reportType}:`, {
        hasData: !!apiResponse.data,
        dataType: typeof apiResponse.data,
        isArray: Array.isArray(apiResponse.data),
        dataKeys: apiResponse.data && typeof apiResponse.data === 'object' ? Object.keys(apiResponse.data) : [],
        hasDataData: !!apiResponse.data?.data,
        dataDataType: typeof apiResponse.data?.data,
        dataDataIsArray: Array.isArray(apiResponse.data?.data),
        sampleData: apiResponse.data ? JSON.stringify(apiResponse.data).substring(0, 200) : 'no data'
      });
      
      // Special handling for Assessment and OJT based on search type
      if (reportType === 'assessment') {
        
        // For Assessment, the response structure might be different
        if (apiResponse.data?.data?.selectFilters) {
          selectFilters = apiResponse.data.data.selectFilters;
        } else if (apiResponse.data?.selectFilters) {
          selectFilters = apiResponse.data.selectFilters;
          // console.log('Assessment: Found selectFilters in data.selectFilters:', selectFilters);
        } else if (apiResponse.data?.data && Array.isArray(apiResponse.data.data)) {
          // If we have an array of assessments, we need to extract tags from them
          if (apiSearchType === 'tag') {
            // console.log('Assessment: Extracting tags from assessment array');
            const allTags = [];
            apiResponse.data.data.forEach(assessment => {
              // Filter out items where tags is null or undefined
              if (assessment.tags != null && assessment.tags !== undefined) {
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
              // Skip items where tags is null - they won't be added to allTags
            });
            selectFilters = allTags;
            // console.log('Assessment: Extracted tags from assessments:', selectFilters);
          } else {
            selectFilters = apiResponse.data.data;
            // console.log('Assessment: Found array data in data.data:', selectFilters);
          }
        } else if (Array.isArray(apiResponse.data)) {
          // If we have an array of assessments, we need to extract tags from them
          if (apiSearchType === 'tag') {
            // console.log('Assessment: Extracting tags from assessment array (direct data)');
            const allTags = [];
            apiResponse.data.forEach(assessment => {
              // Filter out items where tags is null or undefined
              if (assessment.tags != null && assessment.tags !== undefined) {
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
              // Skip items where tags is null - they won't be added to allTags
            });
            selectFilters = allTags;
            // console.log('Assessment: Extracted tags from assessments (direct data):', selectFilters);
          } else {
            selectFilters = apiResponse.data;
            // console.log('Assessment: Found array data in data:', selectFilters);
          }
        } else if (apiResponse.data?.data && typeof apiResponse.data.data === 'object') {
          // Handle case where data.data is an object with different structure
          const dataObj = apiResponse.data.data;
          // console.log('Assessment: data.data is object:', dataObj);
          
          // Try to extract from common object structures
          if (dataObj.tags && Array.isArray(dataObj.tags)) {
            selectFilters = dataObj.tags;
            // console.log('Assessment: Found tags array:', selectFilters);
          } else if (dataObj.items && Array.isArray(dataObj.items)) {
            selectFilters = dataObj.items;
            // console.log('Assessment: Found items array:', selectFilters);
          } else {
            // Convert object to array if it has properties
            selectFilters = Object.keys(dataObj).map(key => ({
              value: key,
              label: dataObj[key] || key
            }));
            // console.log('Assessment: Converted object keys to array:', selectFilters);
          }
        } else {
          // console.log('Assessment: No selectFilters found, checking if we have assessment data to extract tags from');
          
          // If we have assessment data but no direct selectFilters, try to extract tags
          if (apiResponse.data?.data && Array.isArray(apiResponse.data.data)) {
            // console.log('Assessment: Attempting to extract tags from assessment data as fallback');
            const allTags = [];
            apiResponse.data.data.forEach(assessment => {
              // Filter out items where tags is null or undefined
              if (assessment.tags != null && assessment.tags !== undefined) {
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
              // Skip items where tags is null - they won't be added to allTags
            });
            
            if (allTags.length > 0) {
              selectFilters = allTags;
              // console.log('Assessment: Successfully extracted tags from assessment data:', selectFilters);
            } else {
              // console.log('Assessment: No tags found in assessment data, returning empty filters');
              selectFilters = [];
            }
          } else {
            // console.log('Assessment: No assessment data found, returning empty filters');
            selectFilters = [];
          }
        }
      } else if (reportType === 'ojt') {
        console.log('=== OJT DATA EXTRACTION ===');
        console.log('OJT: apiSearchType:', apiSearchType);
        console.log('OJT: Response structure:', {
          hasDataData: !!apiResponse.data?.data,
          dataDataIsArray: Array.isArray(apiResponse.data?.data),
          dataIsArray: Array.isArray(apiResponse.data),
          hasSelectFilters: !!apiResponse.data?.data?.selectFilters,
          hasSelectFiltersDirect: !!apiResponse.data?.selectFilters
        });
        
        // For OJT, the response structure might be different
        // If search type is tags, prioritize extracting tags from data array
        // Only use selectFilters if it exists and search type is not tags
        if (apiSearchType === 'tag' && apiResponse.data?.data && Array.isArray(apiResponse.data.data)) {
          // Extract tags from data array for tag search
          console.log('OJT: Extracting tags from OJT array, apiSearchType:', apiSearchType);
          console.log('OJT: Data array length:', apiResponse.data.data.length);
          const allTags = [];
          apiResponse.data.data.forEach(ojt => {
            // Filter out items where tags is null or undefined
            if (ojt.tags != null && ojt.tags !== undefined) {
              // Handle comma-separated tag strings
              if (typeof ojt.tags === 'string') {
                const tagArray = ojt.tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
                tagArray.forEach(tag => {
                  allTags.push({ value: tag, label: tag, tag: tag });
                });
              } else if (Array.isArray(ojt.tags)) {
                ojt.tags.forEach(tag => {
                  if (typeof tag === 'string') {
                    allTags.push({ value: tag, label: tag, tag: tag });
                  } else if (typeof tag === 'object' && tag.name) {
                    allTags.push({ value: tag.name, label: tag.name, tag: tag.name });
                  }
                });
              }
            }
            // Skip items where tags is null - they won't be added to allTags
          });
          console.log('OJT: Extracted tags count:', allTags.length);
          console.log('OJT: Sample extracted tags:', allTags.slice(0, 5));
          selectFilters = allTags;
        } else if (apiResponse.data?.data?.selectFilters) {
          selectFilters = apiResponse.data.data.selectFilters;
          console.log('OJT: Found selectFilters in data.data.selectFilters:', selectFilters?.length);
        } else if (apiResponse.data?.selectFilters) {
          selectFilters = apiResponse.data.selectFilters;
          console.log('OJT: Found selectFilters in data.selectFilters:', selectFilters?.length);
        } else if (apiResponse.data?.data && Array.isArray(apiResponse.data.data)) {
          // If search type is tags, extract and split tags from OJT items
          if (apiSearchType === 'tag') {
            console.log('OJT: Extracting tags from OJT array, apiSearchType:', apiSearchType);
            console.log('OJT: Data array length:', apiResponse.data.data.length);
            const allTags = [];
            apiResponse.data.data.forEach(ojt => {
              // Filter out items where tags is null or undefined
              if (ojt.tags != null && ojt.tags !== undefined) {
                // Handle comma-separated tag strings
                if (typeof ojt.tags === 'string') {
                  const tagArray = ojt.tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
                  tagArray.forEach(tag => {
                    allTags.push({ value: tag, label: tag, tag: tag });
                  });
                } else if (Array.isArray(ojt.tags)) {
                  ojt.tags.forEach(tag => {
                    if (typeof tag === 'string') {
                      allTags.push({ value: tag, label: tag, tag: tag });
                    } else if (typeof tag === 'object' && tag.name) {
                      allTags.push({ value: tag.name, label: tag.name, tag: tag.name });
                    }
                  });
                }
              }
              // Skip items where tags is null - they won't be added to allTags
            });
            console.log('OJT: Extracted tags count:', allTags.length);
            console.log('OJT: Sample extracted tags:', allTags.slice(0, 5));
            selectFilters = allTags;
          } else {
            selectFilters = apiResponse.data.data;
            // console.log('OJT: Found array data in data.data:', selectFilters);
          }
        } else if (Array.isArray(apiResponse.data)) {
          // If search type is tags, extract and split tags from OJT items
          if (apiSearchType === 'tag') {
            console.log('OJT: Extracting tags from OJT array (direct data), apiSearchType:', apiSearchType);
            console.log('OJT: Data array length:', apiResponse.data.length);
            const allTags = [];
            apiResponse.data.forEach(ojt => {
              // Filter out items where tags is null or undefined
              if (ojt.tags != null && ojt.tags !== undefined) {
                // Handle comma-separated tag strings
                if (typeof ojt.tags === 'string') {
                  const tagArray = ojt.tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
                  tagArray.forEach(tag => {
                    allTags.push({ value: tag, label: tag, tag: tag });
                  });
                } else if (Array.isArray(ojt.tags)) {
                  ojt.tags.forEach(tag => {
                    if (typeof tag === 'string') {
                      allTags.push({ value: tag, label: tag, tag: tag });
                    } else if (typeof tag === 'object' && tag.name) {
                      allTags.push({ value: tag.name, label: tag.name, tag: tag.name });
                    }
                  });
                }
              }
              // Skip items where tags is null - they won't be added to allTags
            });
            console.log('OJT: Extracted tags count (direct):', allTags.length);
            console.log('OJT: Sample extracted tags (direct):', allTags.slice(0, 5));
            selectFilters = allTags;
          } else {
            selectFilters = apiResponse.data;
            console.log('OJT: Found array data in data (non-tag):', selectFilters?.length);
          }
        } else if (apiResponse.data?.data && typeof apiResponse.data.data === 'object') {
          // Handle case where data.data is an object with different structure
          const dataObj = apiResponse.data.data;
          // console.log('OJT: data.data is object:', dataObj);
          
          // Try to extract from common object structures
          if (dataObj.tags && Array.isArray(dataObj.tags)) {
            selectFilters = dataObj.tags;
            // console.log('OJT: Found tags array:', selectFilters);
          } else if (dataObj.items && Array.isArray(dataObj.items)) {
            selectFilters = dataObj.items;
            // console.log('OJT: Found items array:', selectFilters);
          } else {
            // Convert object to array if it has properties
            selectFilters = Object.keys(dataObj).map(key => ({
              value: key,
              label: dataObj[key] || key
            }));
            // console.log('OJT: Converted object keys to array:', selectFilters);
          }
        } else {
          // console.log('OJT: No selectFilters found, returning empty filters');
          selectFilters = [];
        }
      } else {
        // Standard handling for other report types
        if (apiResponse.data?.data?.selectFilters) {
          selectFilters = apiResponse.data.data.selectFilters;
          // console.log('Found selectFilters in data.data.selectFilters:', selectFilters);
        } else if (apiResponse.data?.selectFilters) {
          selectFilters = apiResponse.data.selectFilters;
          // console.log('Found selectFilters in data.selectFilters:', selectFilters);
        } else if (apiResponse.data?.data && Array.isArray(apiResponse.data.data)) {
          selectFilters = apiResponse.data.data;
          // console.log('Found array data in data.data:', selectFilters);
        } else if (Array.isArray(apiResponse.data)) {
          selectFilters = apiResponse.data;
          // console.log('Found array data in data:', selectFilters);
        } else {
          // console.log('No selectFilters found, returning empty filters');
          selectFilters = [];
        }
      }
      
      // Final fallback: if selectFilters is still empty, try to extract from any array in the response
      if (selectFilters.length === 0 && apiResponse.data) {
        console.log(`⚠️ No filters extracted for ${reportType}, trying fallback extraction...`);
        
        // Try to find any array in the response
        const findArrayInObject = (obj, depth = 0) => {
          if (depth > 3) return null; // Prevent infinite recursion
          if (Array.isArray(obj) && obj.length > 0) return obj;
          if (typeof obj === 'object' && obj !== null) {
            for (const key in obj) {
              const result = findArrayInObject(obj[key], depth + 1);
              if (result) return result;
            }
          }
          return null;
        };
        
        const foundArray = findArrayInObject(apiResponse.data);
        if (foundArray) {
          console.log(`✅ Found array in response for ${reportType}, using as filters`);
          selectFilters = foundArray;
        } else {
          console.log(`❌ No array found in response for ${reportType}`);
        }
      }
      
      console.log(`📊 Extracted ${selectFilters.length} raw filters for ${reportType}`);
      
      // console.log('Raw selectFilters before formatting:', selectFilters);
      
      // Ensure selectFilters is an array of objects with value, label, and originalId
      // Filter out items with null tags when searchType is 'tags' or 'tag'
      const filteredSelectFilters = Array.isArray(selectFilters) 
        ? selectFilters.filter((item) => {
            // When search type is tags, filter out items where tags is null
            if (searchType === 'tags' || searchType === 'tag') {
              if (typeof item === 'object' && item !== null) {
                // Check if this is already an extracted tag object (has value, label, tag properties)
                // These are already processed tags, so include them
                if (item.value && item.label && (item.tag || item.tags)) {
                  return true;
                }
                // For OJT/Assessment objects, check if tags field exists and is not null
                // Only filter out if tags is explicitly null (not if tags field doesn't exist)
                if ('tags' in item) {
                  return item.tags != null && item.tags !== undefined;
                }
                // If tags field doesn't exist, it might be a different structure, include it
                return true;
              }
              // For strings, they're already processed tags, so include them
              return true;
            }
            // For non-tag searches, include all items
            return true;
          })
        : [];

      const formattedSelectFilters = Array.isArray(filteredSelectFilters) 
        ? filteredSelectFilters.map((item, index) => {
            if (typeof item === 'string') {
              return { value: item, label: item, originalId: item };
            }
            if (typeof item === 'object' && item !== null) {
              // Special handling for OJT to prioritize tag names over IDs
              if (reportType === 'ojt') {
                // For OJT, check searchType to determine priority
                if (searchType === 'tags' || searchType === 'tag') {
                  // For tag search, prioritize tags field for both value and label
                  // At this point, we know tags is not null (filtered above)
                  const tagName = item.tags || item.tag || item.tagName || item.name || item.title || `ojt-tag-${index}`;
                  const originalId = item.id || item.value || item.custom_id || tagName;
                  const value = String(tagName);
                  const label = String(tagName);
                  
                  // console.log(`OJT Tag Item ${index}:`, { original: item, originalId, value, label });
                  return { value, label, originalId };
                } else {
                  // For name search, prioritize name field for both value and label
                  const itemName = item.name || item.title || item.label || item.value || `ojt-item-${index}`;
                  const originalId = item.id || item.value || item.custom_id || itemName;
                  const value = String(itemName);
                  const label = String(itemName);
                  
                  // console.log(`OJT Name Item ${index}:`, { original: item, originalId, value, label });
                  return { value, label, originalId };
                }
              } else {
                // Standard handling for other report types
                if (reportType === 'learner' && searchType === 'id') {
                  // For learner ID search, prioritize ID fields
                  const originalId = item.id || item.learnerId || item.value || item.name || `learner-id-${index}`;
                  const value = String(item.id || item.learnerId || item.value || `learner-id-${index}`);
                  const label = String(item.id || item.learnerId || item.value || `Learner ID ${index + 1}`);
                  return { value, label, originalId };
                } else if (reportType === 'assessment' && searchType === 'tag') {
                  // For assessment tags, prioritize tag-related fields
                  // At this point, we know tags is not null (filtered above)
                  const originalId = item.id || item.value || item.tag || item.tagName || item.name || `assessment-tag-${index}`;
                  const value = String(item.tag || item.tagName || item.value || item.name || `assessment-tag-${index}`);
                  const label = String(item.tag || item.tagName || item.name || item.value || `Assessment Tag ${index + 1}`);
                  return { value, label, originalId };
                } else if (searchType === 'tag') {
                  // For other report types with tag search
                  // At this point, we know tags is not null (filtered above)
                  const originalId = item.id || item.value || item.tag || item.tagName || `tag-item-${index}`;
                  const value = String(item.tag || item.tagName || item.value || `tag-item-${index}`);
                  const label = String(item.tag || item.tagName || item.value || `Tag Item ${index + 1}`);
                  // console.log(`Tag Filter Item ${index}:`, { original: item, originalId, value, label });
                  return { value, label, originalId };
                } else {
                  // For non-tag searches
                  const originalId = item.id || item.value || item.name || item.title || `item-${index}`;
                  const value = String(item.name || item.title || item.value || `item-${index}`);
                  const label = String(item.name || item.title || item.label || item.value || `Item ${index + 1}`);
                  return { value, label, originalId };
                }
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
          // console.warn('Invalid filter item removed:', filter);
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
            // console.log(`Duplicate filter value removed: ${filter.value} (${filter.label}) - value already exists`);
          }
          if (isLabelDuplicate) {
            // console.log(`Duplicate filter label removed: ${filter.value} (${filter.label}) - label already exists`);
          }
        }
      });

      // console.log(`Original filters: ${validatedSelectFilters.length}, Unique filters: ${uniqueSelectFilters.length}`);
      // console.log('Duplicate removal summary:', {
      //   original: validatedSelectFilters.length,
      //   unique: uniqueSelectFilters.length,
      //   removed: validatedSelectFilters.length - uniqueSelectFilters.length
      // });

      // console.log('Unique select filters:', uniqueSelectFilters);
      // console.log('Number of unique filters:', uniqueSelectFilters.length);

      // Set search types based on report type
      const searchTypes = reportType === 'learner' 
        ? [
            { value: 'name', label: 'Name' },
            { value: 'id', label: 'ID' }
          ]
        : [
            { value: 'tags', label: 'Tags' },
            { value: 'name', label: 'Name' }
          ];

      // Log final filter data for debugging
      console.log(`✅ Setting ${reportType} filter data:`, {
        searchTypes: searchTypes.length,
        selectFilters: uniqueSelectFilters.length,
        sampleFilters: uniqueSelectFilters.slice(0, 3)
      });

      const newFilterData = {
        searchTypes: searchTypes,
        selectFilters: uniqueSelectFilters.length > 0 ? uniqueSelectFilters : [],
        loading: false
      };

      setFilterData(prev => ({
        ...prev,
        [reportType]: newFilterData
      }));

    } catch (error) {
      console.error(`❌ Error fetching ${reportType} filter data:`, error);
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        reportType,
        searchType
      });
      
      // Set search types based on report type for error case
      const errorSearchTypes = reportType === 'learner' 
        ? [
            { value: 'name', label: 'Name' },
            { value: 'id', label: 'ID' }
          ]
        : [
            { value: 'tags', label: 'Tags' },
            { value: 'name', label: 'Name' }
          ];

      // Don't set "All" as fallback - set empty array instead
      // The component should handle empty arrays gracefully
      setFilterData(prev => ({
        ...prev,
        [reportType]: { 
          searchTypes: errorSearchTypes,
          selectFilters: [], // Empty array instead of "All"
          loading: false 
        }
      }));
    }
  };

  // Load initial filter data when component mounts (only search types)
  useEffect(() => {
    if (apiSession) {
      console.log('✅ API session available, initializing filter data');
      console.log('Auth method:', authMethod);
      console.log('Is NextAuth:', isNextAuth);
      console.log('Is Workday:', isWorkday);
      
      // Initialize with just search types for all report types
      setFilterData({
        assessment: {
          searchTypes: [
            { value: 'tags', label: 'Tags' },
            { value: 'name', label: 'Name' }
          ],
          selectFilters: [],
          loading: false
        },
        ojt: {
          searchTypes: [
            { value: 'tags', label: 'Tags' },
            { value: 'name', label: 'Name' },
          ],
          selectFilters: [],
          loading: false
        },
        learner: {
          searchTypes: [
            { value: 'name', label: 'Name' },
            { value: 'id', label: 'ID' }
          ],
          selectFilters: [],
          loading: false
        }
      });
    } else {
      console.log('❌ No API session available');
      console.log('Is authenticated:', isAuthenticated);
      console.log('Is NextAuth:', isNextAuth);
      console.log('Is Workday:', isWorkday);
      console.log('Has userInfo:', !!userInfo);
    }
  }, [apiSession, isAuthenticated, isNextAuth, isWorkday, authMethod, userInfo]);

  // Set back navigation header
  useEffect(() => {
    dispatch(setBackNavigation({ label: "Reporting" }));

    
  }, [dispatch]);

  // Function to handle search type selection and fetch filter data
  const handleSearchTypeChange = (reportType, searchType) => {
    
    
    if (searchType) {
      // console.log(`Loading ${reportType} filter options for search type:`, searchType);
      fetchFilterData(reportType, searchType);
    } else {
      // console.log(`Resetting ${reportType} filters`);
      // Reset filters when search type is cleared
      setFilterData(prev => ({
        ...prev,
        [reportType]: {
          ...prev[reportType],
          selectFilters: []
        }
      }));
    }
  };


  // Validate that date is complete (YYYY-MM-DD format)
  const isCompleteDate = (dateString) => {
    if (!dateString) return true; // Empty is valid (optional field)
    // Check if date matches YYYY-MM-DD format exactly
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    return datePattern.test(dateString);
  };

  const handleSearch = (reportType, filters) => {
    console.log('=== SEARCH HANDLER CALLED ===');
    console.log('Report type:', reportType);
    console.log('Filters:', filters);
    
    // STRICT VALIDATION - Prevent navigation if any validation fails
    // This is a safety check even though ReportSection should have validated
    
    // Validate filters
    if (!filters || !filters.searchType) {
      console.warn('Search attempted without search type - BLOCKING NAVIGATION');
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
             (str.match(/^\d{2}\/\d{2}\/\d{4}$/) && !str.match(/^\d{4}-\d{2}-\d{2}$/)); // MM/DD/YYYY format (not YYYY-MM-DD)
    };

    // Validate dates if provided - if date is added, it must be valid
    // Check for empty strings, whitespace, or invalid formats
    if (filters.startDate) {
      const startDateTrimmed = String(filters.startDate).trim();
      
      // Check if date contains invalid patterns (like "01/01/yyyy", "mm/dd/yyyy")
      if (hasInvalidDatePattern(startDateTrimmed)) {
        console.warn('Search attempted with invalid start date pattern - BLOCKING NAVIGATION');
        return; // Stop execution, no navigation
      }
      
      // Check if date is empty or just whitespace
      if (!startDateTrimmed || startDateTrimmed === '') {
        console.warn('Search attempted with empty start date - BLOCKING NAVIGATION');
        return; // Stop execution, no navigation
      }
      
      // Check if date is complete (YYYY-MM-DD format)
      if (!isCompleteDate(startDateTrimmed)) {
        console.warn('Search attempted with invalid start date format - BLOCKING NAVIGATION');
        return; // Stop execution, no navigation
      }
      
      // Additional validation - check if date is actually valid (not like 2025-13-45)
      const startDate = new Date(startDateTrimmed);
      if (isNaN(startDate.getTime())) {
        console.warn('Search attempted with invalid start date value - BLOCKING NAVIGATION');
        return; // Stop execution, no navigation
      }
      
      // Validate year range (1900-2100)
      const year = startDate.getFullYear();
      if (year < 1900 || year > 2100) {
        console.warn('Search attempted with start date out of range - BLOCKING NAVIGATION');
        return; // Stop execution, no navigation
      }
      
      // Verify the date string matches the parsed date (catches invalid dates like 2025-02-30)
      const [yearStr, monthStr, dayStr] = startDateTrimmed.split('-').map(Number);
      if (startDate.getFullYear() !== yearStr || 
          startDate.getMonth() + 1 !== monthStr || 
          startDate.getDate() !== dayStr) {
        console.warn('Search attempted with invalid start date (e.g., 2025-02-30) - BLOCKING NAVIGATION');
        return; // Stop execution, no navigation
      }
    }
    
    if (filters.endDate) {
      const endDateTrimmed = String(filters.endDate).trim();
      
      // Check if date contains invalid patterns (like "01/01/yyyy", "mm/dd/yyyy")
      if (hasInvalidDatePattern(endDateTrimmed)) {
        console.warn('Search attempted with invalid end date pattern - BLOCKING NAVIGATION');
        return; // Stop execution, no navigation
      }
      
      // Check if date is empty or just whitespace
      if (!endDateTrimmed || endDateTrimmed === '') {
        console.warn('Search attempted with empty end date - BLOCKING NAVIGATION');
        return; // Stop execution, no navigation
      }
      
      // Check if date is complete (YYYY-MM-DD format)
      if (!isCompleteDate(endDateTrimmed)) {
        console.warn('Search attempted with invalid end date format - BLOCKING NAVIGATION');
        return; // Stop execution, no navigation
      }
      
      // Additional validation - check if date is actually valid (not like 2025-13-45)
      const endDate = new Date(endDateTrimmed);
      if (isNaN(endDate.getTime())) {
        console.warn('Search attempted with invalid end date value - BLOCKING NAVIGATION');
        return; // Stop execution, no navigation
      }
      
      // Validate year range (1900-2100)
      const year = endDate.getFullYear();
      if (year < 1900 || year > 2100) {
        console.warn('Search attempted with end date out of range - BLOCKING NAVIGATION');
        return; // Stop execution, no navigation
      }
      
      // Verify the date string matches the parsed date (catches invalid dates like 2025-02-30)
      const [yearStr, monthStr, dayStr] = endDateTrimmed.split('-').map(Number);
      if (endDate.getFullYear() !== yearStr || 
          endDate.getMonth() + 1 !== monthStr || 
          endDate.getDate() !== dayStr) {
        console.warn('Search attempted with invalid end date (e.g., 2025-02-30) - BLOCKING NAVIGATION');
        return; // Stop execution, no navigation
      }
    }
    
    // Validate end date is greater than start date (if both are provided)
    if (filters.startDate && filters.endDate) {
      const startDate = new Date(filters.startDate);
      const endDate = new Date(filters.endDate);
      
      if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
        if (endDate <= startDate) {
          console.warn('Search attempted with end date <= start date - BLOCKING NAVIGATION');
          return; // Stop execution, no navigation
        }
      }
    }
    
    // Validate that at least one filter criteria is provided
    const hasSelectFilter = filters.selectFilter && Array.isArray(filters.selectFilter) && filters.selectFilter.length > 0;
    const hasStartDate = filters.startDate && String(filters.startDate).trim() !== '';
    const hasEndDate = filters.endDate && String(filters.endDate).trim() !== '';
    
    if (!hasSelectFilter && !hasStartDate && !hasEndDate) {
      console.warn('Search attempted without any filter criteria - BLOCKING NAVIGATION');
      return; // Stop execution, no navigation
    }
    
    // All validations passed - proceed with navigation
    console.log('All validations passed - proceeding with navigation');
    
    // Create query string from filters
    const queryParams = new URLSearchParams();
    
    if (filters.searchType) queryParams.set('searchType', filters.searchType);
    if (hasSelectFilter) {
      queryParams.set('selectFilter', filters.selectFilter.join(','));
    }
    if (hasStartDate) queryParams.set('startDate', String(filters.startDate).trim());
    if (hasEndDate) queryParams.set('endDate', String(filters.endDate).trim());
    
    const queryString = queryParams.toString();
    
    // Navigate to the specific report page with filters
    const reportUrls = {
      assessment: '/dashboard/reports/assessment',
      ojt: '/dashboard/reports/ojt',
      learner: '/dashboard/reports/learner'
    };
    
    const url = queryString ? 
      `${reportUrls[reportType]}?${queryString}` : 
      reportUrls[reportType];
    
    console.log('Redirecting to:', url);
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
    <div className="p-6 bg-gray-50" style={{ overflowY: "auto" , height: "calc(100vh - 100px)", paddingRight: "10px"}}>
      <div className=" mx-auto pr-6 pl-6">
        {/* <h1 className="text-3xl font-bold text-gray-800 mb-8">Reports</h1> */}
       
        
        <div className="space-y-8">
          {/* Assessment Report */}
          <ReportSection
            title="Assessment Report"
            description="Generate comprehensive assessment reports with detailed analytics and performance metrics."
            headerBgColor="#3685C0"
            buttonBgColor="#3685C0"
            reportType="assessment"
            onSearch={handleSearch}
            filterData={filterData.assessment}
            onRefreshFilters={() => fetchFilterData('assessment')}
            onSearchTypeChange={(searchType) => handleSearchTypeChange('assessment', searchType)}
          />

          {/* OJT Report */}
          <ReportSection
            title="OJT Report"
            description="Track On-the-Job Training progress, completion rates, and learner performance across all OJT programs."
            headerBgColor="#004F84"
            buttonBgColor="#004F84"
            reportType="ojt"
            onSearch={handleSearch}
            filterData={filterData.ojt}
            onRefreshFilters={() => fetchFilterData('ojt')}
            onSearchTypeChange={(searchType) => handleSearchTypeChange('ojt', searchType)}
          />

          {/* Learner Report */}
          <ReportSection
            title="Learner Report"
            description="Analyze individual learner performance, progress tracking, and engagement metrics across all learning activities."
            headerBgColor="#00847E"
            buttonBgColor="#00847E"
            reportType="learner"
            onSearch={handleSearch}
            filterData={filterData.learner}
            onRefreshFilters={() => fetchFilterData('learner')}
            onSearchTypeChange={(searchType) => handleSearchTypeChange('learner', searchType)}
          />
        </div>

      </div>
    </div>
  );
}

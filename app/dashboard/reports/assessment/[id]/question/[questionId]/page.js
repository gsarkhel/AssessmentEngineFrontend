"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { setBackNavigation } from "@/store/slices/global";
import { useDispatch } from "react-redux";
import { getQuestionStatistics } from "@/modules/report/api";
import { getApiSession } from "@/app/utils/sessionHelper";

export default function AssessmentQuestionDetailPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();
  const dispatch = useDispatch();
  
  // Use unified authentication method detection
  const {
    authMethod,
    isAuthenticated,
    isLoading,
    error: authError,
    userInfo,
    isNextAuth,
    isWorkday,
    nextAuthSession,
    workdayAuth,
    workdayUserInfo,
    workdayRefreshSession
  } = useAuthMethod();
  
  const assessmentId = params.id;
  const questionId = params.questionId;
  const questionSlug = searchParams?.get('slug') || questionId;

  const [questionData, setQuestionData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [assessmentName, setAssessmentName] = useState(null);

  // Fetch question statistics from API
  const fetchQuestionStatistics = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Get API session
      const apiSession = getApiSession({ 
        isNextAuth, 
        isWorkday, 
        session: session, 
        userInfo 
      });

      if (!apiSession?.accessToken) {
        throw new Error('No authentication token available');
      }

      if (!assessmentId || !questionId) {
        throw new Error('Missing required parameters: assessment ID or question ID');
      }

      // Fetch question statistics
      const response = await getQuestionStatistics(apiSession, assessmentId, questionId);
      
      if (!response.success) {
        throw new Error(response.error || 'Failed to fetch question statistics');
      }

      // Handle different response structures
      // API might return: {success: true, data: {data: {...}}} or {success: true, data: {...}}
      let apiData = response.data;
      if (apiData && apiData.data && (apiData.data.question || apiData.data.option_counts)) {
        // Response is nested: response.data.data
        apiData = apiData.data;
      }

      // Extract assessment name if available
      if (apiData.assessment_name) {
        setAssessmentName(apiData.assessment_name);
      } else if (apiData.assessment?.name) {
        setAssessmentName(apiData.assessment.name);
      }

      // Parse question data
      const apiQuestion = apiData.question || apiData;
      
      // Get option statistics from API response - check for option_counts first (new format)
      const optionStatistics = apiData.option_counts || apiData.options_statistics || apiData.statistics || [];
      
      // Parse options JSON from API
      let parsedOptions = null;
      try {
        const rawOptions = apiQuestion?.options || null;
        if (rawOptions) {
          parsedOptions = typeof rawOptions === "string" ? JSON.parse(rawOptions) : rawOptions;
        }
      } catch (parseErr) {
        console.warn("Failed to parse question options JSON:", parseErr);
      }
      
      // Extract choices from parsed options - handle different structures
      let questionOptions = [];
      if (parsedOptions) {
        if (Array.isArray(parsedOptions)) {
          questionOptions = parsedOptions;
        } else if (parsedOptions.choices && Array.isArray(parsedOptions.choices)) {
          questionOptions = parsedOptions.choices;
        } else if (parsedOptions.options && Array.isArray(parsedOptions.options)) {
          questionOptions = parsedOptions.options;
        }
      }
      
      // Fallback: If no choices found but we have option_counts, create options from option_counts
      if (questionOptions.length === 0 && Array.isArray(optionStatistics) && optionStatistics.length > 0) {
        questionOptions = optionStatistics.map((stat, idx) => ({
          label: stat.text || stat.option_label || stat.label || `Option ${idx + 1}`,
          value: stat.text || stat.option_value || stat.value || stat.label || `Option ${idx + 1}`,
          text: stat.text || stat.option_label || stat.label || `Option ${idx + 1}`,
          is_correct: false // We don't have this info from option_counts
        }));
      }
      
      const questionType = apiQuestion?.type || "SingleChoice";
      
      // Transform options with user percentages from API
      const transformedOptions = questionOptions.map((choice, index) => {
        const choiceText = choice.label || choice.value || choice.text || choice;
        const choiceValue = choice.value || choiceText;
        const isCorrect = choice.is_correct !== undefined ? choice.is_correct : false;
        
        // Find matching statistics for this option
        let userPercentage = null;
        let selectionCount = null;
        
        if (Array.isArray(optionStatistics) && optionStatistics.length > 0) {
          // Try to find matching statistics for this option
          // Priority: 1) Exact text match, 2) Index match, 3) Partial text match
          let optionStat = optionStatistics.find(stat => {
            // First priority: Exact text match (most reliable for option_counts format)
            if (stat.text) {
              // Match stat.text with choice.label, choice.value, or choiceText
              if (stat.text === choice.label || 
                  stat.text === choice.value || 
                  stat.text === choiceText || 
                  stat.text === choiceValue) {
                return true;
              }
            }
            return false;
          });
          
          // Second priority: Match by index if exact text match failed
          // The option_counts array should be in the same order as choices
          if (!optionStat && optionStatistics[index]) {
            // Verify the text matches (or at least similar)
            const indexStat = optionStatistics[index];
            if (indexStat.text && choiceText && 
                (indexStat.text === choice.label || 
                 indexStat.text === choice.value ||
                 indexStat.text === choiceText ||
                 indexStat.text === choiceValue ||
                 indexStat.text.toLowerCase() === choiceText.toLowerCase())) {
              optionStat = indexStat;
            }
          }
          
          // Third priority: Try partial text match (handle truncation)
          if (!optionStat) {
            optionStat = optionStatistics.find(stat => {
              if (stat.text && choiceText) {
                const statTextLower = stat.text.toLowerCase();
                const choiceTextLower = choiceText.toLowerCase();
                // Check if one contains the other (for truncated text)
                if (statTextLower.includes(choiceTextLower.substring(0, Math.min(20, choiceTextLower.length))) ||
                    choiceTextLower.includes(statTextLower.substring(0, Math.min(20, statTextLower.length)))) {
                  return true;
                }
              }
              // Try other matching fields
              return (
                stat.option_value === choiceValue ||
                stat.option_label === choiceText ||
                stat.value === choiceValue ||
                stat.label === choiceText
              );
            });
          }
          
          if (optionStat) {
            userPercentage = optionStat.percentage !== undefined && optionStat.percentage !== null 
              ? optionStat.percentage 
              : (optionStat.user_percentage !== undefined && optionStat.user_percentage !== null 
                  ? optionStat.user_percentage 
                  : optionStat.selection_percentage);
            selectionCount = optionStat.count !== undefined && optionStat.count !== null
              ? optionStat.count
              : (optionStat.selection_count !== undefined && optionStat.selection_count !== null
                  ? optionStat.selection_count
                  : optionStat.total_selections);
          }
        } else if (optionStatistics && typeof optionStatistics === 'object' && !Array.isArray(optionStatistics)) {
          // If statistics is an object keyed by option value
          const stat = optionStatistics[choiceValue] || optionStatistics[choiceText] || optionStatistics[index];
          if (stat) {
            userPercentage = stat.percentage || stat.user_percentage || stat.selection_percentage;
            selectionCount = stat.count || stat.selection_count || stat.total_selections;
          }
        }
        
        // Fallback to direct properties on choice if available
        if (userPercentage === null || userPercentage === undefined) {
          userPercentage = choice.user_percentage !== undefined ? choice.user_percentage : 
                          (choice.percentage !== undefined ? choice.percentage : 
                          (choice.selection_percentage !== undefined ? choice.selection_percentage : null));
        }
        if (selectionCount === null || selectionCount === undefined) {
          selectionCount = choice.selection_count !== undefined ? choice.selection_count : 
                          (choice.count !== undefined ? choice.count : null);
        }
        
        // Default to 0 if we have option_counts but no match found (for display purposes)
        if (userPercentage === null && Array.isArray(optionStatistics) && optionStatistics.length > 0) {
          userPercentage = 0;
        }
        if (selectionCount === null && Array.isArray(optionStatistics) && optionStatistics.length > 0) {
          selectionCount = 0;
        }
        
        return {
          id: index + 1,
          text: choiceText,
          label: choiceText,
          value: choiceValue,
          isCorrect,
          userPercentage,
          selectionCount,
          media_url: choice.media_url || '',
          media_type: choice.media_type || ''
        };
      });
      
      // Ensure percentages add up to 100% if we have statistics
      const hasPercentages = transformedOptions.some(opt => opt.userPercentage !== null);
      if (hasPercentages) {
        const totalPercentage = transformedOptions.reduce((sum, opt) => sum + (opt.userPercentage || 0), 0);
        if (totalPercentage !== 100 && transformedOptions.length > 0 && totalPercentage > 0) {
          // Normalize percentages to sum to 100%
          transformedOptions.forEach(opt => {
            if (opt.userPercentage !== null) {
              opt.userPercentage = Math.round((opt.userPercentage / totalPercentage) * 100);
            }
          });
          // Adjust last option to ensure exact 100%
          const newTotal = transformedOptions.reduce((sum, opt) => sum + (opt.userPercentage || 0), 0);
          if (newTotal !== 100 && transformedOptions.length > 0) {
            const difference = 100 - newTotal;
            const lastOptionWithPercentage = transformedOptions.findLast(opt => opt.userPercentage !== null);
            if (lastOptionWithPercentage) {
              lastOptionWithPercentage.userPercentage = (lastOptionWithPercentage.userPercentage || 0) + difference;
            }
          }
        }
      }

      // Check if this is a matching or ranking question
      const isMatchingQuestion = questionType === 'Matching' || questionType === 'MatchTheItems';
      const isRankingQuestion = questionType === 'Ranking';

      // Extract question text - try multiple possible fields
      const questionText = apiQuestion?.title || 
                          apiQuestion?.question || 
                          apiQuestion?.text || 
                          apiQuestion?.content ||
                          "";

      const transformedQuestion = {
        id: apiQuestion.id || questionId,
        custom_id: apiQuestion.custom_id || questionId,
        question: questionText,
        type: questionType,
        options: transformedOptions,
        explanation: apiQuestion.explanation || '',
        media_url: apiQuestion.media_url || '',
        media_type: apiQuestion.media_type || '',
        difficulty: apiQuestion.difficulty || 'N/A',
        isMatchingQuestion,
        isRankingQuestion
      };
      
      setQuestionData(transformedQuestion);
      setLoading(false);
    } catch (err) {
      console.error('Error fetching question statistics:', err);
      setError(err.message || 'Failed to load question data');
      setQuestionData(null);
      setLoading(false);
    }
  }, [assessmentId, questionId, isNextAuth, isWorkday, session, userInfo]);

  // Fetch question data from API
//   const fetchQuestionData = useCallback(async () => {
//     try {
//       setLoading(true);
//       setError(null);

//       if (!session?.accessToken) {
//         throw new Error('No authentication token available');
//       }

//       if (!questionSlug) {
//         throw new Error('Missing required parameter: question slug');
//       }

//       console.log('=== FETCHING QUESTION DATA ===');
//       console.log('Question Slug:', questionSlug);
//       console.log('Assessment ID:', assessmentId);
      
//       // Fetch question data using slug
//       const questionResponse = await getQuestionApi(session, questionSlug);
//       console.log('Question API response:', questionResponse);
      
//       if (!questionResponse || !questionResponse.data) {
//         throw new Error('Failed to fetch question data');
//       }

//       const apiQuestion = questionResponse.data;
      
//       // Try to fetch question statistics from assessment questions API to get option percentages
//       let optionStatistics = null;
//       try {
//         if (assessmentId) {
//           const questionsStatsResponse = await getQuestionsData(session, assessmentId);
//           console.log('Questions statistics API response:', questionsStatsResponse);
          
//           if (questionsStatsResponse.success && questionsStatsResponse.data) {
//             const questionsData = Array.isArray(questionsStatsResponse.data) 
//               ? questionsStatsResponse.data 
//               : questionsStatsResponse.data.data || [];
            
//             // Find the question in the statistics data
//             const questionStats = questionsData.find(q => 
//               q.slug === questionSlug || 
//               q.id?.toString() === questionId?.toString() ||
//               q.custom_id === questionId
//             );
            
//             if (questionStats && questionStats.options_statistics) {
//               optionStatistics = questionStats.options_statistics;
//               console.log('Found option statistics:', optionStatistics);
//             }
//           }
//         }
//       } catch (statsError) {
//         console.warn('Could not fetch option statistics:', statsError);
//         // Continue without statistics - not critical
//       }
      
//       // Helper function to normalize question type
//       const normalizeQuestionType = (type) => {
//         if (!type) return 'MultipleChoice';
//         const normalized = type.toString().toLowerCase();
//         if (normalized.includes('multiple')) return 'MultipleChoice';
//         if (normalized.includes('single')) return 'SingleChoice';
//         if (normalized.includes('true')) return 'TrueFalse';
//         if (normalized.includes('fill')) return 'FillInTheBlank';
//         if (normalized.includes('match')) return 'Matching';
//         if (normalized.includes('rank')) return 'Ranking';
//         return type;
//       };

//       // Parse options JSON from API
//       let parsedOptions = null;
//       try {
//         const rawOptions = apiQuestion?.options || null;
//         if (rawOptions) {
//           parsedOptions = typeof rawOptions === "string" ? JSON.parse(rawOptions) : rawOptions;
//         }
//       } catch (parseErr) {
//         console.warn("Failed to parse question options JSON:", parseErr);
//       }
      
//       const questionOptions = parsedOptions?.choices || [];
//       const questionType = normalizeQuestionType(apiQuestion?.type);
      
//       // Check if this is a matching or ranking question
//       const isMatchingQuestion = questionType === 'Matching' || questionType === 'MatchTheItems';
//       const isRankingQuestion = questionType === 'Ranking';
      
//       // Transform options with user percentages
//       // Match option statistics with options by value or label
//       const transformedOptions = questionOptions.map((choice, index) => {
//         const choiceText = choice.label || choice.value || choice.text || choice;
//         const choiceValue = choice.value || choiceText;
//         const isCorrect = choice.is_correct !== undefined ? choice.is_correct : false;
        
//         // Try to find matching statistics for this option
//         let userPercentage = null;
//         let selectionCount = null;
        
//         if (optionStatistics && Array.isArray(optionStatistics)) {
//           const optionStat = optionStatistics.find(stat => 
//             stat.option_value === choiceValue ||
//             stat.option_label === choiceText ||
//             stat.option_id === choice.id ||
//             stat.index === index
//           );
          
//           if (optionStat) {
//             userPercentage = optionStat.percentage || optionStat.user_percentage || optionStat.selection_percentage;
//             selectionCount = optionStat.count || optionStat.selection_count;
//           }
//         } else if (optionStatistics && typeof optionStatistics === 'object') {
//           // If statistics is an object keyed by option value
//           const stat = optionStatistics[choiceValue] || optionStatistics[choiceText] || optionStatistics[index];
//           if (stat) {
//             userPercentage = stat.percentage || stat.user_percentage || stat.selection_percentage;
//             selectionCount = stat.count || stat.selection_count;
//           }
//         }
        
//         // Fallback to direct properties on choice if available
//         if (userPercentage === null) {
//           userPercentage = choice.user_percentage || choice.percentage || choice.selection_percentage || null;
//         }
//         if (selectionCount === null) {
//           selectionCount = choice.selection_count || choice.count || null;
//         }
        
//         return {
//           id: index + 1,
//           text: choiceText,
//           label: choiceText,
//           value: choiceValue,
//           isCorrect,
//           userPercentage, // Percentage of users who selected this option
//           selectionCount, // Number of users who selected this option
//           media_url: choice.media_url || '',
//           media_type: choice.media_type || ''
//         };
//       });
      
//       // Add dummy user percentages if not available from API
//       // Distribute percentages: correct option gets higher percentage, others get lower
//       const totalOptions = transformedOptions.length;
//       const hasPercentages = transformedOptions.some(opt => opt.userPercentage !== null);
      
//       if (!hasPercentages && totalOptions > 0) {
//         // Calculate dummy percentages: correct option gets 70%, others split the remaining 30%
//         const correctOptions = transformedOptions.filter(opt => opt.isCorrect);
//         const incorrectOptions = transformedOptions.filter(opt => !opt.isCorrect);
        
//         if (correctOptions.length > 0) {
//           // Give correct option(s) 70% total, split among them
//           const correctPercentage = 70 / correctOptions.length;
//           correctOptions.forEach(opt => {
//             opt.userPercentage = Math.round(correctPercentage);
//           });
          
//           // Give incorrect options the remaining percentage, split among them
//           if (incorrectOptions.length > 0) {
//             const remainingPercentage = 100 - (correctOptions.length * Math.round(correctPercentage));
//             const incorrectPercentage = remainingPercentage / incorrectOptions.length;
//             incorrectOptions.forEach(opt => {
//               opt.userPercentage = Math.round(incorrectPercentage);
//             });
//           }
//         } else {
//           // If no correct option is marked, distribute evenly
//           const evenPercentage = 100 / totalOptions;
//           transformedOptions.forEach(opt => {
//             opt.userPercentage = Math.round(evenPercentage);
//           });
//         }
        
//         // Ensure percentages add up to 100% (adjust the last option if needed)
//         const totalPercentage = transformedOptions.reduce((sum, opt) => sum + (opt.userPercentage || 0), 0);
//         if (totalPercentage !== 100 && transformedOptions.length > 0) {
//           const difference = 100 - totalPercentage;
//           transformedOptions[transformedOptions.length - 1].userPercentage = 
//             (transformedOptions[transformedOptions.length - 1].userPercentage || 0) + difference;
//         }
//       }

//       const transformedQuestion = {
//         id: apiQuestion.id || questionId,
//         custom_id: apiQuestion.custom_id || questionId,
//         question: apiQuestion.title || apiQuestion.question || "",
//         type: questionType,
//         options: transformedOptions,
//         explanation: apiQuestion.explanation || '',
//         media_url: apiQuestion.media_url || '',
//         media_type: apiQuestion.media_type || '',
//         difficulty: apiQuestion.difficulty || 'N/A',
//         isMatchingQuestion,
//         isRankingQuestion
//       };

//       setQuestionData(transformedQuestion);
//     } catch (err) {
//       console.error('Error fetching question data:', err);
//       setError(err.message || 'Failed to load question data');
//       setQuestionData(null);
//     } finally {
//       setLoading(false);
//     }
//   }, [questionSlug, questionId, assessmentId, session?.accessToken]);

  // Set back navigation
  useEffect(() => {
    const startDate = searchParams?.get('startDate') || null;
    const endDate = searchParams?.get('endDate') || null;
    const backUrlParams = new URLSearchParams();
    if (startDate) backUrlParams.set('startDate', startDate);
    if (endDate) backUrlParams.set('endDate', endDate);
    const backUrl = `/dashboard/reports/assessment/${assessmentId}${backUrlParams.toString() ? '?' + backUrlParams.toString() : ''}`;
    
    dispatch(setBackNavigation({ 
      isBackEnable: true, 
      label: "Back to Assessment Report",
      backUrl: backUrl
    }));
  }, [assessmentId, searchParams, dispatch]);

  // Fetch question statistics when dependencies change
  useEffect(() => {
    if (assessmentId && questionId && isAuthenticated && !isLoading) {
      fetchQuestionStatistics();
    }
  }, [assessmentId, questionId, isAuthenticated, isLoading, fetchQuestionStatistics]);

  // Show loading while checking authentication
  if (isLoading || status === "loading" || loading) {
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
  if (!isAuthenticated || (!session && !userInfo)) {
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

  // Only show error if we have an actual error and no data
  if (error && !questionData) {
    return (
      <div className="p-6 bg-gray-50 min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-xl mb-4">Error loading question</div>
          <div className="text-gray-600 mb-4">{error}</div>
          <button 
            onClick={() => router.back()}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }
  
  // Show error if no questionData after loading completes
  if (!questionData && !loading && !isLoading && status !== "loading") {
    return (
      <div className="p-6 bg-gray-50 min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-xl mb-4">Question not found</div>
          <div className="text-gray-600 mb-4">Unable to load question data</div>
          <button 
            onClick={() => router.back()}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }
  
  // Don't render if we don't have questionData yet
  if (!questionData) {
    return null;
  }

  const getMediaStreamUrl = (mediaUrl) => {
    if (!mediaUrl) return '';
    if (mediaUrl.startsWith('http://') || mediaUrl.startsWith('https://')) {
      return mediaUrl;
    }
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com';
    const cleanMediaUrl = mediaUrl.startsWith('/') ? mediaUrl.slice(1) : mediaUrl;
    return `${apiBaseUrl}/api/media/stream/${cleanMediaUrl}`;
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen" style={{ overflowY: "auto" , height: "calc(100vh - 100px)", paddingRight: "10px"}}>
      <div className="mx-auto pr-6 pl-6">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center space-x-4 mb-4 ">
            <div className="flex items-center space-x-2">
              {assessmentId && (
              <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium flex-shrink-0">
                 ASM00{assessmentId}
                </span>
              )}
              {assessmentName && (
                <span className="text-lg font-semibold text-gray-800">{assessmentName}</span>
              )}
            </div>
          </div>
        </div>

        {/* Question Content */}
        <div className="bg-white rounded-lg shadow-lg p-8">
          {/* Question Text */}
          <div className="mb-6">
            <div className="flex items-start space-x-3 mb-3">
              <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium flex-shrink-0">
                {questionData.custom_id || questionId}
              </span>
              {questionData.question && questionData.question.trim() ? (
                <div 
                  className="text-gray-800 text-lg flex-1"
                  dangerouslySetInnerHTML={{ __html: questionData.question }}
                />
              ) : (
                <div className="text-gray-500 text-lg flex-1 italic">
                  Question text not available (ID: {questionData.id || questionId})
                </div>
              )}
            </div>
          </div>

          {/* Question Media */}
          {questionData.media_url && questionData.media_type && (
            <div className="mb-8 flex justify-center">
              {questionData.media_type === 'video' ? (
                <video
                  controls
                  src={getMediaStreamUrl(questionData.media_url)}
                  className="max-w-full max-h-80 rounded-lg shadow-md"
                />
              ) : (
                <img
                  src={getMediaStreamUrl(questionData.media_url)}
                  alt="Question media"
                  className="max-w-full max-h-80 rounded-lg shadow-md object-contain"
                />
              )}
            </div>
          )}

          {/* Options Section */}
          <div className="mb-8">
            <div className="space-y-3">
              {questionData.options && questionData.options.length > 0 ? (
                questionData.options.map((option) => {
                  const userPercentage = option.userPercentage !== null && option.userPercentage !== undefined 
                    ? option.userPercentage 
                    : null;
                  
                  // Format percentage
                  const percentageText = userPercentage !== null 
                    ? (typeof userPercentage === 'number' 
                        ? `${userPercentage.toFixed(0)}%` 
                        : userPercentage)
                    : '0%';
                  
                  return (
                    <div
                      key={option.id}
                      className="flex items-center space-x-3 py-2"
                    >
                      {/* User Percentage - displayed first */}
                      <div className="flex-shrink-0">
                        <span className="bg-gray-200 text-gray-800 px-3 py-1 rounded text-base font-medium">
                          {percentageText}
                        </span>
                      </div>
                      
                      {/* Option Text */}
                      <div className="flex-1">
                        {option.media_url ? (
                          <div className="flex items-center space-x-3">
                            <img
                              src={getMediaStreamUrl(option.media_url)}
                              alt={option.text}
                              className="max-w-[60px] max-h-[60px] object-contain rounded"
                            />
                            <span className="text-base text-gray-800">
                              {option.text || option.label}
                            </span>
                          </div>
                        ) : (
                          <span className="text-base text-gray-800">
                            {option.text || option.label}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-gray-500 text-center py-4">No options available</p>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}


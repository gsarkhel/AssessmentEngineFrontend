"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { setBackNavigation } from "@/store/slices/global";
import { useDispatch } from "react-redux";
import DropDownButton from "@/components/DropDownButton";
import QuestionPreviewRenderer from "@/components/QuestionPreviewRenderer";
import { getAssessmentLearnerDashboard, getQuestionDataApi } from "@/modules/report/api";
import { getQuestionApi } from "@/modules/question/api";

export default function QuestionPreviewPage() {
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
  
  const learnerId = params.id;
  const questionId = params.questionId;
  const questionSlug = searchParams?.get('questionSlug') || null;
  const assessmentId = searchParams?.get('assessmentId') || null;
  const assessmentTitle = searchParams?.get('title') || null;
  const attemptId = searchParams?.get('attemptId') || null;

  const [questionData, setQuestionData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const handleExport = (format) => {
    console.log("Exporting question data as", format);
    //alert(`Exporting question data as ${format}`);
  };

  // Fetch question data from API
  const fetchQuestionData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (!session?.accessToken) {
        throw new Error('No authentication token available');
      }

      if (!assessmentId || !learnerId || !questionId) {
        throw new Error('Missing required parameters: assessmentId, learnerId, or questionId');
      }

      // If questionSlug is provided, attemptId is required for the question API
      if (questionSlug && !attemptId) {
        throw new Error('Missing required parameter: attemptId is required when viewing question details');
      }

      // Parallelize API calls for better performance
      const assessmentPromise = getAssessmentLearnerDashboard(session, assessmentId, learnerId);
      const questionPromise = questionSlug && attemptId
        ? getQuestionDataApi(session, questionSlug, attemptId, assessmentId, learnerId).catch(err => {
            console.warn('Could not fetch full question details, using assessment data only:', err);
            return null; // Return null instead of throwing to allow parallel execution
          })
        : Promise.resolve(null);
      
      // Execute API calls in parallel
      const [assessmentResponse, questionResponse] = await Promise.all([
        assessmentPromise,
        questionPromise
      ]);
      
      if (!assessmentResponse?.success) {
        throw new Error(assessmentResponse?.error || 'Failed to fetch assessment data');
      }

      const apiData = assessmentResponse.data?.data || assessmentResponse.data;
      
      // Find the question in the assessment's questions array
      const questionFromAssessment = apiData?.questions?.find(
        q => q.id?.toString() === questionId.toString() || q.customid === questionId
      );

      if (!questionFromAssessment) {
        throw new Error('Question not found in assessment data');
      }

      // Extract full question data with learner response & attempt info (if available)
      const questionApiPayload = questionResponse?.data || questionResponse || null;
      const fullQuestionData = questionApiPayload?.question || null;
      const learnerResponse = questionApiPayload?.learner_response || null;
      const attemptInfo = questionApiPayload?.attempt_info || null;
      
      // Check if learner response is null (not attempted)
      const isNotAttempted = learnerResponse === null || learnerResponse === undefined;

      // Helper function to normalize/parse options that may be JSON strings
      const normalizeOptions = (opts) => {
        if (!opts) return opts;
        if (typeof opts === 'string') {
          try {
            return JSON.parse(opts);
          } catch (e) {
            console.warn('Failed to parse options JSON string:', e);
            return opts;
          }
        }
        return opts;
      };

      // Helper function to normalize question type (memoized logic)
      const normalizeQuestionType = (type) => {
        if (!type) return 'MultipleChoice';
        const normalized = type.toString().toLowerCase();
        if (normalized.includes('multiple')) return 'MultipleChoice';
        if (normalized.includes('single')) return 'SingleChoice';
        if (normalized.includes('true')) return 'TrueFalse';
        if (normalized.includes('fill')) return 'FillInTheBlank';
        if (normalized.includes('match')) return 'Matching';
        if (normalized.includes('rank')) return 'Ranking';
        return type; // Return as-is if it's already in correct format
      };

      // Transform the data to the format expected by the component
      const questionType = normalizeQuestionType(
        fullQuestionData?.type || learnerResponse?.question_type || questionFromAssessment.type
      );
      
      // Parse options JSON from API (string) and get choices array
      let parsedOptions = null;
      let parsedLearnerOptions = null;
      try {
        const rawOptions = fullQuestionData?.options || null;
        if (rawOptions) {
          parsedOptions = typeof rawOptions === "string" ? JSON.parse(rawOptions) : rawOptions;
        }
        
        // Also parse learner response options if available
        const rawLearnerOptions = learnerResponse?.question_options || null;
        if (rawLearnerOptions) {
          parsedLearnerOptions = typeof rawLearnerOptions === "string" ? JSON.parse(rawLearnerOptions) : rawLearnerOptions;
        }
      } catch (parseErr) {
        console.warn("Failed to parse question options JSON:", parseErr);
      }
      
      // Get options from full question data (for correct options display)
      const questionOptions = parsedOptions?.choices || parsedLearnerOptions?.choices || [];
      
      // Check if this is a matching question
      const isMatchingQuestion = questionType === 'Matching' || questionType === 'MatchTheItems';
      
      // Check if this is a ranking question
      const isRankingQuestion = questionType === 'Ranking';
      
      // Parse matching question answers (JSON format)
      // Handles both array format: [{"left": "...", "right": "..."}] and object format: {"left": "right"}
      let correctAnswerMap = {};
      let learnerAnswerMap = {};
      
      if (isMatchingQuestion) {
        try {
          const rawCorrectAnswer = fullQuestionData?.answer ?? learnerResponse?.question_answer ?? questionFromAssessment.correct_answer;
          let parsedAnswer = null;
          
          if (rawCorrectAnswer && typeof rawCorrectAnswer === 'string') {
            parsedAnswer = JSON.parse(rawCorrectAnswer);
          } else if (rawCorrectAnswer && typeof rawCorrectAnswer === 'object') {
            parsedAnswer = rawCorrectAnswer;
          }
          
          // Convert array format to map format if needed
          if (Array.isArray(parsedAnswer)) {
            parsedAnswer.forEach((match) => {
              if (match.left && match.right) {
                correctAnswerMap[match.left] = match.right;
              }
            });
          } else if (parsedAnswer && typeof parsedAnswer === 'object') {
            correctAnswerMap = parsedAnswer;
          }
        } catch (e) {
          console.warn('Failed to parse correct answer JSON:', e);
        }
        
        try {
          const rawLearnerAnswer = learnerResponse?.selected_answer ?? questionFromAssessment.learner_answer;
          let parsedLearnerAnswer = null;
          
          if (rawLearnerAnswer && typeof rawLearnerAnswer === 'string') {
            parsedLearnerAnswer = JSON.parse(rawLearnerAnswer);
          } else if (rawLearnerAnswer && typeof rawLearnerAnswer === 'object') {
            parsedLearnerAnswer = rawLearnerAnswer;
          }
          
          // Convert array format to map format if needed
          if (Array.isArray(parsedLearnerAnswer)) {
            parsedLearnerAnswer.forEach((match) => {
              if (match.left && match.right) {
                learnerAnswerMap[match.left] = match.right;
              }
            });
          } else if (parsedLearnerAnswer && typeof parsedLearnerAnswer === 'object') {
            learnerAnswerMap = parsedLearnerAnswer;
          }
        } catch (e) {
          console.warn('Failed to parse learner answer JSON:', e);
        }
      }
      
      // Parse ranking question answers (object format: {"1":"health","2":"relationships",...})
      let correctRankingMap = {};
      let learnerRankingMap = {};
      
      if (isRankingQuestion) {
        try {
          const rawCorrectAnswer = fullQuestionData?.answer ?? learnerResponse?.question_answer ?? questionFromAssessment.correct_answer;
          if (rawCorrectAnswer && typeof rawCorrectAnswer === 'string') {
            correctRankingMap = JSON.parse(rawCorrectAnswer);
          } else if (rawCorrectAnswer && typeof rawCorrectAnswer === 'object') {
            correctRankingMap = rawCorrectAnswer;
          }
        } catch (e) {
          console.warn('Failed to parse correct ranking answer:', e);
        }
        
        try {
          const rawLearnerAnswer = learnerResponse?.selected_answer ?? questionFromAssessment.learner_answer;
          if (rawLearnerAnswer && typeof rawLearnerAnswer === 'string') {
            learnerRankingMap = JSON.parse(rawLearnerAnswer);
          } else if (rawLearnerAnswer && typeof rawLearnerAnswer === 'object') {
            learnerRankingMap = rawLearnerAnswer;
          }
        } catch (e) {
          console.warn('Failed to parse learner ranking answer:', e);
        }
      }
      
      // Get learner's selected answer (for non-matching, non-ranking questions)
      const rawLearnerAnswer = learnerResponse?.selected_answer ?? questionFromAssessment.learner_answer;
      let learnerAnswerArray = Array.isArray(rawLearnerAnswer)
        ? rawLearnerAnswer
        : rawLearnerAnswer !== undefined && rawLearnerAnswer !== null && !isMatchingQuestion && !isRankingQuestion
        ? [rawLearnerAnswer]
        : [];
      
      // Convert indices to option values if learner_response contains question_options array
      // API may return selected_answer as indices (e.g., ["0", "1"]) instead of actual option values
      if (learnerResponse?.question_options && Array.isArray(learnerResponse.question_options) && learnerAnswerArray.length > 0) {
        const questionOptionsArray = learnerResponse.question_options;
        learnerAnswerArray = learnerAnswerArray.map((ans) => {
          // Check if answer is a numeric index (string or number)
          const index = parseInt(ans);
          if (!isNaN(index) && index >= 0 && index < questionOptionsArray.length) {
            // Return the actual option value at this index
            return questionOptionsArray[index];
          }
          // If not an index, return as-is (might already be the option value)
          return ans;
        });
      }
      
      // Get correct answer (for non-matching, non-ranking questions)
      const rawCorrectAnswer = fullQuestionData?.answer ?? learnerResponse?.question_answer ?? questionFromAssessment.correct_answer;
      let correctAnswerArray = Array.isArray(rawCorrectAnswer)
        ? rawCorrectAnswer
        : rawCorrectAnswer !== undefined && rawCorrectAnswer !== null && !isMatchingQuestion && !isRankingQuestion
        ? [rawCorrectAnswer]
        : [];
      
      // Convert indices to option values if learner_response contains question_options array
      // API may return question_answer as indices (e.g., ["0", "1"]) instead of actual option values
      if (learnerResponse?.question_options && Array.isArray(learnerResponse.question_options) && correctAnswerArray.length > 0) {
        const questionOptionsArray = learnerResponse.question_options;
        correctAnswerArray = correctAnswerArray.map((ans) => {
          // Check if answer is a numeric index (string or number)
          const index = parseInt(ans);
          if (!isNaN(index) && index >= 0 && index < questionOptionsArray.length) {
            // Return the actual option value at this index
            return questionOptionsArray[index];
          }
          // If not an index, return as-is (might already be the option value)
          return ans;
        });
      }
      
      // For matching questions, separate Column A and Column B
      let columnAItems = [];
      let columnBItems = [];
      let correctMatches = [];
      let learnerMatches = [];
        
        if (isMatchingQuestion) {
        // Separate items by column
        questionOptions.forEach((choice) => {
          const column = choice.column || 'A';
          // For Column A items, use media_url as identifier if label/value are null
          // For Column B items, use label as identifier
          const identifier = column === 'A' || column === 'a'
            ? (choice.media_url || choice.value || choice.label || choice.matchValue)
            : (choice.label || choice.value || choice.matchValue);
          
          const item = {
            id: identifier,
            label: choice.label || choice.value || (column === 'A' || column === 'a' ? '' : ''),
            value: identifier,
            match: choice.match || choice.matchValue || null,
            media_url: choice.media_url || '',
            media_type: choice.media_type || ''
          };
          
          if (column === 'A' || column === 'a') {
            columnAItems.push(item);
          } else {
            columnBItems.push(item);
          }
        });
        
        // Build the matches after all items are separated
        // Try to match by value, label, media_url, or find the key that contains the label/value/media_url
        correctMatches = columnAItems.map((colAItem) => {
          // Prioritize matchValue from the item itself (most reliable source)
          let correctMatchValue = colAItem.match || null;
          
          // If no matchValue, try answer map with multiple matching strategies - include media_url for Column A items
          if (!correctMatchValue) {
            correctMatchValue = correctAnswerMap[colAItem.value] || 
                              correctAnswerMap[colAItem.label] ||
                              correctAnswerMap[colAItem.id] ||
                              correctAnswerMap[colAItem.media_url];
            
            // If direct match not found, try to find a key that contains the label/value/media_url
            if (!correctMatchValue) {
              const matchingKey = Object.keys(correctAnswerMap).find(key => 
                key === colAItem.value || 
                key === colAItem.label ||
                key === colAItem.id ||
                key === colAItem.media_url ||
                (typeof colAItem.value === 'string' && colAItem.value.includes(key)) ||
                (typeof colAItem.label === 'string' && colAItem.label.includes(key)) ||
                (typeof colAItem.media_url === 'string' && colAItem.media_url.includes(key)) ||
                (typeof key === 'string' && key.includes(colAItem.value)) ||
                (typeof key === 'string' && key.includes(colAItem.label)) ||
                (typeof key === 'string' && colAItem.media_url && key.includes(colAItem.media_url))
              );
              if (matchingKey) {
                correctMatchValue = correctAnswerMap[matchingKey];
              }
            }
          }
          
          // Find the matching Column B item
          let matchedColB = null;
          if (correctMatchValue) {
            // First try exact matches (most reliable)
            matchedColB = columnBItems.find(b => {
              const bValue = String(b.value || '').trim();
              const bLabel = String(b.label || '').trim();
              const bId = String(b.id || '').trim();
              const matchValue = String(correctMatchValue || '').trim();
              
              return bValue === matchValue || 
                     bLabel === matchValue ||
                     bId === matchValue;
            });
            
            // If no exact match, try partial matches
            if (!matchedColB) {
              matchedColB = columnBItems.find(b => {
                const bValue = String(b.value || '').trim();
                const bLabel = String(b.label || '').trim();
                const matchValue = String(correctMatchValue || '').trim();
                
                return (bValue && matchValue && bValue.includes(matchValue)) ||
                       (bLabel && matchValue && bLabel.includes(matchValue)) ||
                       (matchValue && bValue && matchValue.includes(bValue)) ||
                       (matchValue && bLabel && matchValue.includes(bLabel));
              });
            }
            
            // If no Column B item found, create a temporary one from the answer value
            if (!matchedColB && correctMatchValue) {
              matchedColB = {
                id: correctMatchValue,
                label: correctMatchValue,
                value: correctMatchValue,
                match: null,
                media_url: '',
                media_type: ''
              };
            }
          }
          
          return {
            columnA: colAItem,
            columnB: matchedColB,
            isCorrect: true
          };
        });
        
        learnerMatches = columnAItems.map((colAItem) => {
          // Try multiple matching strategies for learner answer - include media_url for Column A items
          let learnerMatchValue = learnerAnswerMap[colAItem.value] || 
                                  learnerAnswerMap[colAItem.label] ||
                                  learnerAnswerMap[colAItem.id] ||
                                  learnerAnswerMap[colAItem.media_url];
          
          // If direct match not found, try to find a key that contains the label/value/media_url
          if (!learnerMatchValue) {
            const matchingKey = Object.keys(learnerAnswerMap).find(key => 
              key === colAItem.value || 
              key === colAItem.label ||
              key === colAItem.id ||
              key === colAItem.media_url ||
              (typeof colAItem.value === 'string' && colAItem.value.includes(key)) ||
              (typeof colAItem.label === 'string' && colAItem.label.includes(key)) ||
              (typeof colAItem.media_url === 'string' && colAItem.media_url.includes(key)) ||
              (typeof key === 'string' && key.includes(colAItem.value)) ||
              (typeof key === 'string' && key.includes(colAItem.label)) ||
              (typeof key === 'string' && colAItem.media_url && key.includes(colAItem.media_url))
            );
            if (matchingKey) {
              learnerMatchValue = learnerAnswerMap[matchingKey];
            }
          }
          
          // Get correct match value for comparison - prioritize matchValue from Column A item
          // This is the most reliable source as it comes directly from the API
          let correctMatchValue = colAItem.match || null;
          
          // Fallback to answer map if matchValue is not available
          if (!correctMatchValue) {
            correctMatchValue = correctAnswerMap[colAItem.value] || 
                                correctAnswerMap[colAItem.label] ||
                                correctAnswerMap[colAItem.id] ||
                                correctAnswerMap[colAItem.media_url];
            
            if (!correctMatchValue) {
              const matchingKey = Object.keys(correctAnswerMap).find(key => 
                key === colAItem.value || 
                key === colAItem.label ||
                key === colAItem.id ||
                key === colAItem.media_url ||
                (typeof colAItem.value === 'string' && colAItem.value.includes(key)) ||
                (typeof colAItem.label === 'string' && colAItem.label.includes(key)) ||
                (typeof colAItem.media_url === 'string' && colAItem.media_url.includes(key)) ||
                (typeof key === 'string' && key.includes(colAItem.value)) ||
                (typeof key === 'string' && key.includes(colAItem.label)) ||
                (typeof key === 'string' && colAItem.media_url && key.includes(colAItem.media_url))
              );
              if (matchingKey) {
                correctMatchValue = correctAnswerMap[matchingKey];
              }
            }
          }
          
          // Find the matching Column B item
          let matchedColB = null;
          if (learnerMatchValue) {
            // First try exact matches (most reliable)
            matchedColB = columnBItems.find(b => {
              const bValue = String(b.value || '').trim();
              const bLabel = String(b.label || '').trim();
              const bId = String(b.id || '').trim();
              const matchValue = String(learnerMatchValue || '').trim();
              
              return bValue === matchValue || 
                     bLabel === matchValue ||
                     bId === matchValue;
            });
            
            // If no exact match, try partial matches
            if (!matchedColB) {
              matchedColB = columnBItems.find(b => {
                const bValue = String(b.value || '').trim();
                const bLabel = String(b.label || '').trim();
                const matchValue = String(learnerMatchValue || '').trim();
                
                return (bValue && matchValue && bValue.includes(matchValue)) ||
                       (bLabel && matchValue && bLabel.includes(matchValue)) ||
                       (matchValue && bValue && matchValue.includes(bValue)) ||
                       (matchValue && bLabel && matchValue.includes(bLabel));
              });
            }
            
            // If no Column B item found, create a temporary one from the answer value
            if (!matchedColB && learnerMatchValue) {
              matchedColB = {
                id: learnerMatchValue,
                label: learnerMatchValue,
                value: learnerMatchValue,
                match: null,
                media_url: '',
                media_type: ''
              };
            }
          }
          
          // Compare learner's answer with correct answer
          // Normalize both values for comparison (trim whitespace, case-insensitive)
          const normalizedLearnerValue = learnerMatchValue ? String(learnerMatchValue).trim().toLowerCase() : '';
          const normalizedCorrectValue = correctMatchValue ? String(correctMatchValue).trim().toLowerCase() : '';
          const isCorrect = normalizedLearnerValue === normalizedCorrectValue && normalizedLearnerValue !== '';
          
          return {
            columnA: colAItem,
            columnB: matchedColB,
            isCorrect: isCorrect
          };
        });
      }
      
      // For ranking questions, build ranked lists
      let correctRankedItems = [];
      let learnerRankedItems = [];
      
      if (isRankingQuestion) {
        // Build correct ranking from object format: {"1":"health","2":"relationships",...}
        if (Object.keys(correctRankingMap).length > 0) {
          // Convert object to sorted array by rank position (keys)
          const sortedRanks = Object.keys(correctRankingMap)
            .map(key => parseInt(key))
            .sort((a, b) => a - b);
          
          correctRankedItems = sortedRanks.map((rank) => {
            const value = correctRankingMap[rank.toString()];
            const choice = questionOptions.find(opt => (opt.value || opt.label) === value);
            if (!choice) return null;
            return {
              id: value,
              label: choice.label || choice.value || choice.text,
              value: choice.value || choice.label,
              rank: rank,
              media_url: choice.media_url || '',
              media_type: choice.media_type || ''
            };
          }).filter(item => item !== null);
        } else {
          // Fallback: sort by correctRank or order
          correctRankedItems = [...questionOptions]
            .map((choice) => ({
              order: choice.correctRank ?? choice.order ?? 0,
              choice
            }))
            .sort((a, b) => a.order - b.order)
            .map(({ choice, order }, index) => ({
              id: choice.value || choice.label,
              label: choice.label || choice.value || choice.text,
              value: choice.value || choice.label,
              rank: order || index + 1,
              media_url: choice.media_url || '',
              media_type: choice.media_type || ''
            }));
        }
        
        // Build learner ranking
        if (Object.keys(learnerRankingMap).length > 0) {
          // Convert object to sorted array by rank position (keys)
          const sortedLearnerRanks = Object.keys(learnerRankingMap)
            .map(key => parseInt(key))
            .sort((a, b) => a - b);
          
          learnerRankedItems = sortedLearnerRanks.map((rank) => {
            const value = learnerRankingMap[rank.toString()];
            const choice = questionOptions.find(opt => (opt.value || opt.label) === value);
            if (!choice) return null;
            
            // Check if this item is in the correct position
            const correctValue = correctRankingMap[rank.toString()];
            const isCorrect = correctValue === value;
            
            return {
              id: value,
              label: choice.label || choice.value || choice.text,
              value: choice.value || choice.label,
              rank: rank,
              isCorrect,
              media_url: choice.media_url || '',
              media_type: choice.media_type || ''
            };
          }).filter(item => item !== null);
        } else {
          // Fallback: use original order
          learnerRankedItems = questionOptions.map((choice, index) => ({
            id: choice.value || choice.label,
            label: choice.label || choice.value || choice.text,
            value: choice.value || choice.label,
            rank: index + 1,
            isCorrect: false,
            media_url: choice.media_url || '',
            media_type: choice.media_type || ''
          }));
        }
      }
      
      // Transform correct options (for left side display)
      const correctOptions = (isMatchingQuestion || isRankingQuestion) ? [] : (questionOptions.length > 0 ? questionOptions.map((choice, index) => {
        const choiceText = choice.label || choice.value || choice.text || choice;
        const choiceValue = choice.value || choiceText;
        const isCorrect = choice.is_correct !== undefined
          ? choice.is_correct
          : correctAnswerArray.some((ans) => ans?.toString() === choiceValue?.toString());
        
          return {
          id: index + 1,
          text: choiceText,
            label: choiceText,
          value: choiceValue,
          isCorrect,
            media_url: choice.media_url || '',
            media_type: choice.media_type || ''
          };
      }) : []);
      
      // Transform learner response options (for right side display)
      const learnerResponseOptions = (isMatchingQuestion || isRankingQuestion) ? [] : (questionOptions.length > 0 ? questionOptions.map((choice, index) => {
        const choiceText = choice.label || choice.value || choice.text || choice;
        const choiceValue = choice.value || choiceText;
        const isSelected = learnerAnswerArray.some((ans) => ans?.toString() === choiceValue?.toString());
          const isCorrect = choice.is_correct !== undefined 
            ? choice.is_correct 
          : correctAnswerArray.some((ans) => ans?.toString() === choiceValue?.toString());
          
          return {
            id: index + 1,
            text: choiceText,
            label: choiceText,
          value: choiceValue,
          isSelected,
            isCorrect,
            media_url: choice.media_url || '',
            media_type: choice.media_type || ''
          };
      }) : []);
      
      const transformedQuestion = {
        id: questionFromAssessment.id || questionId,
        customid: questionFromAssessment.customid,
        custom_id: questionFromAssessment.customid || fullQuestionData?.custom_id,
        question: fullQuestionData?.title || learnerResponse?.question_title || questionFromAssessment.question || "",
        type: questionType,
        difficultyIndex: questionFromAssessment.overall_difficulty_index || 'N/A',
        status: learnerResponse?.is_correct ? 'Correct' : (learnerResponse?.is_correct === 0 ? 'Incorrect' : questionFromAssessment.status || 'N/A'),
        assessmentId: apiData?.current_assessment_details?.id || assessmentId,
        assessmentTitle: apiData?.current_assessment_details?.title || assessmentTitle || 'Assessment',
        learner_answer: rawLearnerAnswer,
        correct_answer: correctAnswerArray,
        correctOptions: correctOptions,
        learnerResponseOptions: learnerResponseOptions,
        options: correctOptions, // Keep for backward compatibility
        // Matching question specific data
        isMatchingQuestion,
        columnAItems,
        columnBItems,
        correctMatches,
        learnerMatches,
        // Ranking question specific data
        isRankingQuestion,
        correctRankedItems,
        learnerRankedItems,
        explanation: fullQuestionData?.explanation || '',
        media_url: fullQuestionData?.media_url || questionFromAssessment.media_url || '',
        media_type: fullQuestionData?.media_type || questionFromAssessment.media_type || '',
        learner_response: learnerResponse || null,
        attempt_info: attemptInfo || null,
        isNotAttempted: isNotAttempted
      };

      setQuestionData(transformedQuestion);
    } catch (err) {
      console.error('Error fetching question data:', err);
      setError(err.message || 'Failed to load question data');
      setQuestionData(null);
    } finally {
      setLoading(false);
    }
  }, [learnerId, assessmentId, questionId, questionSlug, attemptId, session?.accessToken]);

  // Set back navigation
  useEffect(() => {
    dispatch(setBackNavigation({ 
      isBackEnable: true, 
      label: "Learner Performance Report",
      backUrl: assessmentId 
        ? `/dashboard/reports/learner/${learnerId}/assessment/${assessmentId}?title=${encodeURIComponent(assessmentTitle || '')}`
        : `/dashboard/reports/learner/${learnerId}`
    }));
  }, [learnerId, assessmentId, assessmentTitle, dispatch]);

  // Fetch question data when dependencies change
  useEffect(() => {
    if (learnerId && assessmentId && questionId && session?.accessToken) {
      fetchQuestionData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [learnerId, assessmentId, questionId, questionSlug, attemptId, session?.accessToken]);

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

  if (error || !questionData) {
    return (
      <div className="p-6 bg-gray-50 min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-xl mb-4">Error loading question</div>
          <div className="text-gray-600 mb-4">{error || 'Question not found'}</div>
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

  return (
    <div className="p-6 bg-gray-50 min-h-screen" style={{maxHeight: "calc(100vh - 100px)", overflowY: "auto", paddingRight: "10px"}}>
      <div className="mx-auto pr-6 pl-6">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-4">
            <div className="flex gap-4">
                <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium">
                  {questionData.assessmentId}
                </span>
                <h3 className="text-lg font-semibold text-gray-800 mb-1">
                  {questionData.assessmentTitle}
                </h3>
              </div>
              {/* <h1 className="text-2xl font-bold text-gray-800">Question Preview</h1> */}
            </div>
            
            {/* <DropDownButton
              buttonText={"Export"}
              menu={["PDF", "CSV", "XLSX"]}
              onClickMenu={(value) => {
                console.log("Export clicked", value);
                handleExport(value);
              }}
            /> */}
          </div>
        </div>

        {/* Question Content */}
        <div className="bg-white rounded-lg shadow-lg p-8">
          {/* Question Text */}
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Question:</h2>
            <div className="bg-gray-50 p-6 rounded-lg border-l-4 border-blue-400">
              <div 
                className="text-gray-700 text-lg"
                dangerouslySetInnerHTML={{ __html: questionData.question }}
              />
            </div>
          </div>

          {/* Layout: Responses (Left) and Media (Right if present) */}
          {(() => {
            const hasMedia = questionData.media_url && questionData.media_type;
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
              <div className={`grid gap-6 mb-8 ${
                hasMedia 
                  ? 'grid-cols-1 lg:grid-cols-3' 
                  : 'grid-cols-1'
              }`}>
                {/* Responses Section - Full width when no media, 2/3 width (2 of 3 columns) when media exists */}
                <div className={hasMedia ? 'lg:col-span-2' : 'w-full'}>
                  {questionData.isRankingQuestion ? (
                    // Ranking Question Layout
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Correct Ranking */}
                      <div>
                        <h3 className="text-lg font-semibold text-gray-800 mb-4">Correct Options</h3>
                        <div className="space-y-3">
                          {questionData.correctRankedItems && questionData.correctRankedItems.length > 0 ? (
                            questionData.correctRankedItems.map((item, index) => (
                              <div
                                key={item.id || index}
                                className="flex items-center py-2 px-4 bg-white rounded border border-gray-200 shadow-sm"
                              >
                                {/* Drag Handle Icon */}
                                <span className="mr-4 flex-shrink-0">
                                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <circle cx="5" cy="6" r="1.5" fill="#222" />
                                    <circle cx="10" cy="6" r="1.5" fill="#222" />
                                    <circle cx="15" cy="6" r="1.5" fill="#222" />
                                    <circle cx="5" cy="13" r="1.5" fill="#222" />
                                    <circle cx="10" cy="13" r="1.5" fill="#222" />
                                    <circle cx="15" cy="13" r="1.5" fill="#222" />
                                  </svg>
                                </span>
                                {/* Option media if available */}
                                {item.media_url && (
                                  <div className="mr-2 flex-shrink-0">
                                    <img
                                      src={getMediaStreamUrl(item.media_url)}
                                      alt={item.label}
                                      className="max-w-[45px] max-h-[45px] object-contain"
                                    />
                                  </div>
                                )}
                                {/* Option text */}
                                <span 
                                  className="text-gray-800 text-base truncate flex-1 min-w-0" 
                                  title={item.label}
                                >
                                  {item.label}
                                </span>
                              </div>
                            ))
                          ) : (
                            <p className="text-gray-500 text-center py-4">No items available</p>
                          )}
                        </div>
                      </div>

                      {/* Learner Response Ranking */}
                      <div>
                        <h3 className="text-lg font-semibold text-gray-800 mb-4">Learner Response</h3>
                        <div className="space-y-3">
                          {questionData.isNotAttempted ? (
                            <p className="text-gray-500 text-center py-4 italic">Not Attempted</p>
                          ) : questionData.learnerRankedItems && questionData.learnerRankedItems.length > 0 ? (
                            questionData.learnerRankedItems.map((item, index) => {
                              const isCorrect = item.isCorrect !== undefined ? item.isCorrect : false;
                              return (
                                <div
                                  key={item.id || index}
                                  className={`flex items-center py-2 px-4 rounded border shadow-sm ${
                                    isCorrect
                                      ? 'bg-green-50 border-green-200'
                                      : 'bg-red-50 border-red-200'
                                  }`}
                                >
                                  {/* Drag Handle Icon */}
                                  <span className="mr-4 flex-shrink-0">
                                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                                      <circle cx="5" cy="6" r="1.5" fill="#222" />
                                      <circle cx="10" cy="6" r="1.5" fill="#222" />
                                      <circle cx="15" cy="6" r="1.5" fill="#222" />
                                      <circle cx="5" cy="13" r="1.5" fill="#222" />
                                      <circle cx="10" cy="13" r="1.5" fill="#222" />
                                      <circle cx="15" cy="13" r="1.5" fill="#222" />
                                    </svg>
                                  </span>
                                  {/* Option media if available */}
                                  {item.media_url && (
                                    <div className="mr-2 flex-shrink-0">
                                      <img
                                        src={getMediaStreamUrl(item.media_url)}
                                        alt={item.label}
                                        className="max-w-[45px] max-h-[45px] object-contain"
                                      />
                                    </div>
                                  )}
                                  {/* Option text */}
                                  <span 
                                    className={`text-base truncate flex-1 min-w-0 ${
                                      isCorrect ? 'text-green-800 font-medium' : 'text-red-800 font-medium'
                                    }`}
                                    title={item.label}
                                  >
                                    {item.label}
                                  </span>
                                </div>
                              );
                            })
                          ) : (
                            <p className="text-gray-500 text-center py-4">No response available</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : questionData.isMatchingQuestion ? (
                    // Matching Question Layout
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Correct Matches */}
                      <div>
                        <h3 className="text-lg font-semibold text-gray-800 mb-4">Correct Options</h3>
                        <div className="space-y-4">
                          {/* Column Headers */}
                          <div className="grid grid-cols-2 gap-4">
                            <h4 className="text-sm font-semibold text-gray-600">Column A</h4>
                            <h4 className="text-sm font-semibold text-gray-600">Column B</h4>
                          </div>
                          {/* Rows with aligned items */}
                          <div className="space-y-2">
                            {questionData.columnAItems && questionData.columnAItems.length > 0 ? (
                              questionData.columnAItems.map((item, index) => {
                                // Use index to get the corresponding match since correctMatches is built by mapping over columnAItems
                                const match = questionData.correctMatches?.[index];
                                // Fallback to find if index doesn't work (for safety)
                                const matchByFind = match || questionData.correctMatches?.find(m => 
                                  m.columnA.value === item.value || 
                                  m.columnA.media_url === item.media_url ||
                                  m.columnA.id === item.id ||
                                  m.columnA === item
                                );
                                const columnBLabel = matchByFind?.columnB?.label || '—';
                                return (
                                  <div key={item.id || index} className="grid grid-cols-2 gap-4">
                                    {/* Column A Item */}
                                    <div className="p-3 rounded-lg border border-gray-200 bg-white flex items-center justify-center min-h-[80px]">
                                      {item.media_url ? (
                                        <img
                                          src={getMediaStreamUrl(item.media_url)}
                                          alt={item.label || `Column A item ${index + 1}`}
                                          className="max-w-full max-h-[60px] object-contain"
                                        />
                                      ) : (
                                        <span className="text-gray-800 text-base">{item.label || '—'}</span>
                                      )}
                                    </div>
                                    {/* Column B Item */}
                                    <div className="p-3 rounded-lg border border-gray-200 bg-white relative min-h-[80px] flex items-center">
                                      <span className="text-gray-800 text-base pr-6 block truncate flex-1" title={columnBLabel}>
                                        {columnBLabel}
                                      </span>
                                      <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                      </svg>
                                    </div>
                                  </div>
                                );
                              })
                            ) : (
                              <p className="text-gray-500 text-sm">No items</p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Learner Response Matches */}
                      <div>
                        <h3 className="text-lg font-semibold text-gray-800 mb-4">Learner Response</h3>
                        <div className="space-y-4">
                          {questionData.isNotAttempted ? (
                            <p className="text-gray-500 text-center py-4 italic">Not Attempted</p>
                          ) : (
                            <>
                              {/* Column Headers */}
                              <div className="grid grid-cols-2 gap-4">
                                <h4 className="text-sm font-semibold text-gray-600">Column A</h4>
                                <h4 className="text-sm font-semibold text-gray-600">Column B</h4>
                              </div>
                              {/* Rows with aligned items */}
                              <div className="space-y-2">
                                {questionData.columnAItems && questionData.columnAItems.length > 0 ? (
                                  questionData.columnAItems.map((item, index) => {
                                    // Use index to get the corresponding match since learnerMatches is built by mapping over columnAItems
                                    const match = questionData.learnerMatches?.[index];
                                    // Fallback to find if index doesn't work (for safety)
                                    const matchByFind = match || questionData.learnerMatches?.find(m => 
                                      m.columnA.value === item.value || 
                                      m.columnA.media_url === item.media_url ||
                                      m.columnA.id === item.id ||
                                      m.columnA === item
                                    );
                                    const isCorrect = matchByFind?.isCorrect;
                                    const columnBLabel = matchByFind?.columnB?.label || '—';
                                    return (
                                      <div key={item.id || index} className="grid grid-cols-2 gap-4">
                                        {/* Column A Item */}
                                        <div className="p-3 rounded-lg border border-gray-200 bg-white flex items-center justify-center min-h-[80px]">
                                          {item.media_url ? (
                                            <img
                                              src={getMediaStreamUrl(item.media_url)}
                                              alt={item.label || `Column A item ${index + 1}`}
                                              className="max-w-full max-h-[60px] object-contain"
                                            />
                                          ) : (
                                            <span className="text-gray-800 text-base">{item.label || '—'}</span>
                                          )}
                                        </div>
                                        {/* Column B Item */}
                                        <div className={`p-3 rounded-lg border relative min-h-[80px] flex items-center ${
                                          isCorrect 
                                            ? 'border-green-500 bg-green-50' 
                                            : matchByFind?.columnB 
                                            ? 'border-red-500 bg-red-50' 
                                            : 'border-gray-200 bg-white'
                                        }`} title={columnBLabel}>
                                          <span className={`text-base pr-6 block truncate flex-1 ${
                                            isCorrect ? 'text-green-800 font-medium' : matchByFind?.columnB ? 'text-red-800 font-medium' : 'text-gray-800'
                                          }`} title={columnBLabel}>
                                            {columnBLabel}
                                          </span>
                                          <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                          </svg>
                                        </div>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <p className="text-gray-500 text-sm">No items</p>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    // Regular Question Layout
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Correct Options */}
                      <div>
                        <h3 className="text-lg font-semibold text-gray-800 mb-4">Correct Options</h3>
                        <div className="space-y-3">
                          {questionData.correctOptions && questionData.correctOptions.length > 0 ? (
                            questionData.correctOptions.map((option) => {
                              const isCorrect = option.isCorrect !== undefined ? option.isCorrect : option.is_correct;
                              return (
                                <div
                                  key={option.id}
                                  className="flex items-center space-x-3 py-2"
                                >
                                  {/* Checkmark */}
                                  <div className="flex-shrink-0 w-6 flex justify-center">
                                    {isCorrect ? (
                                      <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                      </svg>
                                    ) : (
                                      <svg className="w-5 h-5 text-gray-300" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                      </svg>
                                    )}
                                  </div>
                                  {/* Option text */}
                                  <span 
                                    className="text-gray-800 text-base truncate flex-1 min-w-0" 
                                    title={option.text || option.label || option.value}
                                  >
                                    {option.text || option.label || option.value}
                                  </span>
                                </div>
                              );
                            })
                          ) : (
                            <p className="text-gray-500 text-center py-4">No options available</p>
                          )}
                        </div>
                      </div>

                      {/* Learner Response */}
                      <div>
                        <h3 className="text-lg font-semibold text-gray-800 mb-4">Learner Response</h3>
                        <div className="space-y-3">
                          {questionData.isNotAttempted ? (
                            <p className="text-gray-500 text-center py-4 italic">Not Attempted</p>
                          ) : questionData.learnerResponseOptions && questionData.learnerResponseOptions.length > 0 ? (
                            questionData.learnerResponseOptions.map((option) => {
                              const isSelected = option.isSelected !== undefined ? option.isSelected : option.is_selected;
                              const isCorrect = option.isCorrect !== undefined ? option.isCorrect : option.is_correct;
                              const optionText = option.text || option.label || option.value;
                              return (
                                <div
                                  key={option.id}
                                  className={`flex items-center space-x-3 py-2 ${
                                    isSelected ? 'bg-gray-50' : ''
                                  }`}
                                >
                                  {/* Checkmark */}
                                  <div className="flex-shrink-0 w-6 flex justify-center">
                                    {isSelected ? (
                                      isCorrect ? (
                                        <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                        </svg>
                                      ) : (
                                        <svg className="w-5 h-5 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                                          <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                        </svg>
                                      )
                                    ) : (
                                      <svg className="w-5 h-5 text-gray-300" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                      </svg>
                                    )}
                                  </div>
                                  {/* Option text */}
                                  <span 
                                    className={`text-base truncate flex-1 min-w-0 ${
                                      isSelected ? 'text-gray-900 font-medium' : 'text-gray-500'
                                    }`}
                                    title={optionText}
                                  >
                                    {optionText}
                                  </span>
                                </div>
                              );
                            })
                          ) : (
                            <p className="text-gray-500 text-center py-4">No response available</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
          </div>

                {/* Right Side - Media (only shown if media exists) */}
                {hasMedia && (
                  <div className="flex justify-center items-start">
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
              </div>
            );
          })()}

          {/* Options Analysis */}
          {/* <div className="mb-8">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Options Analysis:</h3>
            <div className="space-y-4">
              {questionData.options.map((option) => (
                <div
                  key={option.id}
                  className={`p-4 rounded-lg border-2 transition-colors ${
                    option.isSelected && option.isCorrect
                      ? 'border-green-500 bg-green-50'
                      : option.isSelected && !option.isCorrect
                      ? 'border-red-500 bg-red-50'
                      : option.isCorrect
                      ? 'border-green-300 bg-green-25'
                      : 'border-gray-200 bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-gray-700 font-medium">{option.text}</span>
                    <div className="flex items-center space-x-2">
                      {option.isSelected && (
                        <span className="text-sm font-medium text-blue-600 bg-blue-100 px-2 py-1 rounded">
                          Selected
                        </span>
                      )}
                      {option.isCorrect && (
                        <span className="text-sm font-medium text-green-600 bg-green-100 px-2 py-1 rounded">
                          Correct
                        </span>
                      )}
                      {option.isSelected && option.isCorrect && (
                        <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                      {option.isSelected && !option.isCorrect && (
                        <svg className="w-5 h-5 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                        </svg>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div> */}

          {/* Explanation */}
          {/* {questionData.explanation && (
            <div className="mb-8">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Explanation:</h3>
              <div className="bg-blue-50 p-6 rounded-lg border-l-4 border-blue-400">
                <p className="text-gray-700">{questionData.explanation}</p>
              </div>
            </div>
          )} */}

          {/* Question Details */}
          {/* <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-gray-50 p-6 rounded-lg">
              <h4 className="font-semibold text-gray-700 mb-2">Difficulty</h4>
              <span className={`font-medium text-lg ${
                questionData.difficultyIndex === 'Easy' ? 'text-green-600' : 
                questionData.difficultyIndex === 'Medium' ? 'text-orange-600' : 
                questionData.difficultyIndex === 'Hard' ? 'text-red-600' : 
                'text-gray-600'
              }`}>
                {questionData.difficultyIndex}
              </span>
            </div>
            <div className="bg-gray-50 p-6 rounded-lg">
              <h4 className="font-semibold text-gray-700 mb-2">Status</h4>
              <span className={`font-medium text-lg ${
                questionData.status === 'Correct' ? 'text-green-600' : 
                questionData.status === 'Incorrect' ? 'text-red-600' : 
                'text-gray-600'
              }`}>
                {questionData.status}
              </span>
            </div>
            <div className="bg-gray-50 p-6 rounded-lg">
              <h4 className="font-semibold text-gray-700 mb-2">Type</h4>
              <span className="font-medium text-lg text-gray-800">
                {questionData.type.replace('_', ' ').toUpperCase()}
              </span>
            </div>
          </div> */}
        </div>
      </div>
    </div>
  );
}

"use client";
import React, { useState, useEffect } from "react";
import QuestionPreviewRenderer from "./QuestionPreviewRenderer";

const QuestionImportPreviewModal = ({ 
  isOpen, 
  onClose, 
  onConfirmImport, 
  questions = [], 
  isImporting = false,
  previewData = null 
}) => {
  // State for each question's selected language (default = "en")
  const [questionLanguages, setQuestionLanguages] = useState({});

  // Initialize state so each question starts with its actual language
  useEffect(() => {
    if (questions?.length) {
      const defaults = {};
      questions.forEach(q => {
        defaults[q.id] = q.language || "en";
      });
      setQuestionLanguages(defaults);
    }
  }, [questions]);

  // Get available languages for a specific question
  const getAvailableLanguagesForQuestion = (question) => {
    const languages = [question.language || "en"]; // Use the question's actual language
    if (question.available_languages && question.available_languages.length > 0) {
      question.available_languages.forEach(lang => {
        if (!languages.includes(lang)) {
          languages.push(lang);
        }
      });
    }
    return languages;
  };

  // Return a clean copy of the question in the selected language only
  const getQuestionInLanguage = (question, lang) => {
    // For import questions, we don't have translations, so just return the original
    return {
      id: question.id,
      type: question.type,
      title: question.title,
      options: question.options,
      answer: question.answer,
      language: question.language || "en",
      media_url: question.media_url,
      media_type: question.media_type,
    };
  };

  // Handle language change per question
  const handleLanguageChange = (questionId, language) => {
    setQuestionLanguages(prev => ({
      ...prev,
      [questionId]: language,
    }));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-2 sm:p-4">
      <div className="bg-white rounded-lg flex flex-col max-h-[90vh] overflow-hidden">
        {/* Fixed Header */}
        <div
          className="bg-white border-b border-gray-200"
          style={{
            position: "sticky",
            top: 0,
            zIndex: 1000,
            paddingTop: "1rem",
            paddingBottom: "1rem",
          }}
        >
          <div className="flex justify-between items-center px-4 sm:px-6 relative">
            <div className="flex-1 min-w-0 pr-12">
              <h2 className="text-lg sm:text-xl font-semibold truncate" style={{ lineHeight: "1.5" }}>
                Import Preview ({questions.length} questions)
              </h2>
              {previewData && (
                <div className="text-xs sm:text-sm text-gray-600 mt-1 flex flex-wrap gap-2" style={{ lineHeight: "1.5" }}>
                  {/* <span className="text-green-600">{previewData.summary?.valid_questions || questions.length} valid</span>
                  {previewData.summary?.invalid_questions > 0 && (
                    <span className="text-red-600">{previewData.summary.invalid_questions} invalid</span>
                  )} */}
                  {/* {previewData.summary?.languages && (
                    <span className="text-blue-600">
                      {Object.keys(previewData.summary.languages).length} languages
                    </span>
                  )} */}
                </div>
              )}
            </div>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700 text-2xl absolute right-4 sm:right-6"
              style={{
                zIndex: 1001,
                top: "50%",
                transform: "translateY(-50%)",
              }}
            >
              <i className="fas fa-times"></i>
            </button>
          </div>
        </div>

        {/* Scrollable Questions Preview */}
        <div className="flex-1 overflow-y-auto p-6 min-h-0">
          {questions.length === 0 ? (
            <div className="text-center text-gray-500 py-8">
              <i className="fas fa-question-circle text-4xl mb-4"></i>
              <p>No questions to preview</p>
            </div>
          ) : (

            <div className="space-y-6">
              {questions.map((question, index) => {
                const selectedLanguage = questionLanguages[question.id] || "en";
                const availableLanguages = getAvailableLanguagesForQuestion(question);
                const hasTranslations = availableLanguages.length > 1;

                const currentQuestion = getQuestionInLanguage(
                  question,
                  selectedLanguage
                );

                const hasTranslation =
                  selectedLanguage !== "en" &&
                  question.available_languages?.includes(selectedLanguage);

                const isFallback = selectedLanguage !== "en" && !hasTranslation;

                return (
                  <div
                    key={`${question.id}-${index}-${selectedLanguage}`}
                    className={`border rounded-lg p-4 ${
                      question.status === 'invalid' 
                        ? 'border-red-200 bg-red-50' 
                        : 'border-gray-200'
                    }`}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-500">
                          Question {index + 1}
                        </span>
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded">
                          {question.type}
                        </span>
                        {/* {question.status && (
                          <span className={`px-2 py-1 text-xs rounded ${
                            question.status === 'valid' 
                              ? 'bg-green-100 text-green-800' 
                              : 'bg-red-100 text-red-800'
                          }`}>
                            {question.status}
                          </span>
                        )} */}
                        {/* {question.language && (
                          <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded">
                            {question.language.toUpperCase()}
                          </span>
                        )} */}
                        {/* {selectedLanguage !== "en" && hasTranslation && (
                          <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
                            {selectedLanguage.toUpperCase()}
                          </span>
                        )}
                        {isFallback && (
                          <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">
                            {selectedLanguage.toUpperCase()} (Fallback to English)
                          </span>
                        )} */}
                      </div>

                      {/* Per-question Language Selector */}
                      {/* {hasTranslations && (
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-medium text-gray-600">
                            Language ({availableLanguages.length}):
                          </label>
                          <select
                            value={selectedLanguage}
                            onChange={(e) =>
                              handleLanguageChange(question.id, e.target.value)
                            }
                            className="px-2 py-1 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                          >
                            {availableLanguages.map(lang => (
                              <option key={lang} value={lang}>
                                {lang === "en" ? "English" : lang.toUpperCase()}
                              </option>
                            ))}
                          </select>
                        </div>
                      )} */}
                    </div>

                    {question.status === 'valid' ? (
                      <QuestionPreviewRenderer
                        question={currentQuestion}
                        questionType={currentQuestion.type}
                        isInteractive={false}
                      />
                    ) : (
                      <div className="text-red-600 text-sm">
                        <i className="fas fa-exclamation-triangle mr-2"></i>
                        This question has validation errors and will not be imported.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        
      </div>
    </div>
  );
};

export default QuestionImportPreviewModal;

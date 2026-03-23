"use client";
import React, { useState, useEffect } from "react";
import QuestionPreviewRenderer from "./QuestionPreviewRenderer";
import CustomSelectDropdown from "./CustomSelectDropdown";

const QuestionBankPreviewModal = ({ questions, onClose }) => {
  // State for each question's selected language (default = "en")
  const [questionLanguages, setQuestionLanguages] = useState({});

  // Initialize state so each question starts with English
  useEffect(() => {
    if (questions?.length) {
      const defaults = {};
      questions.forEach(q => {
        defaults[q.id] = "en";
      });
      setQuestionLanguages(defaults);
    }
  }, [questions]);

  // Get available languages for a specific question
  const getAvailableLanguagesForQuestion = (question) => {
    const languages = ["en"]; // Always include English
    if (question.translated && question.translated.length > 0) {
      question.translated.forEach(trans => {
        if (!languages.includes(trans.language)) {
          languages.push(trans.language);
        }
      });
    }
    return languages;
  };

  // Return a clean copy of the question in the selected language only
  const getQuestionInLanguage = (question, lang) => {
    if (lang === "en") {
      return {
        id: question.id,
        type: question.type,
        title: question.title,
        options: question.options,
        answer: question.answer,
        language: "en",
        media_url: question.media_url,
        media_type: question.media_type,
      };
    }

    const translated = question.translated?.find(t => t.language === lang);

    if (translated) {
      return {
        id: question.id,
        type: question.type,
        title: translated.title,
        options: translated.options,
        answer: translated.answer,
        language: translated.language,
        media_url: translated.media_url || question.media_url,
        media_type: translated.media_type || question.media_type,
      };
    }

    // fallback: English
    return {
      id: question.id,
      type: question.type,
      title: question.title,
      options: question.options,
      answer: question.answer,
      language: "en",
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

  return (
    <div style={{ position: "relative", width: "100%" }}>
      {/* Fixed Header Section */}
      <div
        className="bg-white border-b border-gray-200"
        style={{
          position: "sticky",
          top: "-1.5rem",
          zIndex: 1000,
          paddingTop: "1rem",
          paddingBottom: "1rem",
          marginTop: "-1.5rem",
          marginLeft: "-1.5rem",
          marginRight: "-1.5rem",
          paddingLeft: "1.5rem",
          paddingRight: "1.5rem",
        }}
      >
        <div className="relative">
          {/* Close button aligned with title */}
          <button
            type="button"
            className="text-2xl text-gray-600 hover:text-gray-800 focus:outline-none cursor-pointer"
            style={{
              position: "absolute",
              zIndex: 1001,
              width: "40px",
              height: "40px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              right: "0.5rem",
              top: "0.5rem",
            }}
            onClick={onClose}
          >
            <i className="fas fa-times"></i>
          </button>

          <div className="pr-12">
            <h2 className="text-xl font-semibold" style={{ lineHeight: "1.5" }}>Question Bank Preview</h2>
            <p className="text-sm text-gray-600 mt-1" style={{ lineHeight: "1.5" }}>
              Each question displays in one language at a time. English is selected by default. Use the dropdown to switch languages.
            </p>
          </div>
        </div>
      </div>

      {/* Scrollable Content - No overflow here since PopupWindow handles it */}
      <div style={{ paddingTop: "1rem", paddingBottom: "1rem" }}>
        {/* Questions Preview */}
        <div className="space-y-6" style={{ paddingRight: "0.5rem" }}>
          {questions.map((question, index) => {
            const selectedLanguage = questionLanguages[question.id] || "en";
            const availableLanguages = getAvailableLanguagesForQuestion(question);
            const hasTranslations = Array.isArray(question.translated) && question.translated.length > 0;

            const currentQuestion = getQuestionInLanguage(
              question,
              selectedLanguage
            );

            const hasTranslation =
              selectedLanguage !== "en" &&
              question.translated?.find(
                t => t.language === selectedLanguage
              );

            const isFallback = selectedLanguage !== "en" && !hasTranslation;

            return (
              <div
                key={`${question.id}-${selectedLanguage}`}
                className="border border-gray-200 rounded-lg p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-500">
                      Question {index + 1}
                    </span>
                    {selectedLanguage !== "en" && hasTranslation && (
                      <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
                        {selectedLanguage.toUpperCase()}
                      </span>
                    )}
                    {isFallback && (
                      <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">
                        {selectedLanguage.toUpperCase()} (Fallback to English)
                      </span>
                    )}
                  </div>

                  {/* Per-question Language Selector */}
                  {hasTranslations && (
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-medium text-gray-600">
                        Language ({availableLanguages.length}):
                      </label>
                      <div className="min-w-[120px]">
                        <CustomSelectDropdown
                          options={availableLanguages.map((lang) => ({
                            value: lang,
                            label: lang === "en" ? "English" : lang.toUpperCase(),
                            code: lang
                          }))}
                          value={selectedLanguage}
                          onChange={(e) =>
                            handleLanguageChange(question.id, e.target.value)
                          }
                          placeholder="Select language"
                          className="text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <QuestionPreviewRenderer
                  question={currentQuestion}
                  questionType={currentQuestion.type}
                  isInteractive={false}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default QuestionBankPreviewModal;

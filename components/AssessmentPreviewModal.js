"use client";
import React, { useState, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useModal } from "@/lib/ModalProvider";
import { getAssessmentBySlug, getAssessmentBySlugDetails } from "@/modules/assessment/api";
import { getQuestionBankApi } from "@/modules/question-bank/api";
import { getAllQuestionsApi } from "@/modules/question/api";
import { getApiSession } from "@/app/utils/sessionHelper";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import QuestionPreviewRenderer from "./QuestionPreviewRenderer";
import CustomSelectDropdown from "./CustomSelectDropdown";

// Reusable Image with Modal Component
const ImageWithModal = ({ src, alt, className, mediaType = "image" }) => {
  const { openModal, closeModal } = useModal();

  const handleImageClick = () => {
    if (mediaType === "video") {
      openModal(
        <div className="flex gap-4">
          <video
            controls
            src={src}
            style={{
              maxWidth: "80vw",
              maxHeight: "80vh",
              borderRadius: 8,
            }}
          />
          <button
            className=""
            style={{maxHeight: "20px !important", fontSize:"1.5em", cursor:"pointer"}}
            onClick={closeModal}
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      );
    } else {
      openModal(
        <div className="flex gap-4">
          <img
            src={src}
            alt={alt || "Big Preview"}
            style={{
              maxWidth: "80vw",
              maxHeight: "80vh",
              borderRadius: 8,
            }}
          />
          <button
            className=""
            style={{maxHeight: "20px !important", fontSize:"1.5em", cursor:"pointer"}}
            onClick={closeModal}
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      );
    }
  };

  if (mediaType === "video") {
    return (
      <video 
        controls 
        src={src} 
        className={`${className} hover:opacity-80 transition-opacity`}
        onClick={handleImageClick}
      />
    );
  }

  return (
    <img 
      src={src} 
      alt={alt || ""} 
      className={`${className} hover:opacity-80 transition-opacity`}
      onClick={handleImageClick}
    />
  );
};

// Question type components
const TrueFalseQuestion = ({ question, hasSideMedia }) => {
  const hasOptionMedia = question.options?.choices?.some(choice => choice.media_url);
  
  if (hasOptionMedia) {
    const gridCols = hasSideMedia ? "md:grid-cols-2" : "md:grid-cols-4";
    const maxWidth = hasSideMedia ? "max-w-4xl" : "max-w-6xl";
    
    return (
      <div className={`grid grid-cols-1 ${gridCols} gap-4 ${maxWidth} mx-auto`}>
        {question.options?.choices?.map((choice, index) => {
          const isSelected = !!choice.is_correct;
          return (
            <div
              key={index}
              className={`relative p-4 rounded-xl border-2 transition-all duration-200 hover:shadow-md w-full max-w-48 mx-auto ${
                isSelected 
                  ? "border-[#3884BC] bg-gradient-to-br from-[#EFF7FC] to-[#F0F9FF] shadow-md" 
                  : "border-gray-200 bg-white hover:border-gray-300"
              }`}
            >
              <div className="absolute top-3 right-3">
                <input
                  type="checkbox"
                  className="w-5 h-5 border-2 border-gray-300 text-[#3884BC] focus:ring-[#3884BC] focus:ring-1"
                  readOnly
                />
              </div>
              
              <div className="pr-8">
                <div className="flex flex-col items-center text-center space-y-3">
                  {choice.media_url && (
                    <div className="flex flex-col items-center gap-1">
                      <div className="w-16 h-16 flex items-center justify-center">
                        <ImageWithModal
                          src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                          mediaType={choice.media_type}
                          className="max-w-full max-h-full object-contain rounded-lg"
                        />
                      </div>
                      {choice.media_source && (
                        <div className="text-[10px] text-gray-600 italic text-center max-w-full">
                          {choice.media_source}
                        </div>
                      )}
                    </div>
                  )}
                  
                  <span className="text-gray-800 text-base font-medium leading-relaxed">
                    {choice.label}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  
  return (
    <div className="space-y-3 overflow-hidden">
      {question.options?.choices?.map((choice, index) => {
        const isSelected = !!choice.is_correct;
        return (
          <div
            key={index}
            className={`flex items-center justify-between p-3 rounded-lg border transition-colors ${
              isSelected ? "border-[#3884BC] bg-[#EFF7FC]" : "border-gray-300 bg-white hover:bg-gray-50"
            }`}
          >
            <div className="flex items-center gap-2">
              {choice.media_url && (
                <div className="flex flex-col items-center gap-1">
                  <ImageWithModal
                    src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                    mediaType={choice.media_type}
                    className="max-w-[45px] max-h-[45px]"
                  />
                  {choice.media_source && (
                    <div className="text-[10px] text-gray-600 italic text-center max-w-[45px] line-clamp-1">
                      {choice.media_source}
                    </div>
                  )}
                </div>
              )}
              <span className="text-gray-800 text-base">{choice.label}</span>
            </div>
            {isSelected && (
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[#3884BC] text-white">
                <i className="fas fa-check text-xs leading-none" />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};

const MultipleChoiceQuestion = ({ question, hasSideMedia }) => {
  const hasOptionMedia = question.options?.choices?.some(choice => choice.media_url);
  
  if (hasOptionMedia) {
    const gridCols = hasSideMedia ? "md:grid-cols-2" : "md:grid-cols-4";
    const maxWidth = hasSideMedia ? "max-w-4xl" : "max-w-6xl";
    
    return (
      <div className={`grid grid-cols-1 ${gridCols} gap-4 ${maxWidth} mx-auto`}>
        {question.options?.choices?.map((choice, index) => {
          const isSelected = !!choice.is_correct;
          return (
            <div
              key={index}
              className={`relative p-4 rounded-xl border-2 transition-all duration-200 hover:shadow-md w-full max-w-48 mx-auto ${
                isSelected 
                  ? "border-[#3884BC] bg-gradient-to-br from-[#EFF7FC] to-[#F0F9FF] shadow-md" 
                  : "border-gray-200 bg-white hover:border-gray-300"
              }`}
            >
              <div className="absolute top-3 right-3">
                <input
                  type="checkbox"
                  className="w-5 h-5 border-2 border-gray-300 text-[#3884BC] focus:ring-[#3884BC] focus:ring-1"
                  readOnly
                />
              </div>
              
              <div className="pr-8">
                <div className="flex flex-col items-center text-center space-y-3">
                  {choice.media_url && (
                    <div className="flex flex-col items-center gap-1">
                      <div className="w-16 h-16 flex items-center justify-center">
                        <ImageWithModal
                          src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                          mediaType={choice.media_type}
                          className="max-w-full max-h-full object-contain rounded-lg"
                        />
                      </div>
                      {choice.media_source && (
                        <div className="text-[10px] text-gray-600 italic text-center max-w-full">
                          {choice.media_source}
                        </div>
                      )}
                    </div>
                  )}
                  
                  <span className="text-gray-800 text-base font-medium leading-relaxed">
                    {choice.label}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  
  return (
    <div className="space-y-3">
      {question.options?.choices?.map((choice, index) => {
        const isSelected = !!choice.is_correct;
        return (
          <div
            key={index}
            className="flex items-center space-x-3 p-2 hover:bg-gray-50 rounded-md transition-colors"
          >
            <div className="flex-shrink-0">
              <i className={`fas fa-check text-lg ${
                isSelected ? "text-[#3884BC]" : "text-gray-300"
              }`} />
            </div>
            
            <span className="text-gray-800 text-base leading-relaxed">
              {choice.label}
            </span>
          </div>
        );
      })}
    </div>
  );
};

const RankingQuestion = ({ question }) => {
  // Sort by 'order' field (from API) or fallback to index
  const sortedChoices = [...(question.options?.choices || [])].sort((a, b) => {
    const orderA = a.order ?? a.correctRank ?? 0;
    const orderB = b.order ?? b.correctRank ?? 0;
    return orderA - orderB;
  });
  return (
    <div className="space-y-3">
      {sortedChoices.map((choice, index) => (
        <div
          key={index}
          className="flex items-center py-2 px-4 bg-white rounded border border-gray-200 shadow-sm"
        >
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
          {choice.media_url && (
            <div className="flex flex-col items-center gap-1 mr-2">
              <ImageWithModal
                src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                mediaType={choice.media_type}
                className="max-w-[45px] max-h-[45px]"
              />
              {choice.media_source && (
                <div className="text-[10px] text-gray-600 italic text-center max-w-[45px] line-clamp-1">
                  {choice.media_source}
                </div>
              )}
            </div>
          )}
          <span className="text-gray-800 text-base">{choice.label}</span>
        </div>
      ))}
    </div>
  );
};

const MatchingQuestion = ({ question, hasSideMedia }) => {
  const columnAChoices = question.options?.choices?.filter(choice => choice.column === "A") || [];
  const columnBChoices = question.options?.choices?.filter(choice => choice.column === "B") || [];
  const hasColumnAMedia = columnAChoices.some(choice => choice.media_url);
  
  if (hasColumnAMedia) {
    return (
      <div className={`grid gap-2 ${hasSideMedia ? 'max-w-4xl' : 'max-w-6xl'} mx-auto ${hasColumnAMedia ? (hasSideMedia ? 'md:grid-cols-2' : 'md:grid-cols-4') : 'md:grid-cols-4'}`}>
        {columnAChoices.map((choice, index) => {
          const correspondingColBItem = columnBChoices[index];
          const displayText = correspondingColBItem ? correspondingColBItem.label : "";
          
          return (
            <div
              key={index}
              className="relative p-4 rounded-xl border-2 border-gray-200 bg-white hover:border-gray-300 transition-all duration-200 hover:shadow-md w-full max-w-48 mx-auto"
            >
              <div className="flex flex-col items-center space-y-3">
                {choice.media_url ? (
                  <div className="flex flex-col items-center gap-1">
                    <div className="w-16 h-16 flex items-center justify-center">
                      <ImageWithModal
                        src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                        mediaType={choice.media_type}
                        className="max-w-full max-h-full object-contain rounded-lg"
                      />
                    </div>
                    {choice.media_source && (
                      <div className="text-[10px] text-gray-600 italic text-center max-w-full">
                        {choice.media_source}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="w-16 h-16 flex items-center justify-center bg-gray-100 rounded-lg">
                    <span className="text-gray-500 text-xs text-center">{choice.label}</span>
                  </div>
                )}
                
                <div className="relative w-full">
                  <select 
                    className="w-full p-2 bg-white border border-gray-300 rounded-md text-gray-800 text-sm appearance-none "
                    disabled
                    value={displayText}
                  >
                    <option value="">Select option</option>
                    {columnBChoices.map((option, optIndex) => (
                      <option key={optIndex} value={option.label}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
                    <i className="fas fa-chevron-down text-gray-400 text-xs"></i>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  } else {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-3">
            <h4 className="font-medium text-gray-700 mb-3">Column A</h4>
            {columnAChoices.map((choice, index) => (
              <div 
                key={index} 
                className="p-3 bg-gray-50 rounded-lg border border-gray-200"
              >
                <span className="text-gray-800 text-base">{choice.label}</span>
              </div>
            ))}
          </div>
          
          <div className="space-y-3">
            <h4 className="font-medium text-gray-700 mb-3">Column B</h4>
            {columnAChoices.map((choice, index) => {
              const correspondingColBItem = columnBChoices[index];
              const displayText = correspondingColBItem ? correspondingColBItem.label : "";
              
              return (
                <div key={index} className="relative">
                  <select 
                    className="w-full p-3 bg-white border border-gray-300 rounded-lg text-gray-800 text-base appearance-none hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-[#3884BC] focus:border-transparent"
                    disabled
                    value={displayText}
                  >
                    <option value="">Select option</option>
                    {columnBChoices.map((option, optIndex) => (
                      <option key={optIndex} value={option.label}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                    <i className="fas fa-chevron-down text-gray-400"></i>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }
};

const LikertScaleQuestion = ({ question }) => {
  const max = question.options?.max || 5;
  const leftLabel = question.options?.labelLeft || "Not at all satisfied";
  const rightLabel = question.options?.labelRight || "Extremely Satisfied";
  const colorClasses = [
    "bg-[#F44336]",
    "bg-[#FF7043]",
    "bg-[#FFB300]",
    "bg-[#8BC34A]",
    "bg-[#43A047]",
  ];
  const getColor = (idx) => colorClasses[idx] || colorClasses[colorClasses.length - 1];

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-2 mt-4">
        {Array.from({ length: max }).map((_, idx) => (
          <div
            key={idx}
            className={`flex-1 mx-1 rounded-lg flex flex-col items-center`}
          >
            <button
              type="button"
              disabled
              className={`w-full py-3 text-white font-semibold text-lg rounded-lg focus:outline-none ${getColor(idx)}`}
              style={{ minWidth: 70, cursor: 'default' }}
            >
              {idx + 1}
            </button>
          </div>
        ))}
      </div>
      <div className="flex justify-between text-sm text-gray-700 mt-1">
        <span>{leftLabel}</span>
        <span>{rightLabel}</span>
      </div>
    </div>
  );
};

const DropdownQuestion = ({ question }) => {
  return (
    <div className="w-full max-w-md">
      <select disabled className="w-full bg-gray-100 border border-gray-300 rounded px-3 py-2 text-gray-700">
        <option value="">Select an option</option>
        {question.options?.choices?.map((choice, idx) => (
          <option key={idx} value={choice.value || choice.label}>
            {choice.media_url && (
              choice.media_type === "video" ? "[Video] " : "[Image] "
            )}
            {choice.label}
          </option>
        ))}
      </select>
      <div className="mt-2 flex flex-wrap gap-2">
        {question.options?.choices?.map((choice, idx) =>
          choice.media_url ? (
            <div key={idx} className="flex flex-col items-center gap-1">
              <ImageWithModal
                src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                mediaType={choice.media_type}
                className="max-w-[45px] max-h-[45px]"
              />
              {choice.media_source && (
                <div className="text-[10px] text-gray-600 italic text-center max-w-[45px] line-clamp-1">
                  {choice.media_source}
                </div>
              )}
            </div>
          ) : null
        )}
      </div>
    </div>
  );
};

const FillInTheBlankQuestion = ({ question, hasSideMedia }) => {
  const raw = question?.title || '';
  const BLANK_MARKER = '___BLANK___';
  const textWithMarker = raw.replace(/<[^>]*>?/gm, '').replace(/[-_]{3,}/g, BLANK_MARKER);
  const parts = textWithMarker.split(BLANK_MARKER);
  const choices = question.options?.choices || [];
  const hasOptionMedia = choices.some(choice => choice.media_url);

  return (
    <div>
      <div className="mb-4 text-gray-800 text-base flex flex-wrap items-center">
        {parts.map((part, idx) => (
          <React.Fragment key={idx}>
            <span>{part}</span>
            {idx < parts.length - 1 && (
              <span className="inline-block align-middle rounded-lg border border-gray-300 bg-gray-100 px-4 py-1 mx-2 text-gray-500">
                _____
              </span>
            )}
          </React.Fragment>
        ))}
      </div>

      {hasOptionMedia ? (
        <div className={`grid grid-cols-1 ${hasSideMedia ? 'md:grid-cols-2' : 'md:grid-cols-4'} gap-4 ${hasSideMedia ? 'max-w-4xl' : 'max-w-6xl'} mx-auto`}>
          {choices.map((choice, index) => {
            const isSelected = !!choice.is_correct;
            return (
              <div
                key={index}
                className={`relative p-4 rounded-xl border-2 transition-all duration-200 w-full max-w-48 mx-auto ${
                  isSelected 
                    ? "border-[#3884BC] bg-gradient-to-br from-[#EFF7FC] to-[#F0F9FF] shadow-md" 
                    : "border-gray-200 bg-white hover:border-gray-300"
                }`}
              >
                <div className="absolute top-3 right-3">
                  <input
                    type="checkbox"
                    className="w-5 h-5 border-2 border-gray-300 text-[#3884BC] focus:ring-[#3884BC] focus:ring-1"
                    readOnly
                  />
                </div>
                
                <div className="pr-8">
                  <div className="flex flex-col items-center text-center space-y-3">
                    {choice.media_url && (
                      <div className="flex flex-col items-center gap-1">
                        <div className="w-16 h-16 flex items-center justify-center">
                          <ImageWithModal
                            src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                            mediaType={choice.media_type}
                            className="max-w-full max-h-full object-contain rounded-lg"
                          />
                        </div>
                        {choice.media_source && (
                          <div className="text-[10px] text-gray-600 italic text-center max-w-full">
                            {choice.media_source}
                          </div>
                        )}
                      </div>
                    )}
                    
                    <span className="text-gray-800 text-base font-medium leading-relaxed">
                      {choice.label}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {choices.map((choice, index) => {
            const isSelected = !!choice.is_correct;
            return (
              <div
                key={index}
                className={`flex items-center justify-between p-3 rounded-lg border transition-colors ${
                  isSelected ? "border-[#3884BC] bg-[#EFF7FC]" : "border-gray-300 bg-white hover:bg-gray-50"
                }`}
              >
                <div className="flex items-center gap-2">
                  {choice.media_url && (
                    <div className="flex flex-col items-center gap-1">
                      <ImageWithModal
                        src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                        mediaType={choice.media_type}
                        className="max-w-[45px] max-h-[45px]"
                      />
                      {choice.media_source && (
                        <div className="text-[10px] text-gray-600 italic text-center max-w-[45px] line-clamp-1">
                          {choice.media_source}
                        </div>
                      )}
                    </div>
                  )}
                  <span className="text-gray-800 text-base">{choice.label}</span>
                </div>
                {isSelected && (
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[#3884BC] text-white">
                    <i className="fas fa-check text-xs leading-none" />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// Utility to strip HTML tags and decode HTML entities
function stripTags(html) {
  if (!html) return '';
  let text = html.replace(/<[^>]*>?/gm, '');
  text = text.replace(/&nbsp;/g, ' ')
             .replace(/&amp;/g, '&')
             .replace(/&lt;/g, '<')
             .replace(/&gt;/g, '>')
             .replace(/&quot;/g, '"')
             .replace(/&#39;/g, "'");
  return text;
}

// Utility to safely render HTML content with proper formatting
function renderHtmlContent(html) {
  if (!html) return "";
  
  // Clean up common CKEditor artifacts while preserving formatting including lists
  const cleanedHtml = html
    .replace(/&nbsp;/g, " ") // Replace &nbsp; with space
    .replace(/&amp;/g, "&") // Replace &amp; with &
    .replace(/&lt;/g, "<") // Replace &lt; with <
    .replace(/&gt;/g, ">") // Replace &gt; with >
    .replace(/&quot;/g, '"') // Replace &quot; with "
    .replace(/&#39;/g, "'") // Replace &#39; with '
    .replace(/<p><br><\/p>/g, '<br>') // Clean up empty paragraphs
    .replace(/<p><\/p>/g, '') // Remove completely empty paragraphs
    .trim();
  
  return cleanedHtml;
}

const QuestionRenderer = ({ question, index, session }) => {
  const [mediaUrl, setMediaUrl] = React.useState(null);

  React.useEffect(() => {
    let url = null;
    if (question.media_type && question.media_url && session) {
      setMediaUrl(`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${question.media_url}`)
    }
  }, [question.media_type, question.media_url, session]);

  const renderMedia = () => {
    if (!mediaUrl) return null;
    return (
      <ImageWithModal
        src={mediaUrl}
        mediaType={question.media_type}
        className="max-w-full"
      />
    );
  };

  const renderQuestionType = () => {
    const hasSideMedia = !!mediaUrl;
    
    switch (question.type) {
      case "TrueFalse":
        return <TrueFalseQuestion question={question} hasSideMedia={hasSideMedia} />;
      case "MultipleChoice":
        return <MultipleChoiceQuestion question={question} hasSideMedia={hasSideMedia} />;
      case "Ranking":
        return <RankingQuestion question={question} />;
      case "Matching":
        return <MatchingQuestion question={question} hasSideMedia={hasSideMedia} />;
      case "LikertScale":
        return <LikertScaleQuestion question={question} />;
      case "Dropdown":
        return <DropdownQuestion question={question} />;
      case "FillInTheBlank":
        return <FillInTheBlankQuestion question={question} hasSideMedia={hasSideMedia} />;
      default:
        return <div className="p-3 bg-gray-100 rounded-lg text-gray-500">Unsupported question type: {question.type}</div>;
    }
  };

  return (
    <div className="question-preview bg-gray-100 rounded-xl p-6 mb-8 border border-gray-200">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="mb-4">
            <div 
              className="text-base font-semibold text-gray-900 mb-2"
              dangerouslySetInnerHTML={{ __html: renderHtmlContent(question?.title) }}
            />
          </div>
          <div>{renderQuestionType()}</div>
        </div>
        
        {mediaUrl && (
          <div className="flex justify-center items-start">
            <div className="flex flex-col gap-2">
              <div
                style={{
                  borderRadius: 15,
                  overflow: "hidden",
                  border:"2px solid #63666a",
                }}
              >
                {renderMedia()}
              </div>
              {question.media_source && (
                <div className="text-xs text-gray-600 italic text-center">
                  {question.media_source}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const AssessmentPreviewModal = ({ assessmentSlug, onClose }) => {
  const [assessment, setAssessment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [fallbackQuestions, setFallbackQuestions] = useState([]);
  const [questionLanguages, setQuestionLanguages] = useState({});
  const [questionMetadata, setQuestionMetadata] = useState({
    originalCount: 0,
    limitedCount: 0,
    isInsufficient: false,
    remainingNeeded: 0
  });
  const [duplicateQuestionsInfo, setDuplicateQuestionsInfo] = useState(null);
  
  // Ref to prevent multiple simultaneous fetches
  const isFetchingRef = React.useRef(false);
  
  // Redux store access - values are always current when accessed
  const dispatch = useDispatch();
  const { selectedQuestionBanks, assessmentForm } = useSelector((state) => state?.questionBank);
  
  // Use unified authentication method
  const {
    authMethod,
    isAuthenticated,
    isLoading: authLoading,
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

  // Initialize per-question language map when questions change - English is default for each question
  useEffect(() => {
    const questions = assessment?.questions || [];
    if (questions.length) {
      const defaults = {};
      questions.forEach((q) => {
        if (q.id) {
          defaults[q.id] = "en"; // Default to English for each question
        }
      });
      // Only update if there are new questions or assessment changed
      setQuestionLanguages((prev) => {
        const updated = { ...prev };
        questions.forEach((q) => {
          if (q.id && !(q.id in updated)) {
            updated[q.id] = "en";
          }
        });
        return updated;
      });
    }
  }, [assessment?.questions]);

  // Helper: get available languages for a question
  const getAvailableLanguagesForQuestion = (question) => {
    const languages = ["en"]; // Always include English
    
    // First, check if question has available_languages array (most reliable)
    if (question.available_languages && Array.isArray(question.available_languages)) {
      question.available_languages.forEach((lang) => {
        const langCode = typeof lang === 'string' ? lang : (lang?.code || lang?.language || lang);
        if (langCode && langCode !== "en" && !languages.includes(langCode)) {
          languages.push(langCode);
        }
      });
    }
    
    // Check translations array
    const translations = question.translated || question.translations || [];
    if (translations && translations.length > 0) {
      translations.forEach((t) => {
        // Try multiple possible language field names
        const langCode = t?.language || t?.code || t?.lang || t?.language_code;
        if (langCode && langCode !== "en" && !languages.includes(langCode)) {
          languages.push(langCode);
        }
      });
      
      // If translations exist but no language codes found, check assessment-level languages
      // This handles cases where translations array doesn't have language field
      if (languages.length === 1 && assessment?.languages && Array.isArray(assessment.languages)) {
        assessment.languages.forEach((lang) => {
          const langCode = typeof lang === 'string' ? lang : (lang?.code || lang?.language || lang);
          if (langCode && langCode !== "en" && !languages.includes(langCode)) {
            languages.push(langCode);
          }
        });
      }
    }
    
    return languages;
  };

  // Helper: parse options that may be JSON strings
  const normalizeOptions = (opts) => {
    if (!opts) return opts;
    if (typeof opts === 'string') {
      try { return JSON.parse(opts); } catch { return opts; }
    }
    return opts;
  };

  // Helper: get a language-specific version of a question
  const getQuestionInLanguage = (question, lang) => {
    if (lang === "en") {
      return {
        id: question.id,
        custom_id: question.custom_id,
        type: question.type,
        title: question.title,
        options: normalizeOptions(question.options),
        answer: question.answer,
        language: "en",
        media_url: question.media_url,
        media_type: question.media_type,
        translated: question.translated || question.translations || [],
        tags: question.tags,
      };
    }

    const translations = question.translated || question.translations || [];
    const translated = translations?.find((t) => t.language === lang);
    if (translated) {
      return {
        id: question.id,
        custom_id: question.custom_id,
        type: question.type,
        title: translated.title,
        options: normalizeOptions(translated.options),
        answer: translated.answer,
        language: translated.language,
        media_url: translated.media_url || question.media_url,
        media_type: translated.media_type || question.media_type,
        translated: translations,
        tags: question.tags,
      };
    }

    // Fallback to English if requested translation missing
    return {
      id: question.id,
      custom_id: question.custom_id,
      type: question.type,
      title: question.title,
      options: normalizeOptions(question.options),
      answer: question.answer,
      language: "en",
      media_url: question.media_url,
      media_type: question.media_type,
      translated: question.translated || question.translations || [],
      tags: question.tags,
    };
  };

  // Helper function to detect duplicate questions across banks
  const detectDuplicateQuestions = (questionsWithBankInfo) => {
    // Map to track question IDs and which banks they appear in
    const questionIdMap = new Map(); // questionId -> { banks: Set of bank names/ids, count: number }
    
    questionsWithBankInfo.forEach(({ question, bankId, bankName }) => {
      const qId = question.id || question.question_id;
      if (!qId) return;
      
      if (!questionIdMap.has(qId)) {
        questionIdMap.set(qId, {
          banks: new Set(),
          count: 0,
          question: question
        });
      }
      
      const entry = questionIdMap.get(qId);
      entry.banks.add(bankName || bankId);
      entry.count++;
    });
    
    // Find duplicates (questions appearing in multiple banks)
    const duplicates = [];
    questionIdMap.forEach((entry, questionId) => {
      if (entry.banks.size > 1) {
        duplicates.push({
          questionId: questionId,
          questionTitle: entry.question?.title || 'Unknown Question',
          banks: Array.from(entry.banks),
          count: entry.count
        });
      }
    });
    
    // Calculate unique question count
    const uniqueQuestionCount = questionIdMap.size;
    const totalQuestionCount = questionsWithBankInfo.length;
    const duplicateCount = totalQuestionCount - uniqueQuestionCount;
    
    return {
      hasDuplicates: duplicates.length > 0,
      duplicates: duplicates,
      uniqueCount: uniqueQuestionCount,
      totalCount: totalQuestionCount,
      duplicateCount: duplicateCount
    };
  };

  // Function to fetch questions from selected question banks
  const fetchQuestionsFromBanks = async (banks, totalQuestionsLimit = null, isGraded = true) => {
    if (!apiSession || !banks || banks.length === 0) {
      return [];
    }

    try {
      const allQuestions = [];
      const questionsWithBankInfo = []; // Track which bank each question came from
      
      for (const bank of banks) {
        try {
          // Use question_bank_id or id to fetch questions
          const bankId = bank.question_bank_id || bank.id;
          const bankName = bank.name || bank.question_bank_name || bankId;
          if (!bankId) {
            console.warn(`Bank missing ID:`, bank);
            continue;
          }

          // Fetch questions from each question bank
          const questionsRes = await getAllQuestionsApi(apiSession, {
            question_bank_id: bankId,
            per_page: "300"
          });
          
          if (questionsRes.data && Array.isArray(questionsRes.data)) {
            let questionsToAdd = [];
            
            // Apply random selection if enabled
            if (bank.random_selection === 1 && bank.number_of_questions) {
              const numQuestions = parseInt(bank.number_of_questions);
              
              if (numQuestions > 0 && questionsRes.data.length > 0) {
                if (numQuestions >= questionsRes.data.length) {
                  // If requested number is greater than or equal to available, take all questions
                  questionsToAdd = [...questionsRes.data];
                  console.log(`Random selection: Requested ${numQuestions} questions, but only ${questionsRes.data.length} available. Using all available questions.`);
                } else {
                  // Randomly select the specified number of questions using Fisher-Yates shuffle
                  const shuffled = [...questionsRes.data];
                  
                  // Fisher-Yates shuffle algorithm for true randomization
                  for (let i = shuffled.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
                  }
                  
                  // Take only the requested number
                  questionsToAdd = shuffled.slice(0, numQuestions);
                  console.log(`Random selection: Selected ${numQuestions} questions randomly from ${questionsRes.data.length} available in bank ${bankId}`);
                }
              } else {
                // Invalid number, use all questions
                questionsToAdd = [...questionsRes.data];
              }
            } else {
              // Random selection not enabled or no number specified
              // Always take the full question set so duplicates can be detected accurately
              // Limiting to total_questions happens AFTER deduplication to avoid false insufficiency
              questionsToAdd = [...questionsRes.data];
              if (!isGraded) {
                console.log(`Non-graded: Using all ${questionsRes.data.length} questions from bank ${bankId}`);
              } else if (totalQuestionsLimit && !isNaN(totalQuestionsLimit) && totalQuestionsLimit > 0) {
                console.log(
                  `Random OFF: Collecting all ${questionsRes.data.length} questions from bank ${bankId} before enforcing total limit of ${totalQuestionsLimit} (applied post-deduplication)`
                );
              } else {
                console.log(`Random OFF: Using all ${questionsRes.data.length} questions from bank ${bankId}`);
              }
            }
            
            // Tag each question with bank's shuffle_answer_options setting
            // But only if assessment is graded (no randomization for non-graded assessments)
            // Explicitly check for 1 or true - 0 should mean no shuffle
            // IMPORTANT: Convert to strict boolean to avoid truthiness issues
            const shouldShuffleOptions = isGraded && (bank.shuffle_answer_options === true || bank.shuffle_answer_options === 1);
            console.log(`Bank ${bankId} (${bankName}): shuffle_answer_options = ${bank.shuffle_answer_options}, shouldShuffleOptions = ${shouldShuffleOptions}`);
            questionsToAdd = questionsToAdd.map(question => ({
              ...question,
              _bankShuffleOptions: shouldShuffleOptions === true // Explicitly convert to boolean true/false (not just truthy)
            }));
            
            // Track bank info for duplicate detection
            questionsToAdd.forEach(question => {
              questionsWithBankInfo.push({
                question: question,
                bankId: bankId,
                bankName: bankName
              });
            });
            
            allQuestions.push(...questionsToAdd);
          }
        } catch (bankError) {
          console.warn(`Failed to fetch questions from bank ${bank.question_bank_id || bank.id}:`, bankError);
          // Continue with other banks even if one fails
        }
      }
      
      // Detect duplicates across banks
      const duplicateInfo = detectDuplicateQuestions(questionsWithBankInfo);
      if (duplicateInfo.hasDuplicates) {
        console.warn('Duplicate questions detected across banks:', duplicateInfo);
        setDuplicateQuestionsInfo(duplicateInfo);
      } else {
        setDuplicateQuestionsInfo(null);
      }
      
      return allQuestions;
    } catch (error) {
      console.error('Failed to fetch questions from banks:', error);
      return [];
    }
  };

  // Helper function to shuffle answer options in a question
  const shuffleAnswerOptions = (question) => {
    if (!question || !question.options) {
      return question;
    }

    // Check if this question type has choices that can be shuffled
    const questionTypesWithChoices = ['MultipleChoice', 'TrueFalse', 'Ranking', 'Matching', 'FillInTheBlank', 'Dropdown'];
    if (!questionTypesWithChoices.includes(question.type)) {
      return question;
    }

    // Shuffle choices if they exist
    if (question.options.choices && Array.isArray(question.options.choices)) {
      const shuffledChoices = [...question.options.choices];
      
      // Use Fisher-Yates shuffle algorithm
      for (let i = shuffledChoices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffledChoices[i], shuffledChoices[j]] = [shuffledChoices[j], shuffledChoices[i]];
      }

      return {
        ...question,
        options: {
          ...question.options,
          choices: shuffledChoices
        }
      };
    }

    return question;
  };

  // Helper function to process questions: apply shuffle and limit to total_questions
  // Returns object with processed questions and metadata
  const processQuestionsForPreview = (questions, shouldShuffle, totalQuestions) => {
    if (!questions || questions.length === 0) {
      return {
        questions: [],
        originalCount: 0,
        limitedCount: 0,
        isInsufficient: false,
        remainingNeeded: 0
      };
    }

    // Remove duplicates by question ID before processing
    const uniqueQuestionsMap = new Map();
    questions.forEach(question => {
      const qId = question.id || question.question_id;
      if (qId && !uniqueQuestionsMap.has(qId)) {
        uniqueQuestionsMap.set(qId, question);
      }
    });
    
    let processedQuestions = Array.from(uniqueQuestionsMap.values());
    const originalCount = processedQuestions.length;
    const duplicateCount = questions.length - originalCount;

    // First, shuffle answer options for questions that have the flag set
    // IMPORTANT: Only shuffle if _bankShuffleOptions is explicitly true
    // If _bankShuffleOptions is false or undefined, preserve original order
    let shuffledOptionsCount = 0;
    processedQuestions = processedQuestions.map(question => {
      // Explicitly check if shuffling should happen (must be strictly true)
      if (question._bankShuffleOptions === true) {
        console.log(`Shuffling answer options for question ${question.id || question.question_id}`);
        const shuffledQuestion = shuffleAnswerOptions(question);
        shuffledOptionsCount++;
        // Remove the internal flag after processing
        const { _bankShuffleOptions, ...cleanQuestion } = shuffledQuestion;
        return cleanQuestion;
      }
      // If _bankShuffleOptions is false or undefined, preserve original order
      // Log to verify no shuffling is happening
      if (question._bankShuffleOptions === false) {
        console.log(`NOT shuffling answer options for question ${question.id || question.question_id} (shuffle_answer_options is 0)`);
      }
      // Remove the internal flag even if not shuffled
      const { _bankShuffleOptions, ...cleanQuestion } = question;
      // Ensure we're preserving the original choices array order
      if (cleanQuestion.options && cleanQuestion.options.choices) {
        // Make sure we're not accidentally modifying the array order
        // Just return as-is to preserve API order
      }
      return cleanQuestion;
    });
    
    if (shuffledOptionsCount > 0) {
      console.log(`Answer options shuffled for ${shuffledOptionsCount} question(s) in preview`);
    } else {
      console.log(`No answer options shuffled - all questions have shuffle_answer_options = 0 or false`);
    }

    // Apply question shuffle if enabled (shuffles the order of questions themselves)
    // Explicitly check for 1 or true - 0 should mean no shuffle
    if (shouldShuffle === true || shouldShuffle === 1) {
      // Use Fisher-Yates shuffle algorithm for better randomization
      for (let i = processedQuestions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [processedQuestions[i], processedQuestions[j]] = [processedQuestions[j], processedQuestions[i]];
      }
      console.log('Questions shuffled for preview');
    }

    let limitedCount = originalCount;
    let isInsufficient = false;
    let remainingNeeded = 0;

    // Limit to total_questions if specified
    if (totalQuestions && !isNaN(totalQuestions) && totalQuestions > 0) {
      const limit = parseInt(totalQuestions);
      limitedCount = Math.min(limit, processedQuestions.length);
      
      if (limit > processedQuestions.length) {
        // Not enough questions available
        isInsufficient = true;
        remainingNeeded = limit - processedQuestions.length;
      } else if (limit < processedQuestions.length) {
        // Limit to the specified number
        processedQuestions = processedQuestions.slice(0, limit);
        console.log(`Questions limited to ${limit} for preview`);
      }
    }

    return {
      questions: processedQuestions,
      originalCount: originalCount,
      limitedCount: limitedCount,
      isInsufficient: isInsufficient,
      remainingNeeded: remainingNeeded
    };
  };

  useEffect(() => {
    // Prevent multiple simultaneous fetches
    if (isFetchingRef.current) {
      return;
    }

    const fetchAssessment = async () => {
      if (!apiSession || !assessmentSlug) {
        setLoading(false);
        return;
      }

      // Mark as fetching to prevent duplicate calls
      isFetchingRef.current = true;
      
      try {
        // Set loading at the start - keep it true until everything is done
        setLoading(true);
        setError(null);
        setAssessment(null);
        setFallbackQuestions([]);
        setQuestionMetadata({
          originalCount: 0,
          limitedCount: 0,
          isInsufficient: false,
          remainingNeeded: 0
        });
        
        // PRIORITY 1: Check Redux store first for question banks (this reflects current unsaved changes)
        // Filter out deleted banks if any
        const deletedBankIds = assessmentForm?.deletedBankIds || [];
        const activeBanks = selectedQuestionBanks && Array.isArray(selectedQuestionBanks) 
          ? selectedQuestionBanks.filter(bank => {
              const bankId = bank.question_bank_id || bank.id;
              return bankId && !deletedBankIds.includes(bankId);
            })
          : [];
        
        const hasReduxBanks = activeBanks.length > 0;
        let finalAssessment = null;
        let finalQuestions = [];
        
        if (hasReduxBanks) {
          console.log('Using question banks from Redux store:', activeBanks.length, 'banks');
          
          // Merge assessment metadata from Redux form or API
          let assessmentMetadata = {};
          let shouldShuffle = false;
          let totalQuestions = null;
          let isGraded = true; // Default to graded
          let apiResData = null;
          
          // Try to get assessment metadata from API if we have a slug (for edit mode)
          if (assessmentSlug && assessmentSlug !== "create") {
            try {
              const apiRes = await getAssessmentBySlugDetails(apiSession, assessmentSlug);
              apiResData = apiRes.data;
              assessmentMetadata = {
                id: apiResData?.id,
                title: apiResData?.title || assessmentForm?.title || 'Assessment Preview',
                custom_id: apiResData?.custom_id || assessmentForm?.id || '',
                description: apiResData?.description || assessmentForm?.description,
                intro_screen_text: apiResData?.intro_screen_text || assessmentForm?.intro_screen_text,
                intro_media_url: apiResData?.intro_media_url || assessmentForm?.intro_media_url,
                intro_media_type: apiResData?.intro_media_type || assessmentForm?.intro_media_type,
              };
              // Get is_graded status - prioritize Redux for unsaved changes
              isGraded = (assessmentForm?.is_graded !== undefined && assessmentForm.is_graded !== null) 
                ? assessmentForm.is_graded 
                : (apiResData?.is_graded !== undefined && apiResData.is_graded !== null ? apiResData.is_graded : true);
              // Prioritize Redux form data for shuffle and total_questions (unsaved changes take priority)
              // But disable shuffle if assessment is non-graded
              // Explicitly check for 1 or true - 0 should mean no shuffle
              const shuffleSetting = assessmentForm?.question_bank_shuffle !== undefined && assessmentForm.question_bank_shuffle !== null 
                ? assessmentForm.question_bank_shuffle 
                : (apiResData?.question_bank_shuffle !== undefined && apiResData?.question_bank_shuffle !== null ? apiResData.question_bank_shuffle : false);
              shouldShuffle = isGraded && (shuffleSetting === 1 || shuffleSetting === true); // No shuffle if 0 or false
              if (!isGraded && (shuffleSetting === 1 || shuffleSetting === true)) {
                console.log('Randomization disabled: Assessment is non-graded, skipping question and answer option shuffling');
              }
              totalQuestions = (assessmentForm?.total_questions !== undefined && assessmentForm.total_questions !== null && assessmentForm.total_questions !== '') 
                ? assessmentForm.total_questions 
                : (apiResData?.total_questions || null);
            } catch (apiErr) {
              console.warn('Could not fetch assessment metadata from API, using Redux form data:', apiErr);
              // Fallback to Redux form data
              assessmentMetadata = {
                id: assessmentForm?.id || '',
                title: assessmentForm?.title || 'Assessment Preview',
                custom_id: assessmentForm?.id || 'BANK-PREVIEW',
                description: assessmentForm?.description,
                intro_screen_text: assessmentForm?.intro_screen_text,
                intro_media_url: assessmentForm?.intro_media_url,
                intro_media_type: assessmentForm?.intro_media_type,
              };
              isGraded = assessmentForm?.is_graded !== undefined && assessmentForm.is_graded !== null ? assessmentForm.is_graded : true;
              // Explicitly check for 1 or true - 0 should mean no shuffle
              shouldShuffle = isGraded && (assessmentForm?.question_bank_shuffle === 1 || assessmentForm?.question_bank_shuffle === true); // No shuffle if 0 or false
              if (!isGraded && (assessmentForm?.question_bank_shuffle === 1 || assessmentForm?.question_bank_shuffle === true)) {
                console.log('Randomization disabled: Assessment is non-graded, skipping question and answer option shuffling');
              }
              totalQuestions = assessmentForm?.total_questions || null;
            }
          } else {
            // Create mode - use only Redux form data
            assessmentMetadata = {
              id: assessmentForm?.id || '',
              title: assessmentForm?.title || 'Assessment Preview',
              custom_id: assessmentForm?.id || 'BANK-PREVIEW',
              description: assessmentForm?.description,
              intro_screen_text: assessmentForm?.intro_screen_text,
              intro_media_url: assessmentForm?.intro_media_url,
              intro_media_type: assessmentForm?.intro_media_type,
            };
            isGraded = assessmentForm?.is_graded !== undefined && assessmentForm.is_graded !== null ? assessmentForm.is_graded : true;
            // Explicitly check for 1 or true - 0 should mean no shuffle
            shouldShuffle = isGraded && (assessmentForm?.question_bank_shuffle === 1 || assessmentForm?.question_bank_shuffle === true); // No shuffle if 0 or false
            if (!isGraded && (assessmentForm?.question_bank_shuffle === 1 || assessmentForm?.question_bank_shuffle === true)) {
              console.log('Randomization disabled: Assessment is non-graded, skipping question and answer option shuffling');
            }
            totalQuestions = assessmentForm?.total_questions || null;
          }
          
          // Fetch questions from Redux banks (pass total_questions to limit when Random is OFF, and isGraded to disable shuffling for non-graded)
          const bankQuestions = await fetchQuestionsFromBanks(activeBanks, totalQuestions, isGraded);
          
          if (bankQuestions.length > 0) {
            
            // Process questions: apply shuffle and limit to total_questions
            // Note: Questions may already be limited from fetchQuestionsFromBanks, but we apply shuffle here
            const processResult = processQuestionsForPreview(bankQuestions, shouldShuffle, totalQuestions);
            
            // Create assessment object with processed questions
            finalAssessment = {
              ...assessmentMetadata,
              questions: processResult.questions,
              total_questions: totalQuestions, // Store for display purposes
            };
            finalQuestions = processResult.questions;
            // Store metadata for displaying insufficient questions message
            setQuestionMetadata({
              originalCount: processResult.originalCount,
              limitedCount: processResult.limitedCount,
              isInsufficient: processResult.isInsufficient,
              remainingNeeded: processResult.remainingNeeded
            });
            console.log(`Preview loaded ${processResult.questions.length} questions (from ${bankQuestions.length} total) from ${activeBanks.length} Redux banks`);
          }
        }
        
        // PRIORITY 2: Fallback to API fetch (for when Redux doesn't have banks yet)
        if (!finalAssessment) {
          console.log('No Redux banks found, falling back to API fetch');
          try {
            const res = await getAssessmentBySlugDetails(apiSession, assessmentSlug);
            // Get is_graded status - prioritize Redux for unsaved changes
            const isGradedApi = (assessmentForm?.is_graded !== undefined && assessmentForm.is_graded !== null) 
              ? assessmentForm.is_graded 
              : (res.data?.is_graded !== undefined && res.data.is_graded !== null ? res.data.is_graded : true);
            // Prioritize Redux form data for shuffle and total_questions (unsaved changes take priority)
            // But disable shuffle if assessment is non-graded
            // Explicitly check for 1 or true - 0 should mean no shuffle
            const shuffleSetting = assessmentForm?.question_bank_shuffle !== undefined && assessmentForm.question_bank_shuffle !== null 
              ? assessmentForm.question_bank_shuffle 
              : (res.data?.question_bank_shuffle !== undefined && res.data?.question_bank_shuffle !== null ? res.data.question_bank_shuffle : false);
            const shouldShuffle = isGradedApi && (shuffleSetting === 1 || shuffleSetting === true); // No shuffle if 0 or false
            // Check if Redux has total_questions (including 0, but not empty string or null/undefined)
            const totalQuestions = (assessmentForm?.total_questions !== undefined && assessmentForm.total_questions !== null && assessmentForm.total_questions !== '') 
              ? assessmentForm.total_questions 
              : (res.data?.total_questions || null);
            let apiQuestions = res.data?.questions || [];
            
            // If we have assessment_banks in API response, map shuffle_answer_options to questions
            // But only if assessment is graded (no randomization for non-graded assessments)
            if (res.data?.assessment_banks && Array.isArray(res.data.assessment_banks) && apiQuestions.length > 0 && isGradedApi) {
              // Create a map of question bank IDs to shuffle settings
              // Explicitly check for 1 or true - 0 should mean no shuffle
              const bankShuffleMap = {};
              res.data.assessment_banks.forEach(bank => {
                const bankId = bank.question_bank_id || bank.id;
                if (bankId) {
                  bankShuffleMap[bankId] = (bank.shuffle_answer_options === true || bank.shuffle_answer_options === 1);
                }
              });
              
              // Tag questions with shuffle settings based on their question_bank_id
              // Note: This assumes questions have a question_bank_id field
              // Explicitly check for 1 or true - 0 should mean no shuffle
              // IMPORTANT: Convert to strict boolean to avoid truthiness issues
              apiQuestions = apiQuestions.map(question => {
                const bankId = question.question_bank_id;
                if (bankId && bankShuffleMap.hasOwnProperty(bankId)) {
                  const bankShuffleValue = bankShuffleMap[bankId];
                  const shouldShuffle = (bankShuffleValue === true || bankShuffleValue === 1);
                  console.log(`Question ${question.id}: bank ${bankId} has shuffle_answer_options = ${bankShuffleValue}, shouldShuffle = ${shouldShuffle}`);
                  return {
                    ...question,
                    _bankShuffleOptions: shouldShuffle === true // Explicitly convert to boolean true/false
                  };
                }
                // If no bank mapping found, default to false (no shuffle)
                return {
                  ...question,
                  _bankShuffleOptions: false // Explicitly set to false if no bank mapping
                };
              });
            }
            
            const processResult = processQuestionsForPreview(apiQuestions, shouldShuffle, totalQuestions);
            
            finalAssessment = {
              ...res.data,
              questions: processResult.questions,
            };
            finalQuestions = processResult.questions;
            // Store metadata for displaying insufficient questions message
            setQuestionMetadata({
              originalCount: processResult.originalCount,
              limitedCount: processResult.limitedCount,
              isInsufficient: processResult.isInsufficient,
              remainingNeeded: processResult.remainingNeeded
            });
            console.log(`Preview loaded ${processResult.questions.length} questions (from ${apiQuestions.length} total) from API`);
          } catch (apiErr) {
            console.error('Failed to fetch assessment from API:', apiErr);
            
            // Final fallback: try to fetch from any available banks in Redux (even if empty check above failed)
            // Use the same filtering logic
            const deletedBankIdsFinal = assessmentForm?.deletedBankIds || [];
            const activeBanksFinal = selectedQuestionBanks && Array.isArray(selectedQuestionBanks)
              ? selectedQuestionBanks.filter(bank => {
                  const bankId = bank.question_bank_id || bank.id;
                  return bankId && !deletedBankIdsFinal.includes(bankId);
                })
              : [];
            
            if (activeBanksFinal.length > 0) {
              console.log('Attempting final fallback: fetching questions from Redux banks...');
              // Get total_questions and is_graded from Redux form for final fallback
              const totalQuestionsFinal = assessmentForm?.total_questions || null;
              const isGradedFinal = assessmentForm?.is_graded !== undefined && assessmentForm.is_graded !== null ? assessmentForm.is_graded : true;
              const bankQuestions = await fetchQuestionsFromBanks(activeBanksFinal, totalQuestionsFinal, isGradedFinal);
              
              if (bankQuestions.length > 0) {
                // Apply shuffle and limit to final fallback questions too
                // But disable shuffle if assessment is non-graded
                // Explicitly check for 1 or true - 0 should mean no shuffle
                const shuffleSetting = assessmentForm?.question_bank_shuffle !== undefined && assessmentForm?.question_bank_shuffle !== null 
                  ? assessmentForm.question_bank_shuffle 
                  : false;
                const shouldShuffle = isGradedFinal && (shuffleSetting === 1 || shuffleSetting === true); // No shuffle if 0 or false
                const totalQuestions = assessmentForm?.total_questions || null;
                const processResult = processQuestionsForPreview(bankQuestions, shouldShuffle, totalQuestions);
                
                finalAssessment = {
                  id: assessmentForm?.id || '',
                  title: assessmentForm?.title || 'Assessment Preview',
                  custom_id: assessmentForm?.id || 'BANK-PREVIEW',
                  questions: processResult.questions,
                };
                finalQuestions = processResult.questions;
                // Store metadata for displaying insufficient questions message
                setQuestionMetadata({
                  originalCount: processResult.originalCount,
                  limitedCount: processResult.limitedCount,
                  isInsufficient: processResult.isInsufficient,
                  remainingNeeded: processResult.remainingNeeded
                });
                console.log(`Final fallback successful: loaded ${processResult.questions.length} questions (from ${bankQuestions.length} total) from banks`);
              } else {
                setError('No data added yet to preview');
              }
            } else {
              setError('No data added yet to preview');
            }
          }
        }

        // Set all state at once to prevent flickering
        if (finalAssessment) {
          setAssessment(finalAssessment);
          setFallbackQuestions(finalQuestions);
        } else if (!error) {
          setError('No data added yet to preview');
          // Reset metadata when no assessment
          setQuestionMetadata({
            originalCount: 0,
            limitedCount: 0,
            isInsufficient: false,
            remainingNeeded: 0
          });
        }
        
      } catch (err) {
        console.error('Unexpected error in fetchAssessment:', err);
        setError('Failed to load assessment preview');
        // Reset metadata on error
        setQuestionMetadata({
          originalCount: 0,
          limitedCount: 0,
          isInsufficient: false,
          remainingNeeded: 0
        });
      } finally {
        // Always set loading to false at the end
        setLoading(false);
        isFetchingRef.current = false;
      }
    };

    fetchAssessment();

    // Cleanup function to reset fetch flag if component unmounts
    return () => {
      isFetchingRef.current = false;
    };
  }, [apiSession, assessmentSlug]);

  if (loading || authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading assessment preview...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          {/* <h3 className="text-lg font-semibold text-red-600 mb-2">Error</h3> */}
          <p className="text-gray-600">{error}</p>
          <button
            onClick={onClose}
            className="mt-4 px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  if (!assessment) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <h3 className="text-lg font-semibold text-gray-600 mb-2">No Assessment Found</h3>
          <p className="text-gray-500">Unable to load assessment preview.</p>
          <button
            onClick={onClose}
            className="mt-4 px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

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
          backgroundColor: "white",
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
              top: "1rem",
            }}
            onClick={onClose}
          >
            <i className="fas fa-times"></i>
          </button>

          {/* Assessment Header */}
          <div className="pr-12">
            <div className="flex items-start mb-4">
              {assessment?.id && <span
                style={{
                  background: fallbackQuestions.length > 0 ? "#FFF3CD" : "#C0E0F6",
                  color: fallbackQuestions.length > 0 ? "#856404" : "#3884BC",
                  height: "24px",
                  padding: "2px 12px",
                  borderRadius: "12px",
                  display: "inline-flex",
                  alignItems: "center",
                  fontWeight: 500,
                  fontSize: "0.875rem",
                  marginRight: "12px",
                  lineHeight: "1.25rem",
                  letterSpacing: "0.02em",
                  flexShrink: 0
                }}
              >
                { assessment?.id?assessment?.id:""}
              </span>}
              <span className="text-gray-800 font-semibold text-[1.125rem] leading-tight">
                {assessment?.title}
              </span>
            </div>
            
            <h1 className="text-2xl font-bold text-gray-900">
              { "Assessment Questions"}
            </h1>
            {/* Show duplicate questions warning */}
            {duplicateQuestionsInfo && duplicateQuestionsInfo.hasDuplicates && (
              <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <p className="text-yellow-800 text-sm mb-2">
                  <i className="fas fa-exclamation-triangle mr-2"></i>
                  <strong>Duplicate Questions Detected:</strong> Some questions appear in multiple question banks. 
                  The assessment will use <strong>{duplicateQuestionsInfo.uniqueCount}</strong> unique question{duplicateQuestionsInfo.uniqueCount === 1 ? '' : 's'} 
                  (removed {duplicateQuestionsInfo.duplicateCount} duplicate{duplicateQuestionsInfo.duplicateCount === 1 ? '' : 's'}).
                </p>
                {duplicateQuestionsInfo.duplicates.length > 0 && (
                  <details className="mt-2">
                    <summary className="text-yellow-700 text-xs cursor-pointer hover:text-yellow-900">
                      View duplicate questions ({duplicateQuestionsInfo.duplicates.length})
                    </summary>
                    <ul className="mt-2 ml-4 text-xs text-yellow-700 space-y-1">
                      {duplicateQuestionsInfo.duplicates.slice(0, 5).map((dup, idx) => (
                        <li key={idx}>
                          Question ID {dup.questionId}: appears in {dup.banks.length} bank{dup.banks.length === 1 ? '' : 's'} ({dup.banks.join(', ')})
                        </li>
                      ))}
                      {duplicateQuestionsInfo.duplicates.length > 5 && (
                        <li className="text-yellow-600 italic">... and {duplicateQuestionsInfo.duplicates.length - 5} more</li>
                      )}
                    </ul>
                  </details>
                )}
              </div>
            )}
            {/* Show insufficient questions warning */}
            {questionMetadata.isInsufficient && (
              <div className="mt-3 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                <p className="text-orange-800 text-sm">
                  <i className="fas fa-exclamation-triangle mr-2"></i>
                  <strong>Insufficient Questions:</strong> This assessment requires <strong>{questionMetadata.originalCount + questionMetadata.remainingNeeded}</strong> questions, 
                  but only <strong>{questionMetadata.originalCount}</strong> {questionMetadata.originalCount === 1 ? 'question is' : 'questions are'} currently available. 
                  Please add <strong>{questionMetadata.remainingNeeded}</strong> more {questionMetadata.remainingNeeded === 1 ? 'question' : 'questions'} to meet the requirement.
                </p>
              </div>
            )}
            {/* Show question count info */}
            {assessment?.questions && assessment.questions.length > 0 && (
              <p className="text-gray-600 mt-1">
                Showing {assessment.questions.length} {assessment.questions.length === 1 ? 'question' : 'questions'}
                {questionMetadata.originalCount > assessment.questions.length && (
                  <span className="text-gray-500">
                    {' '}(limited from {questionMetadata.originalCount} available to meet assessment total of {assessment.total_questions || questionMetadata.originalCount})
                  </span>
                )}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Content - starts below header */}
      <div style={{ paddingTop: "1rem", paddingBottom: "1rem" }}>
        {/* Questions Preview */}
        <div style={{ paddingRight: "0.5rem" }}>
          {assessment?.questions && assessment.questions.length > 0 ? (
            assessment.questions.map((question, index) => {
              // Each question has its own language selection, defaulting to English
              const selectedLanguage = questionLanguages[question.id] ?? "en";
              const availableLanguages = getAvailableLanguagesForQuestion(question);
              
              // Debug logging to help diagnose language detection issues
              if (process.env.NODE_ENV === 'development') {
                const translationsArray = question.translated || question.translations || [];
                if (translationsArray.length > 0 && availableLanguages.length === 1) {
                  console.log('⚠️ Question has translations but only 1 language detected:', {
                    questionId: question.id,
                    translations: translationsArray,
                    availableLanguages: availableLanguages,
                    questionKeys: Object.keys(question)
                  });
                }
              }
              
              const translationsArray = question.translated || question.translations || [];
              const hasTranslations = Array.isArray(translationsArray) && translationsArray.length > 0;
              
              // Get the question in the selected language for this specific question
              const currentQuestion = getQuestionInLanguage(question, selectedLanguage);
              
              const hasTranslation =
                selectedLanguage !== "en" && translationsArray?.find((t) => t.language === selectedLanguage);
              const isFallback = selectedLanguage !== "en" && !hasTranslation;

              return (
                <div
                  key={`${question.id || index}-${selectedLanguage}`}
                  className="border border-gray-200 rounded-lg p-4 mb-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-500">Question {index + 1}</span>
                      {(currentQuestion?.custom_id || currentQuestion?.id) && (
                        <span
                          style={{
                            background: "#C0E0F6",
                            color: "#3884BC",
                            height: "20px",
                            padding: "2px 8px",
                            borderRadius: "10px",
                            display: "inline-flex",
                            alignItems: "center",
                            fontWeight: 500,
                            fontSize: "0.75rem",
                            lineHeight: "1rem",
                            letterSpacing: "0.02em",
                          }}
                        >
                          {currentQuestion?.custom_id || currentQuestion?.id}
                        </span>
                      )}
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

                    {availableLanguages.length > 1 && (
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-medium text-gray-600">Language ({availableLanguages.length}):</label>
                        <div className="min-w-[120px]">
                          <CustomSelectDropdown
                            options={availableLanguages.map((lang) => ({
                              value: lang,
                              label: lang === "en" ? "English" : lang.toUpperCase(),
                              code: lang
                            }))}
                            value={selectedLanguage}
                            onChange={(e) => {
                              // Update only this specific question's language selection
                              setQuestionLanguages((prev) => ({
                                ...prev,
                                [question.id]: e.target.value || "en", // Ensure default to English if empty
                              }));
                            }}
                            placeholder="Select language"
                            className="text-xs"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <QuestionPreviewRenderer
                    question={{ ...currentQuestion, translated: [] }}
                    questionType={currentQuestion.type}
                    isInteractive={false}
                  />
                </div>
              );
            })
          ) : (
            <div className="bg-gray-100 rounded-xl p-8 border border-gray-200 text-center">
              <div className="flex flex-col items-center space-y-4">
                <div className="w-16 h-16 bg-gray-300 rounded-full flex items-center justify-center">
                  <i className="fas fa-eye-slash text-2xl text-gray-500"></i>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-700 mb-2">Question Preview Not Available</h3>
                  <p className="text-gray-500 text-sm">
                    This assessment preview shows basic information only. 
                    <br />
                    Questions are not included in this view.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AssessmentPreviewModal;

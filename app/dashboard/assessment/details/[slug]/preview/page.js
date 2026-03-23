"use client";
import React, { use, useEffect, useState } from "react";
import { getAssessmentBySlugDetails } from "@/modules/assessment/api";
import { useUnifiedSession } from "../../../../../hooks/useUnifiedSession";

import { useDispatch } from "react-redux";
import { setBackNavigation } from "@/store/slices/global";
import { useRouter } from "next/navigation";
import { getMediaFileSteem } from "@/modules/global/api";
import { useModal } from "@/lib/ModalProvider";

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
  
  // If options have media, use card layout; otherwise use simple list
  if (hasOptionMedia) {
    // Use 2x2 grid when side media is present, single row when no side media
    const gridCols = hasSideMedia ? "md:grid-cols-2" : "md:grid-cols-4";
    const maxWidth = hasSideMedia ? "max-w-4xl" : "max-w-6xl";
    
    
  // Show loading while checking authentication
  if (isLoading) {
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
  if (!isAuthenticated) {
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
              {/* Checkbox in top-right corner */}
              <div className="absolute top-3 right-3">
                <input
                  type="checkbox"
                  className="w-5 h-5 border-2 border-gray-300 text-[#3884BC] focus:ring-[#3884BC] focus:ring-1"
                  readOnly
                />
              </div>
              
              {/* Option content */}
              <div className="pr-8">
                <div className="flex flex-col items-center text-center space-y-3">
                  {/* Option image/icon */}
                  {choice.media_url && (
                    <div className="w-16 h-16 flex items-center justify-center">
                      <ImageWithModal
                        src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                        mediaType={choice.media_type}
                        className="max-w-full max-h-full object-contain rounded-lg"
                      />
                    </div>
                  )}
                  
                  {/* Option text */}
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
  
  // Simple list layout for text-only options
  return (
    <div className="space-y-3">
      {question.options?.choices?.map((choice, index) => {
        const isSelected = !!choice.is_correct;
        return (
          <div
            key={index}
            className={`flex items-center justify-between p-3 rounded-lg border transition-colors ${
              isSelected ? "border-[#3884BC] bg-[#EFF7FC]" : "border-gray-300 bg-white hover:bg-gray-50"
            }`}
          >
            <div className="flex items-center">
              {choice.media_url && (
                <ImageWithModal
                  src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                  mediaType={choice.media_type}
                  className="max-w-[45px] max-h-[45px] mr-2"
                />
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
  const isMultiple = question.options?.multiple;
  const hasOptionMedia = question.options?.choices?.some(choice => choice.media_url);
  
  // If options have media, use card layout; otherwise use simple list
  if (hasOptionMedia) {
    // Use 2x2 grid when side media is present, single row when no side media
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
              {/* Checkbox in top-right corner */}
              <div className="absolute top-3 right-3">
                <input
                  type="checkbox"
                  className="w-5 h-5 border-2 border-gray-300 text-[#3884BC] focus:ring-[#3884BC] focus:ring-1"
                  readOnly
                />
              </div>
              
              {/* Option content */}
              <div className="pr-8">
                <div className="flex flex-col items-center text-center space-y-3">
                  {/* Option image/icon */}
                  {choice.media_url && (
                    <div className="w-16 h-16 flex items-center justify-center">
                      <ImageWithModal
                        src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                        mediaType={choice.media_type}
                        className="max-w-full max-h-full object-contain rounded-lg"
                      />
                    </div>
                  )}
                  
                  {/* Option text */}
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
  
  // Simple list layout for text-only options
  return (
    <div className="space-y-3">
      {question.options?.choices?.map((choice, index) => {
        const isSelected = !!choice.is_correct;
        return (
          <div
            key={index}
            className="flex items-center space-x-3 p-2 hover:bg-gray-50 rounded-md transition-colors"
          >
            {/* Tick mark on the left */}
            <div className="flex-shrink-0">
              <i className={`fas fa-check text-lg ${
                isSelected ? "text-[#3884BC]" : "text-gray-300"
              }`} />
            </div>
            
            {/* Option text */}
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
  const sortedChoices = [...(question.options?.choices || [])].sort((a, b) => a.correctRank - b.correctRank);
  return (
    <div className="space-y-3">
      {sortedChoices.map((choice, index) => (
        <div
          key={index}
          className="flex items-center py-2 px-4 bg-white rounded border border-gray-200 shadow-sm"
        >
          <span className="mr-4 flex-shrink-0">
            {/* 3x2 grid icon (6 dots) */}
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
            <ImageWithModal
              src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
              mediaType={choice.media_type}
              className="max-w-[45px] max-h-[45px] mr-2"
            />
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
  const hasMainMedia = question?.media_url;
  const hasColumnAMedia = columnAChoices.some(choice => choice.media_url);
  
  // For matching questions, just return the matching layout without media handling
  // Media is handled by the main QuestionRenderer layout
  
  // Return the matching layout (media is handled by main QuestionRenderer)
  return (
    <div className="space-y-4">
      {hasColumnAMedia ? (
        /* Card-based grid layout for Column A with images */
        <div className={`grid gap-2 ${hasSideMedia ? 'max-w-4xl' : 'max-w-6xl'} mx-auto ${hasColumnAMedia ? (hasSideMedia ? 'md:grid-cols-2' : 'md:grid-cols-4') : 'md:grid-cols-4'}`}>
          {columnAChoices.map((choice, index) => {
            // Get the corresponding Column B item by index
            const correspondingColBItem = columnBChoices[index];
            const displayText = correspondingColBItem ? correspondingColBItem.label : "";
            
            return (
              <div
                key={index}
                className="relative p-4 rounded-xl border-2 border-gray-200 bg-white hover:border-gray-300 transition-all duration-200 hover:shadow-md w-full max-w-48 mx-auto"
              >
                {/* Image at the top */}
                <div className="flex flex-col items-center space-y-3">
                  {choice.media_url ? (
                    <div className="w-16 h-16 flex items-center justify-center">
                      <ImageWithModal
                        src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                        mediaType={choice.media_type}
                        className="max-w-full max-h-full object-contain rounded-lg"
                      />
                    </div>
                  ) : (
                    <div className="w-16 h-16 flex items-center justify-center bg-gray-100 rounded-lg">
                      <span className="text-gray-500 text-xs text-center">{choice.label}</span>
                    </div>
                  )}
                  
                  {/* Dropdown below image */}
                  <div className="relative w-full">
                        <select 
                          className="w-full p-2 bg-white border border-gray-300 rounded-md text-gray-800 text-sm appearance-none hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-[#3884BC] focus:border-transparent"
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
                    {/* Dropdown arrow */}
                    <div className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
                      <i className="fas fa-chevron-down text-gray-400 text-xs"></i>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Two-column layout for text-only columns */
        <div className="max-w-4xl mx-auto">
          <div className="grid grid-cols-2 gap-6">
            {/* Column A - Text items */}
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
            
            {/* Column B - Dropdowns */}
            <div className="space-y-3">
              <h4 className="font-medium text-gray-700 mb-3">Column B</h4>
              {columnAChoices.map((choice, index) => {
                // Get the corresponding Column B item by index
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
                    {/* Dropdown arrow */}
                    <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                      <i className="fas fa-chevron-down text-gray-400"></i>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
const LikertScaleQuestion = ({ question }) => {
  // Default to 5 if not specified
  const max = question.options?.max || 5;
  // Optionally, allow custom labels/colors
  const leftLabel = question.options?.labelLeft || "Not at all satisfied";
  const rightLabel = question.options?.labelRight || "Extremely Satisfied";
  // Colors as per the design (red, orange, yellow, green, green)
  const colorClasses = [
    "bg-[#F44336]", // red
    "bg-[#FF7043]", // orange
    "bg-[#FFB300]", // yellow
    "bg-[#8BC34A]", // light green
    "bg-[#43A047]", // green
  ];
  // If max > 5, interpolate colors (for now, repeat last color)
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

// const LikertScaleQuestion = ({ question }) => {
//   return (
//     <div className="space-y-4">
//       <div className="flex justify-between text-sm text-gray-600 mb-3">
//         <span>{question.options?.labelLeft}</span>
//         <span>{question.options?.labelRight}</span>
//       </div>
//       <div className="flex justify-between items-center">
//         {question.options?.choices?.map((choice, index) => (
//           <div key={index} className="flex flex-col items-center space-y-2">
//             <input
//               type="radio"
//               disabled
//               checked={false}
//               className="form-radio h-5 w-5 text-blue-600 border-gray-400 bg-white"
//             />
//             <span className="text-xs text-gray-700">{choice.label}</span>
//           </div>
//         ))}
//       </div>
//     </div>
//   );
// };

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
      {/* Show media preview below dropdown for each option if needed */}
      <div className="mt-2 flex flex-wrap gap-2">
        {question.options?.choices?.map((choice, idx) =>
          choice.media_url ? (
            <span key={idx} className="inline-block">
              <ImageWithModal
                src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                mediaType={choice.media_type}
                className="max-w-[45px] max-h-[45px] mr-2"
              />
            </span>
          ) : null
        )}
      </div>
    </div>
  );
};

// Redesign FillInTheBlankQuestion choices list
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

      {/* If options have media, use card layout; otherwise use simple list */}
      {hasOptionMedia ? (
        <div className={`grid grid-cols-1 ${hasSideMedia ? 'md:grid-cols-2' : 'md:grid-cols-4'} gap-4 ${hasSideMedia ? 'max-w-4xl' : 'max-w-6xl'} mx-auto`}>
          {choices.map((choice, index) => {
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
                {/* Checkbox in top-right corner */}
                <div className="absolute top-3 right-3">
                  <input
                    type="checkbox"
                    className="w-5 h-5 border-2 border-gray-300 text-[#3884BC] focus:ring-[#3884BC] focus:ring-1"
                    readOnly
                  />
                </div>
                
                {/* Option content */}
                <div className="pr-8">
                  <div className="flex flex-col items-center text-center space-y-3">
                    {/* Option image/icon */}
                    {choice.media_url && (
                      <div className="w-16 h-16 flex items-center justify-center">
                        <ImageWithModal
                          src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                          mediaType={choice.media_type}
                          className="max-w-full max-h-full object-contain rounded-lg"
                        />
                      </div>
                    )}
                    
                    {/* Option text */}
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
                <div className="flex items-center">
                  {choice.media_url && (
                    <ImageWithModal
                      src={`${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${choice.media_url}`}
                      mediaType={choice.media_type}
                      className="max-w-[45px] max-h-[45px] mr-2"
                    />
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
  // Remove tags
  let text = html.replace(/<[^>]*>?/gm, '');
  // Decode common HTML entities
  text = text.replace(/&nbsp;/g, ' ')
             .replace(/&amp;/g, '&')
             .replace(/&lt;/g, '<')
             .replace(/&gt;/g, '>')
             .replace(/&quot;/g, '"')
             .replace(/&#39;/g, "'");
  return text;
}

const QuestionRenderer = ({ question, index, session }) => {
  const [mediaUrl, setMediaUrl] = React.useState(null);

  React.useEffect(() => {
    let url = null;
    if (question.media_type && question.media_url && session) {
      setMediaUrl("https://assessmentenginedev.mediantlabs.com/api/media/stream/"+ question.media_url)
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

  // Always strip tags from question title
  return (
      <div className="bg-gray-100 rounded-xl p-6 mb-8 border border-gray-200">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left side: Question content (takes 2/3 of space) */}
          <div className="lg:col-span-2">
            <div className="mb-4">
              <div className="text-base font-semibold text-gray-900 mb-2">
                {stripTags(question?.title)}
              </div>
            </div>
            <div>{renderQuestionType()}</div>
          </div>
          
          {/* Right side: Media (takes 1/3 of space) */}
          {mediaUrl && (
            <div className="flex justify-center items-start">
              <div
                style={{
                  borderRadius: 15,
                  overflow: "hidden",
                  border:"2px solid #63666a",
                }}
              >
                {renderMedia()}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

export default function page({ params }) {
  const { slug } = use(params);
  const [assessment, setAssessment] = useState(null);
  const { session, isAuthenticated, isLoading, error, authMethod } = useUnifiedSession();
  
  
  const router = useRouter();
  const dispatch = useDispatch();
  
  useEffect(() => {
    dispatch(setBackNavigation({ label: "Assessment", isBackEnable: true }));

    const session = session;
    if (session)
      getAssessmentBySlugDetails(session, slug).then((res) => {
        setAssessment(res.data);
      });
  }, [slug, session]);

  return (
    <div>
      <div className="conty_header_ar">
        <div className="conty_header_left">
          <span
            style={{
              background: "#C0E0F6",
              color: "var(--qb-blue)",
            }}
            className=" px-4 py-1 rounded-full text-center  mr-2"
          >
            {assessment?.custom_id}
          </span>
          <span style={{ fontFamily: "ROBOTO_M" }}>{assessment?.title}</span>
        </div>
        <div className="conty_header_right conty_header_right2sec">
          <div className="conty_header_button_ar">
            <div className="flex space-x-2"></div>
          </div>
        </div>
      </div>
      <div className="bg-white rounded-xl p-5 mt-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Assessment Questions</h1>
          <p className="text-gray-600 mt-1">Preview of all question types</p>
        </div>
        <div>
          {assessment?.questions?.map((question, index) => (
            <QuestionRenderer key={question.id || index} question={question} index={index} session={session} />
          ))}
        </div>
      </div>
    </div>
  );
}

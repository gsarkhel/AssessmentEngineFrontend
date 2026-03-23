"use client";
import React, { useMemo } from "react";
import { useModal } from "@/lib/ModalProvider";

// Helper function to construct media URLs properly
const getMediaStreamUrl = (mediaUrl) => {
  if (!mediaUrl) return '';
  
  // If mediaUrl is already a full URL, return it as is
  if (mediaUrl.startsWith('http://') || mediaUrl.startsWith('https://')) {
    return mediaUrl;
  }
  
  // Get API base URL from environment variable
  // In Next.js, NEXT_PUBLIC_* variables are available on client side
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com';
  
  // Remove leading slash from mediaUrl if present to avoid double slashes
  const cleanMediaUrl = mediaUrl.startsWith('/') ? mediaUrl.slice(1) : mediaUrl;
  
  // Construct the full URL
  const fullUrl = `${apiBaseUrl}/api/media/stream/${cleanMediaUrl}`;
  
  // Debug logging (can be removed in production)
  if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
    console.log('Media URL construction:', {
      original: mediaUrl,
      apiBaseUrl,
      cleanMediaUrl,
      fullUrl
    });
  }
  
  return fullUrl;
};

/**
 * QuestionPreviewRenderer - Flexible Question Display Component
 * 
 * This component automatically renders questions in different layouts based on:
 * 1. Question type (MultipleChoice, TrueFalse, Ranking, etc.)
 * 2. Media presence (main question media vs option media)
 * 3. Interactive mode (for editing vs preview)
 * 
 * Layout Types:
 * 
 * 1. TextOnlyLayout:
 *    - Used when: No images, preview mode
 *    - Features: Clean text-only options, no checkboxes, only tick marks for selected
 *    - Best for: Simple text questions
 * 
 * 2. TextWithSideImageLayout:
 *    - Used when: Question has main media, options have no media
 *    - Features: Two-column layout with question/image side-by-side, no checkboxes, only tick marks
 *    - Best for: Questions with supporting images/diagrams
 * 
 * 3. TextWithOptionImagesLayout:
 *    - Used when: Individual options have media
 *    - Features: Each option can have its own image, WITH checkboxes
 *    - Best for: Questions where each choice needs visual context
 * 
 * 4. InteractiveLayout:
 *    - Used when: isInteractive=true (editing mode)
 *    - Features: Shows checkboxes, selection indicators
 *    - Best for: Question creation/editing interface
 * 
 * Usage:
 * <QuestionPreviewRenderer 
 *   question={questionData} 
 *   questionType="MultipleChoice" 
 *   isInteractive={false} 
 * />
 */

// Reusable media thumbnail that opens full image / video in a modal
const ImageWithModal = ({ src, alt, className = "", mediaType = "image" }) => {
  const { openModal, closeModal } = useModal();

  const handleClick = () => {
    openModal(
      <div className="flex gap-4">
        {mediaType === "video" ? (
          <video
            controls
            src={src}
            style={{ maxWidth: "80vw", maxHeight: "80vh", borderRadius: 8 }}
          />
        ) : (
          <img
            src={src}
            alt={alt || "Preview"}
            style={{ maxWidth: "80vw", maxHeight: "80vh", borderRadius: 8 }}
          />
        )}
        <button
          style={{ maxHeight: "20px", fontSize: "1.5em", cursor: "pointer" }}
          onClick={closeModal}
        >
          <i className="fas fa-times" />
        </button>
      </div>
    );
  };

  if (mediaType === "video") {
    return (
      <video
        controls
        src={src}
        className={`${className}`}
        // onClick={handleClick}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt || ""}
      className={`${className} `}
      // onClick={handleClick}
    />
  );
};

// Utility to strip HTML tags & decode common entities
const stripTags = (html) => {
  if (!html) return "";
  let text = html.replace(/<[^>]*>?/gm, "");
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
};

// Utility to decode HTML entities more thoroughly
const decodeHtmlEntities = (text) => {
  if (typeof document === 'undefined') {
    // Server-side rendering fallback
    return text
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }
  
  if (typeof document === 'undefined') return text;
  const textarea = document.createElement('textarea');
  textarea.innerHTML = text;
  return textarea.value;
};

// Utility to safely render HTML content with proper formatting
const renderHtmlContent = (html) => {
  if (!html) return "";
  
  // Clean up common CKEditor artifacts while preserving formatting including lists
  let cleanedHtml = html
    .replace(/&nbsp;/g, " ") // Replace &nbsp; with space
    .replace(/&amp;/g, "&") // Replace &amp; with &
    .replace(/&lt;/g, "<") // Replace &lt; with <
    .replace(/&gt;/g, ">") // Replace &gt; with >
    .replace(/&quot;/g, '"') // Replace &quot; with "
    .replace(/&#39;/g, "'") // Replace &#39; with '
    .replace(/<p><br><\/p>/g, '<br>') // Clean up empty paragraphs
    .replace(/<p><\/p>/g, '') // Remove completely empty paragraphs
    .replace(/\s+/g, " ") // Replace multiple spaces with single space
    .trim();

  // Ensure hyperlinks are clickable and behave as expected in the modal preview
  // - Normalize hrefs that start with "www." to include protocol
  // - Add target="_blank" and rel for external links; keep internal links unchanged
  cleanedHtml = cleanedHtml.replace(/<a\s+([^>]*?href=(?:"[^"]*"|'[^']*'|[^\s>]+)[^>]*)>/gi, (match, attrs) => {
    // Extract href value
    const hrefMatch = attrs.match(/href=("([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const rawHref = hrefMatch ? (hrefMatch[2] || hrefMatch[3] || hrefMatch[4] || '') : '';

    // Determine if external
    const isExternal = /^https?:\/\//i.test(rawHref) || /^www\./i.test(rawHref);
    const isInternal = /^\//.test(rawHref) || /^#/.test(rawHref) || /^mailto:/.test(rawHref) || /^tel:/.test(rawHref);

    // Normalize href starting with www.
    let normalizedHref = rawHref;
    if (!/^https?:\/\//i.test(rawHref) && /^www\./i.test(rawHref)) {
      normalizedHref = `https://${rawHref}`;
    }

    // Rebuild attrs with normalized href
    let updatedAttrs = attrs.replace(/href=("[^"]*"|'[^']*'|[^\s>]+)/i, `href="${normalizedHref}"`);

    // For external links, ensure they open in a new tab and are safe
    if (isExternal && !/target=/i.test(updatedAttrs)) {
      updatedAttrs += ' target="_blank"';
    }
    if (isExternal && !/rel=/i.test(updatedAttrs)) {
      updatedAttrs += ' rel="noopener noreferrer"';
    }

    // Ensure visual style: blue color and reduced font size
    if (/style=/i.test(updatedAttrs)) {
      updatedAttrs = updatedAttrs.replace(/style=("([^"]*)"|'([^']*)')/i, (m, q, d1, d2) => {
        const existing = (d1 || d2 || '').trim();
        const appended = `${existing}${existing && !existing.endsWith(';') ? ';' : ''} color:#2563eb; font-size:0.9em;`;
        return `style="${appended}"`;
      });
    } else {
      updatedAttrs += ' style="color:#2563eb; font-size:0.9em;"';
    }

    // Keep internal anchors unchanged (no forced target)
    return `<a ${updatedAttrs}>`;
  });

  return cleanedHtml;
};

// Helper function to check if any option has media
const hasOptionMedia = (choices) => {
  return choices?.some(choice => choice.media_url);
};

// Helper function to check if question has main media
const hasQuestionMedia = (question) => {
  return question?.media_url;
};

// Helper function to detect if text is RTL (Arabic/Hebrew)
const isRTLText = (text) => {
  if (!text) return false;
  // Strip HTML tags for detection
  const cleanText = stripTags(text);
  // Check for Arabic characters (U+0600 to U+06FF) or Hebrew characters (U+0590 to U+05FF)
  return /[\u0600-\u06FF\u0590-\u05FF]/.test(cleanText);
};

// Template type analyzer - determines the appropriate template type
const analyzeTemplateType = (question, isInteractive, questionType = null) => {
  const hasMainMedia = hasQuestionMedia(question);
  const hasOptionsMedia = hasOptionMedia(question.options?.choices);
  const actualQuestionType = questionType || question.type;
  const isMultipleChoiceType = ['MultipleChoice', 'SingleChoice', 'TrueFalse'].includes(actualQuestionType);
  
  // If interactive mode (editing/creation), always use interactive
  if (isInteractive) {
    return {
      type: 'INTERACTIVE',
      description: 'Interactive mode with checkboxes for editing',
      showCheckboxes: true,
      showTicks: false
    };
  }
  
  // For multiple choice types, use different layouts based on media presence
  if (isMultipleChoiceType) {
    // If options have media, always use card-based layout with checkboxes
    if (hasOptionsMedia) {
      // If question has main media, use side image template
      if (hasMainMedia) {
        return {
          type: 'SIDE_IMAGE',
          description: 'Question with side image and option images - shows checkboxes',
          showCheckboxes: true,
          showTicks: false
        };
      }
      
      // If no main media, use option images template (full width)
      return {
        type: 'OPTION_IMAGES',
        description: 'Multiple choice options with images - shows checkboxes',
        showCheckboxes: true,
        showTicks: false
      };
    }
    
    // If no option media, use simple list layout with tick marks
    if (hasMainMedia) {
      return {
        type: 'SIDE_IMAGE',
        description: 'Question with side image - shows tick marks for text options',
        showCheckboxes: false,
        showTicks: true
      };
    }
    
    // Text-only multiple choice
    return {
      type: 'TEXT_ONLY',
      description: 'Text-only multiple choice - shows tick marks',
      showCheckboxes: false,
      showTicks: true
    };
  }
  
  // For matching questions, use special matching layout
  if (actualQuestionType === 'Matching') {
    // If question has main media, use side image template for matching
    if (hasMainMedia) {
      return {
        type: 'MATCHING_WITH_MEDIA',
        description: 'Matching question with side media',
        showCheckboxes: false,
        showTicks: false
      };
    }
    
    return {
      type: 'MATCHING',
      description: 'Matching question with two-column layout',
      showCheckboxes: false,
      showTicks: false
    };
  }
  
  // For ranking questions, use special ranking layout
  if (actualQuestionType === 'Ranking') {
    // Always prioritize showing the main media on the side (even if options have media)
    if (hasMainMedia) {
      return {
        type: 'SIDE_IMAGE',
        description: hasOptionsMedia
          ? 'Ranking question with side image and option media'
          : 'Ranking question with side image',
        showCheckboxes: false,
        showTicks: false
      };
    }
    
    // If only options have media, fall back to the option images layout
    if (hasOptionsMedia) {
      return {
        type: 'OPTION_IMAGES',
        description: 'Ranking question with option media',
        showCheckboxes: false,
        showTicks: false
      };
    }
    
    return {
      type: 'TEXT_ONLY',
      description: 'Ranking question text-only',
      showCheckboxes: false,
      showTicks: false
    };
  }
  
  // For Fill in the Blank questions, use special fill blank layout
  if (actualQuestionType === 'FillInTheBlank') {
    if (hasMainMedia) {
      return {
        type: 'FILL_BLANK_WITH_MEDIA',
        description: 'Fill in the blank question with side media',
        showCheckboxes: false,
        showTicks: false
      };
    }
    
    return {
      type: 'FILL_BLANK',
      description: 'Fill in the blank question text-only',
      showCheckboxes: false,
      showTicks: false
    };
  }
  
  // For non-multiple choice types, use original logic
  if (hasMainMedia) {
    return {
      type: 'SIDE_IMAGE',
      description: 'Question with side image - shows checkboxes for option images',
      showCheckboxes: hasOptionsMedia,
      showTicks: !hasOptionsMedia
    };
  }
  
  if (hasOptionsMedia) {
    return {
      type: 'OPTION_IMAGES',
      description: 'Options with individual images - shows checkboxes',
      showCheckboxes: true,
      showTicks: false
    };
  }
  
  // Default: text-only template (NO checkboxes, only ticks)
  return {
    type: 'TEXT_ONLY',
    description: 'Text-only options - no checkboxes, only tick marks',
    showCheckboxes: false,
    showTicks: true
  };
};

/* -------------------- Layout Components -------------------- */

// Layout 0: Matching question layout (two-column with dropdowns)
const MatchingLayout = ({ question, questionType, templateType }) => {
  const choices = question.options?.choices || [];
  
  // Handle cases where options don't have column assignments yet
  // This can happen when changing from other question types to Matching
  const colA = choices.filter((c) => c.column === "A") || [];
  const colB = choices.filter((c) => c.column === "B") || [];
  
  // If no options have column assignments, show a message
  if (colA.length === 0 && colB.length === 0 && choices.length > 0) {
    return (
      <div className="space-y-4">
        <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <p className="text-yellow-800 text-sm">
            <i className="fas fa-info-circle mr-2"></i>
            Please assign options to Column A and Column B to see the matching preview.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <h4 className="font-medium text-gray-700 mb-3">Available Options:</h4>
            <div className="space-y-2">
              {choices.map((choice, index) => (
                <div key={index} className="p-2 bg-gray-50 rounded border">
                  <span className="text-gray-800">{choice.label || `Option ${index + 1}`}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }
  
  // Check if any item in Column A has media
  const hasColumnAMedia = colA.some(item => item.media_url);
  
  return (
    <div className="space-y-4">
      {/* Question title with ID */}
      {question?.title && (
        <div className="flex items-start space-x-3 mb-2">
          <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium flex-shrink-0">
            {question?.custom_id? question?.custom_id: question?.id}
          </span>
          <div 
            className="text-base text-gray-900"
            dangerouslySetInnerHTML={{ __html: renderHtmlContent(question?.title) }}
          />
        </div>
      )}
      {hasColumnAMedia ? (
        /* Card-based grid layout for Column A with images */
        <div className={`grid gap-2 max-w-4xl mx-auto ${hasColumnAMedia ? 'grid-cols-4' : 'grid-cols-4'}`}>
          {colA.map((item, index) => {
            // Get the corresponding Column B item by index
            const correspondingColBItem = colB[index];
            const displayText = correspondingColBItem ? correspondingColBItem.label : "";
            
            return (
              <div 
                key={index} 
                className="relative p-4 rounded-xl border-2 border-gray-200 bg-white hover:border-gray-300 transition-all duration-200 hover:shadow-md w-full max-w-48 mx-auto"
              >
                {/* Image at the top */}
                <div className="flex flex-col items-center space-y-3">
                  {item.media_url ? (
                    <div className="w-16 h-16 flex items-center justify-center">
                      <ImageWithModal
                        src={getMediaStreamUrl(item.media_url)}
                        mediaType={item.media_type}
                        className="max-w-full max-h-full object-contain rounded-lg"
                      />
                    </div>
                  ) : (
                    <div className="w-16 h-16 flex items-center justify-center bg-gray-100 rounded-lg">
                      <span className="text-gray-500 text-xs text-center">{item.label}</span>
                    </div>
                  )}
                  
                  {/* Dropdown below image */}
                  <div className="relative w-full">
                    {(() => {
                      const isRTL = isRTLText(displayText) || isRTLText(colB[0]?.label || '');
                      return (
                        <>
                          <select 
                            className={`w-full p-2 bg-white border border-gray-300 rounded-md text-gray-800 text-sm appearance-none cursor-pointer hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-[#3884BC] focus:border-transparent ${
                              isRTL ? 'pr-2 pl-8' : 'pl-2 pr-8'
                            }`}
                            disabled
                            value={displayText}
                            dir={isRTL ? 'rtl' : 'ltr'}
                          >
                            <option value="">Select option</option>
                            {colB.map((option, optIndex) => (
                              <option key={optIndex} value={option.label}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          {/* Dropdown arrow - positioned based on RTL */}
                          <div className={`absolute inset-y-0 flex items-center pointer-events-none ${
                            isRTL ? 'left-0 pl-2' : 'right-0 pr-2'
                          }`}>
                            <i className="fas fa-chevron-down text-gray-400 text-xs"></i>
                          </div>
                        </>
                      );
                    })()}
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
              {colA.map((item, index) => (
                <div 
                  key={index} 
                  className="p-3 bg-gray-50 rounded-lg border border-gray-200"
                >
                  <span className="text-gray-800 text-base">{item.label}</span>
                </div>
              ))}
            </div>
            
            {/* Column B - Dropdowns */}
            <div className="space-y-3">
              <h4 className="font-medium text-gray-700 mb-3">Column B</h4>
              {colA.map((item, index) => {
                // Get the corresponding Column B item by index
                const correspondingColBItem = colB[index];
                const displayText = correspondingColBItem ? correspondingColBItem.label : "";
                
                return (
                  <div key={index} className="relative">
                    {(() => {
                      const isRTL = isRTLText(displayText) || isRTLText(colB[0]?.label || '');
                      return (
                        <>
                          <select 
                            className={`w-full p-3 bg-white border border-gray-300 rounded-lg text-gray-800 text-base appearance-none cursor-pointer hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-[#3884BC] focus:border-transparent ${
                              isRTL ? 'pr-3 pl-10' : 'pl-3 pr-10'
                            }`}
                            disabled
                            value={displayText}
                            dir={isRTL ? 'rtl' : 'ltr'}
                          >
                            <option value="">Select option</option>
                            {colB.map((option, optIndex) => (
                              <option key={optIndex} value={option.label}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          {/* Dropdown arrow - positioned based on RTL */}
                          <div className={`absolute inset-y-0 flex items-center pointer-events-none ${
                            isRTL ? 'left-0 pl-3' : 'right-0 pr-3'
                          }`}>
                            <i className="fas fa-chevron-down text-gray-400"></i>
                          </div>
                        </>
                      );
                    })()}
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

// Layout 0.5: Matching question layout with side media
const MatchingWithMediaLayout = ({ question, questionType, templateType }) => {
  const choices = question.options?.choices || [];
  const colA = choices.filter((c) => c.column === "A") || [];
  const colB = choices.filter((c) => c.column === "B") || [];
  
  // Check if any item in Column A has media
  const hasColumnAMedia = colA.some(item => item.media_url);
  
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
      {/* Left side: Matching question (takes 2/3 of space) */}
      <div className="lg:col-span-2">
        {/* Question title with ID */}
        <div className="flex items-start space-x-3 mb-4">
          <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium flex-shrink-0">
            {question?.id}
          </span>
          <div 
            className="text-base text-gray-900"
            dangerouslySetInnerHTML={{ __html: renderHtmlContent(question?.title) }}
          />
        </div>
        
        {/* Matching layout - Conditional based on media presence */}
        {hasColumnAMedia ? (
          /* Card-based grid layout for Column A with images */
          <div className={`grid gap-2 max-w-2xl ${hasColumnAMedia ? 'grid-cols-2' : 'grid-cols-4'}`}>
            {colA.map((item, index) => {
              // Get the corresponding Column B item by index
              const correspondingColBItem = colB[index];
              const displayText = correspondingColBItem ? correspondingColBItem.label : "";
              
              return (
                <div 
                  key={index} 
                  className="relative p-4 rounded-xl border-2 border-gray-200 bg-white hover:border-gray-300 transition-all duration-200 hover:shadow-md w-full max-w-48 mx-auto"
                >
                  {/* Image at the top */}
                  <div className="flex flex-col items-center space-y-3">
                    {item.media_url ? (
                      <div className="w-16 h-16 flex items-center justify-center">
                        <ImageWithModal
                          src={getMediaStreamUrl(item.media_url)}
                          mediaType={item.media_type}
                          className="max-w-full max-h-full object-contain rounded-lg"
                        />
                      </div>
                    ) : (
                      <div className="w-16 h-16 flex items-center justify-center bg-gray-100 rounded-lg">
                        <span className="text-gray-500 text-xs text-center">{item.label}</span>
                      </div>
                    )}
                    
                    {/* Dropdown below image */}
                    <div className="relative w-full">
                      {(() => {
                        const isRTL = isRTLText(displayText) || isRTLText(colB[0]?.label || '');
                        return (
                          <>
                            <select 
                              className={`w-full p-2 bg-white border border-gray-300 rounded-md text-gray-800 text-sm appearance-none cursor-pointer hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-[#3884BC] focus:border-transparent ${
                                isRTL ? 'pr-2 pl-8' : 'pl-2 pr-8'
                              }`}
                              disabled
                              value={displayText}
                              dir={isRTL ? 'rtl' : 'ltr'}
                            >
                              <option value="">Select option</option>
                              {colB.map((option, optIndex) => (
                                <option key={optIndex} value={option.label}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                            {/* Dropdown arrow - positioned based on RTL */}
                            <div className={`absolute inset-y-0 flex items-center pointer-events-none ${
                              isRTL ? 'left-0 pl-2' : 'right-0 pr-2'
                            }`}>
                              <i className="fas fa-chevron-down text-gray-400 text-xs"></i>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Two-column layout for text-only columns */
          <div className="max-w-2xl">
            <div className="grid grid-cols-2 gap-4">
              {/* Column A - Text items */}
              <div className="space-y-3">
                <h4 className="font-medium text-gray-700 mb-3">Column A</h4>
                {colA.map((item, index) => (
                  <div 
                    key={index} 
                    className="p-3 bg-gray-50 rounded-lg border border-gray-200"
                  >
                    <span className="text-gray-800 text-base">{item.label}</span>
                  </div>
                ))}
              </div>
              
              {/* Column B - Dropdowns */}
              <div className="space-y-3">
                <h4 className="font-medium text-gray-700 mb-3">Column B</h4>
                {colA.map((item, index) => {
                  // Get the corresponding Column B item by index
                  const correspondingColBItem = colB[index];
                  const displayText = correspondingColBItem ? correspondingColBItem.label : "";
                  
                  return (
                    <div key={index} className="relative">
                      {(() => {
                        const isRTL = isRTLText(displayText) || isRTLText(colB[0]?.label || '');
                        return (
                          <>
                            <select 
                              className={`w-full p-3 bg-white border border-gray-300 rounded-lg text-gray-800 text-base appearance-none cursor-pointer hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-[#3884BC] focus:border-transparent ${
                                isRTL ? 'pr-3 pl-10' : 'pl-3 pr-10'
                              }`}
                              disabled
                              value={displayText}
                              dir={isRTL ? 'rtl' : 'ltr'}
                            >
                              <option value="">Select option</option>
                              {colB.map((option, optIndex) => (
                                <option key={optIndex} value={option.label}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                            {/* Dropdown arrow - positioned based on RTL */}
                            <div className={`absolute inset-y-0 flex items-center pointer-events-none ${
                              isRTL ? 'left-0 pl-3' : 'right-0 pr-3'
                            }`}>
                              <i className="fas fa-chevron-down text-gray-400"></i>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Right side: Main question media (takes 1/3 of space) - aligned with options */}
      <div className="flex justify-center items-start">
        <ImageWithModal
          src={getMediaStreamUrl(question.media_url)}
          mediaType={question.media_type}
          className="max-w-full max-h-80 rounded-lg shadow-md"
        />
      </div>
    </div>
  );
};

// Layout for Fill in the Blank questions
const FillInTheBlankLayout = ({ question, questionType, templateType }) => {
  const raw = question?.title || '';
  const BLANK_MARKER = '___BLANK___';
  
  // Process HTML content to preserve formatting while handling blanks
  const processedHtml = renderHtmlContent(raw);
  
  // Convert underscores/dashes to blank markers while preserving HTML
  const textWithMarker = processedHtml.replace(/[-_]{3,}/g, BLANK_MARKER);
  const parts = textWithMarker.split(BLANK_MARKER);
  const choices = question.options?.choices || [];

  return (
    <div className="space-y-4">
      {/* Question text with blanks */}
      <div className="mb-4 text-gray-800 text-base flex flex-wrap items-center">
        {parts.map((part, idx) => (
          <React.Fragment key={idx}>
            <span dangerouslySetInnerHTML={{ __html: part }} />
            {idx < parts.length - 1 && (
              <span className="inline-block mx-2 min-w-[100px] border-b-2 border-gray-400"></span>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Show choices like Multiple Choice with tick marks */}
      {choices.length > 0 && (
        <div className="space-y-3">
          {choices.map((choice, index) => {
            const isSelected = !!choice.is_correct;
            return (
              <div
                key={index}
                className="flex items-center space-x-3 p-2 hover:bg-gray-50 rounded-md transition-colors"
              >
                {/* Tick mark on the left */}
                <div className="flex-shrink-0 w-6 flex justify-center">
                  <i
                    className={`fas fa-check text-lg text-[#3884BC] ${
                      isSelected ? "" : "opacity-40"
                    }`}
                  />
                </div>
                
                {/* Option text */}
                <span className="text-gray-800 text-base leading-relaxed">
                  {choice.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// Layout for Fill in the Blank questions with side media
const FillInTheBlankWithMediaLayout = ({ question, questionType, templateType }) => {
  const raw = question?.title || '';
  const BLANK_MARKER = '___BLANK___';
  
  // Process HTML content to preserve formatting while handling blanks
  const processedHtml = renderHtmlContent(raw);
  
  // Convert underscores/dashes to blank markers while preserving HTML
  const textWithMarker = processedHtml.replace(/[-_]{3,}/g, BLANK_MARKER);
  const parts = textWithMarker.split(BLANK_MARKER);
  const choices = question.options?.choices || [];
  const mainMediaUrl = getMediaStreamUrl(question.media_url);

  return (
    <div className="flex flex-col lg:flex-row lg:gap-6 gap-4">
      {/* Question text with blanks */}
      <div className="lg:flex-1">
        <div className="mb-4 text-gray-800 text-base flex flex-wrap items-center">
          {parts.map((part, idx) => (
            <React.Fragment key={idx}>
              <span dangerouslySetInnerHTML={{ __html: part }} />
              {idx < parts.length - 1 && (
                <span className="inline-block mx-2 min-w-[100px] border-b-2 border-gray-400"></span>
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Show choices like Multiple Choice with tick marks */}
        {choices.length > 0 && (
          <div className="space-y-3">
            {choices.map((choice, index) => {
              const isSelected = !!choice.is_correct;
              return (
                <div
                  key={index}
                  className="flex items-center space-x-3 p-2 hover:bg-gray-50 rounded-md transition-colors"
                >
                {/* Tick mark on the left */}
                <div className="flex-shrink-0 w-6 flex justify-center">
                  <i
                    className={`fas fa-check text-lg text-[#3884BC] ${
                      isSelected ? "" : "opacity-40"
                    }`}
                  />
                </div>
                  
                  {/* Option text */}
                  <span className="text-gray-800 text-base leading-relaxed">
                    {choice.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
      
      {/* Side media */}
      <div className="lg:w-80 lg:flex-shrink-0">
        <ImageWithModal
          src={mainMediaUrl}
          mediaType={question.media_type}
          className="w-full max-w-full"
        />
      </div>
    </div>
  );
};

// Layout 1: Text-only options (no checkboxes, only tick marks for selected)
const TextOnlyLayout = ({ question, questionType, templateType }) => {
  const renderOptions = () => {
    const choices = question.options?.choices || [];
    
    switch (questionType) {
      case "TrueFalse":
      case "MultipleChoice":
      case "SingleChoice":
        return (
          <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-3">
            {choices.map((choice, index) => {
              const isSelected = !!choice.is_correct;
              return (
                <div
                  key={index}
                  className="flex items-center space-x-3 p-3 hover:bg-gray-50 rounded-md transition-colors cursor-pointer"
                >
                {/* Tick mark */}
                <div className="flex-shrink-0 w-6 flex justify-center">
                  <i
                    className={`fas fa-check text-lg text-[#3685c0] ${
                      isSelected ? "" : "opacity-40"
                    }`}
                  />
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
      
      case "Ranking":
        return (
          <div className="space-y-3">
            {choices.map((choice, index) => (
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
                {/* Option image */}
                {choice.media_url && (
                  <div className="flex flex-col items-center gap-1 mr-2">
                    <ImageWithModal
                      src={getMediaStreamUrl(choice.media_url)}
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
      
      default:
        return <div className="p-3 bg-gray-100 rounded-lg text-gray-500">Unsupported question type</div>;
    }
  };

  return (
    <div className="space-y-4">
      {/* Question title */}
      {question?.type !== "FillInTheBlank" && (
        <div>
          <div className="flex items-start space-x-3 mb-3">
            <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium flex-shrink-0">
              {question?.custom_id}
            </span>
            <h2 
              className="text-lg text-black"
              dangerouslySetInnerHTML={{ __html: renderHtmlContent(question?.title) }}
            />
          </div>
          {/* <p className="text-sm text-gray-600 font-normal">
            Select all that apply
          </p> */}
        </div>
      )}
      
      {/* Options */}
      {renderOptions()}
    </div>
  );
};

// Layout 2: Text options with side image (no checkboxes, only tick marks for selected)
const TextWithSideImageLayout = ({ question, questionType, templateType }) => {
  const renderOptions = () => {
    const choices = question.options?.choices || [];
    console.log("TextWithSideImageLayout - questionType:", questionType, "question.type:", question.type);
    
    switch (questionType) {
      case "TrueFalse":
      case "MultipleChoice":
      case "SingleChoice":
        // If showing checkboxes, use card layout; otherwise use simple list
        if (templateType.showCheckboxes) {
          return (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl">
              {choices.map((choice, index) => {
                const isSelected = !!choice.is_correct;
                return (
                  <div
                    key={index}
                    className={`relative p-4 rounded-xl border-2 transition-all duration-200 hover:shadow-md w-full max-w-48 ${
                      isSelected 
                        ? "border-[#3884BC] bg-gradient-to-br from-[#EFF7FC] to-[#F0F9FF] shadow-md" 
                        : "border-gray-200 bg-white hover:border-gray-300"
                    }`}
                  >
                    {/* Checkbox in top-right corner */}
                    <div className="absolute top-3 right-3">
                      <input
                        type="checkbox"
                        className="w-5 h-5 cursor-pointer border-2 border-gray-300 text-[#3884BC] focus:ring-[#3884BC] focus:ring-1"
                        readOnly
                      />
                    </div>
                    
                    {/* Option content */}
                    <div className="pr-8">
                      <div className="flex flex-col items-center text-center space-y-3">
                        {/* Option image/icon if available */}
                        {choice.media_url && (
                          <div className="w-16 h-16 flex items-center justify-center">
                            <ImageWithModal
                              src={getMediaStreamUrl(choice.media_url)}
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
        } else {
          // Simple list layout with tick marks
        return (
          <div className="space-y-3">
            {choices.map((choice, index) => {
              const isSelected = !!choice.is_correct;
              return (
                <div
                  key={index}
                    className="flex items-center space-x-3 p-2 hover:bg-gray-50 rounded-md transition-colors"
                  >
                    {/* Tick mark on the left */}
                    <div className="flex-shrink-0 w-6 flex justify-center">
                      <i
                        className={`fas fa-check text-lg text-[#3884BC] ${
                          isSelected ? "" : "opacity-40"
                        }`}
                      />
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
        }
      
      case "Ranking":
        return (
          <div className="space-y-3">
            {choices.map((choice, index) => (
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
                {/* Option image */}
                {choice.media_url && (
                  <div className="flex flex-col items-center gap-1 mr-2">
                    <ImageWithModal
                      src={getMediaStreamUrl(choice.media_url)}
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
                <span className="text-gray-900">{stripTags(choice.label)}</span>
              </div>
            ))}
          </div>
        );
      
      default:
        console.log("TextWithSideImageLayout - Unsupported questionType:", questionType, "falling back to question.type:", question.type);
        return <div className="p-3 bg-gray-100 rounded-lg text-gray-500">Unsupported question type: {questionType}</div>;
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
      {/* Left side: Question and options (takes 2/3 of space) */}
      <div className="lg:col-span-2 space-y-4">
        {/* Question title */}
        {question?.type !== "FillInTheBlank" && (
          <div 
            className="text-base text-gray-900"
            dangerouslySetInnerHTML={{ __html: renderHtmlContent(question?.title) }}
          />
        )}
        
        {/* Options */}
        {renderOptions()}
      </div>
      
      {/* Right side: Main question image (takes 1/3 of space) */}
      <div className="flex justify-center items-start">
        <ImageWithModal
          src={getMediaStreamUrl(question.media_url)}
          mediaType={question.media_type}
          className="max-w-full max-h-80 rounded-lg shadow-md"
        />
      </div>
    </div>
  );
};

// Layout 3: Text options with option images (WITH checkboxes)
const TextWithOptionImagesLayout = ({ question, questionType, templateType }) => {
  const renderOptions = () => {
    const choices = question.options?.choices || [];
    
    switch (questionType) {
      case "TrueFalse":
      case "MultipleChoice":
      case "SingleChoice":
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl mx-auto">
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
                      className="w-5 h-5 cursor-pointer border-2 border-gray-300 text-[#3884BC] focus:ring-[#3884BC] focus:ring-1"
                      readOnly
                    />
                  </div>
                  
                  {/* Option content with image */}
                  <div className="pr-8">
                    <div className="flex flex-col items-center text-center space-y-3">
                      {/* Option image/icon */}
                      {choice.media_url && (
                        <div className="w-16 h-16 flex items-center justify-center">
                          <ImageWithModal
                            src={getMediaStreamUrl(choice.media_url)}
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
      
      case "Ranking":
        return (
          <div className="space-y-3">
            {choices.map((choice, index) => (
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
                
                {/* Option image */}
                {choice.media_url && (
                  <ImageWithModal
                            src={getMediaStreamUrl(choice.media_url)}
                    mediaType={choice.media_type}
                    className="max-w-[45px] max-h-[45px] mr-2"
                  />
                )}
                
                <span className="text-gray-800 text-base">{choice.label}</span>
              </div>
            ))}
          </div>
        );
      
      default:
        return <div className="p-3 bg-gray-100 rounded-lg text-gray-500">Unsupported question type</div>;
    }
  };

  return (
    <div className="space-y-4">
      {/* Question title */}
      {question?.type !== "FillInTheBlank" && (
        <div 
          className="text-base text-gray-900"
          dangerouslySetInnerHTML={{ __html: renderHtmlContent(question?.title) }}
        />
      )}
      
      {/* Options with images */}
      {renderOptions()}
    </div>
  );
};

// Layout 4: Interactive layout with checkboxes (for editing/creation)
const InteractiveLayout = ({ question, questionType, templateType }) => {
  const renderOptions = () => {
    const choices = question.options?.choices || [];
    
    switch (questionType) {
      case "TrueFalse":
      case "MultipleChoice":
      case "SingleChoice":
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl mx-auto">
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
                      className="w-5 h-5 cursor-pointer border-2 border-gray-300 text-[#3884BC] focus:ring-[#3884BC] focus:ring-1"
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
                        src={getMediaStreamUrl(choice.media_url)}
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
      
      case "Ranking":
        const sorted = [...choices].sort((a, b) => a.correctRank - b.correctRank);
        return (
          <div className="space-y-3">
            {sorted.map((choice, index) => (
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
                  <ImageWithModal
                            src={getMediaStreamUrl(choice.media_url)}
                    mediaType={choice.media_type}
                    className="max-w-[45px] max-h-[45px] mr-2"
                  />
                )}
                <span className="text-gray-800 text-base">{choice.label}</span>
              </div>
            ))}
          </div>
        );
      
      case "Matching":
        // Use the dedicated MatchingLayout component
        return <MatchingLayout question={question} questionType={questionType} templateType={templateType} />;
      
      case "FillInTheBlank":
        // Use the dedicated FillInTheBlankLayout component
        return <FillInTheBlankLayout question={question} questionType={questionType} templateType={templateType} />;
      
      default:
        return <div className="p-3 bg-gray-100 rounded-lg text-gray-500">Unsupported question type</div>;
    }
  };

  return (
    <div className="space-y-4">
      {/* Question title */}
      {question?.type !== "FillInTheBlank" && question?.type !== "Matching" && (
        <div 
          className="text-base text-gray-900"
          dangerouslySetInnerHTML={{ __html: renderHtmlContent(question?.title) }}
        />
      )}
      
      {/* Options */}
      {renderOptions()}
    </div>
  );
};

/* -------------------- Main Question Preview Components -------------------- */

// Single language preview renderer with template type analysis
const QuestionSinglePreview = React.memo(({ question, questionType, isInteractive = false }) => {
  // Analyze and determine template type - memoized to prevent recalculation
  // Dependencies: only the specific properties that affect template type analysis
  // Note: We check choices length and media_url presence, not the full array
  const choicesLength = question?.options?.choices?.length || 0;
  // Calculate hasOptionsMedia inline to avoid dependency on array reference
  const hasOptionsMedia = question?.options?.choices?.some(choice => choice?.media_url) || false;
  
  const templateType = useMemo(() => {
    return analyzeTemplateType(question, isInteractive, questionType);
  }, [
    question?.type,
    question?.media_url,
    choicesLength,
    hasOptionsMedia,
    isInteractive,
    questionType
  ]);

  // Determine the appropriate layout component based on template type - memoized
  const LayoutComponent = useMemo(() => {
    switch (templateType.type) {
      case 'INTERACTIVE':
        return InteractiveLayout;
      case 'OPTION_IMAGES':
        return TextWithOptionImagesLayout;
      case 'SIDE_IMAGE':
        return TextWithSideImageLayout;
      case 'MATCHING':
        return MatchingLayout;
      case 'MATCHING_WITH_MEDIA':
        return MatchingWithMediaLayout;
      case 'FILL_BLANK':
        return FillInTheBlankLayout;
      case 'FILL_BLANK_WITH_MEDIA':
        return FillInTheBlankWithMediaLayout;
      case 'TEXT_ONLY':
      default:
        return TextOnlyLayout;
    }
  }, [templateType.type]);

  const isArabic = useMemo(() => {
    return question?.language?.toLowerCase().startsWith("ar");
  }, [question?.language]);

  return (
    <div
      dir={isArabic ? "rtl" : "ltr"}
      className={`question-preview rounded-xl p-6  ${isArabic ? "text-right" : ""}`}
      style={{ overflow: "visible" }}
    >

      {/* Language badge if available */}
      {question?.language && (
        <div className="mb-2 text-sm uppercase text-[#00847E] font-medium">
          {question.language}
        </div>
      )}

      {/* Tags */}
      {question?.tags && (
        <div className="mb-4 text-sm text-gray-600">Tags: {question.tags}</div>
      )}

      {/* Question content with appropriate layout */}
      <LayoutComponent 
        question={question} 
        questionType={questionType} 
        templateType={templateType}
      />
    </div>
  );
}, (prevProps, nextProps) => {
  // Custom comparison function to prevent unnecessary re-renders
  // Only re-render if question data, type, or interactive mode actually changed
  if (prevProps.questionType !== nextProps.questionType) return false;
  if (prevProps.isInteractive !== nextProps.isInteractive) return false;
  
  // Deep comparison of question object (only key properties that affect rendering)
  const prevQ = prevProps.question;
  const nextQ = nextProps.question;
  
  // If question object reference is the same, skip re-render
  if (prevQ === nextQ) return true;
  
  if (prevQ?.language !== nextQ?.language) return false;
  if (prevQ?.type !== nextQ?.type) return false;
  if (prevQ?.title !== nextQ?.title) return false;
  if (prevQ?.tags !== nextQ?.tags) return false;
  if (prevQ?.media_url !== nextQ?.media_url) return false;
  if (prevQ?.media_type !== nextQ?.media_type) return false;
  
  // Compare options.choices length and structure
  const prevChoices = prevQ?.options?.choices || [];
  const nextChoices = nextQ?.options?.choices || [];
  if (prevChoices.length !== nextChoices.length) return false;
  
  // Compare each choice's key properties - only check what's needed for rendering
  for (let i = 0; i < prevChoices.length; i++) {
    const prevChoice = prevChoices[i];
    const nextChoice = nextChoices[i];
    
    // If references are the same, skip detailed comparison
    if (prevChoice === nextChoice) continue;
    
    if (prevChoice?.label !== nextChoice?.label) return false;
    if (prevChoice?.is_correct !== nextChoice?.is_correct) return false;
    if (prevChoice?.column !== nextChoice?.column) return false;
    if (prevChoice?.media_url !== nextChoice?.media_url) return false;
  }
  
  // If all checks pass, skip re-render (return true means props are equal)
  return true;
});

QuestionSinglePreview.displayName = 'QuestionSinglePreview';

// Wrapper renderer that also handles translated versions
const QuestionPreviewRenderer = React.memo(({ question, questionType, isInteractive = false }) => {
  // Ensure we always have the base question - memoized to prevent recalculation
  const translations = useMemo(() => {
    return question?.translated || [];
  }, [question?.translated]);

  return (
    <div className="space-y-6" style={{ overflow: "visible" }}>
      {/* Original question */}
      <QuestionSinglePreview 
        question={question} 
        questionType={questionType} 
        isInteractive={isInteractive}
      />

      {/* Translated questions (if any) - use stable keys based on language */}
      {translations.map((t, idx) => (
        <QuestionSinglePreview 
          key={`trans_${t?.language || t?.id || idx}_${idx}`} 
          question={t} 
          questionType={questionType}
          isInteractive={isInteractive}
        />
      ))}
    </div>
  );
}, (prevProps, nextProps) => {
  // Custom comparison function to prevent unnecessary re-renders
  if (prevProps.questionType !== nextProps.questionType) return false;
  if (prevProps.isInteractive !== nextProps.isInteractive) return false;
  
  // Compare base question
  const prevQ = prevProps.question;
  const nextQ = nextProps.question;
  
  // If question object reference is the same, skip re-render
  if (prevQ === nextQ) return true;
  
  if (prevQ?.language !== nextQ?.language) return false;
  if (prevQ?.type !== nextQ?.type) return false;
  if (prevQ?.title !== nextQ?.title) return false;
  if (prevQ?.media_url !== nextQ?.media_url) return false;
  
  // Compare translated array - use reference check first
  const prevTranslated = prevQ?.translated || [];
  const nextTranslated = nextQ?.translated || [];
  
  // If translated array reference is the same, skip detailed comparison
  if (prevTranslated === nextTranslated) return true;
  
  if (prevTranslated.length !== nextTranslated.length) return false;
  
  // Compare translated items (only if length matches)
  for (let i = 0; i < prevTranslated.length; i++) {
    const prevT = prevTranslated[i];
    const nextT = nextTranslated[i];
    
    // If object reference is the same, skip detailed comparison
    if (prevT === nextT) continue;
    
    // Use language as primary key for comparison
    if (prevT?.language !== nextT?.language) return false;
    if (prevT?.title !== nextT?.title) return false;
    if (prevT?.media_url !== nextT?.media_url) return false;
    
    // Quick check on choices length
    const prevChoices = prevT?.options?.choices || [];
    const nextChoices = nextT?.options?.choices || [];
    if (prevChoices.length !== nextChoices.length) return false;
    
    // Compare choices array reference - if same, skip detailed comparison
    if (prevChoices === nextChoices) continue;
  }
  
  // If all checks pass, skip re-render
  return true;
});

QuestionPreviewRenderer.displayName = 'QuestionPreviewRenderer';

export default QuestionPreviewRenderer; 
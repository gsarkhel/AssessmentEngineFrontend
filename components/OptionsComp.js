"use client";

import { useState } from "react";
import InputBox from "./InputBox";
import React from "react";

/**
 * OptionsComp - Component for rendering individual question options
 * 
 * This component handles the display and interaction for a single option in a question.
 * It supports different question types (SingleChoice, MultipleChoice, TrueFalse, etc.)
 * and renders appropriate UI elements based on the question type.
 * 
 * @param {number} id - Unique identifier for the option
 * @param {string} qtype - Question type (SingleChoice, MultipleChoice, TrueFalse, etc.)
 * @param {Object} option - Option data containing label, is_correct, etc.
 * @param {Function} handleOptionChange - Callback to handle option changes
 * @param {Function} removeOption - Callback to remove this option
 * @param {boolean} tickmarks - Whether to show checkmarks instead of checkboxes
 * @param {boolean} submitClicked - Whether form submission was attempted
 * @param {Object} validFields - Validation state for form fields
 */
export default function OptionsComp({
  
  id,
  qtype,
  option,
  handleOptionChange,
  removeOption,
  tickmarks = false,
  submitClicked,
  lang = null,
  validFields,
  mediaUpload,
  mediaURL,
  onImageClicked,
  isRTL = false,
  columnTypes = {},
  fromAddLanguageQuestion = false,
  column = null,
  isUploading = false
}) {
  // State for matching question column type (A or B), initialized from option.column
  const [columnType, setColumnType] = useState(option.column || "");
  const [optionPreviewUrl, setOptionPreviewUrl] = useState(option.media_url ? option.media_url : "");
  const [optionFileError, setOptionFileError] = useState("");
  const [optionPreviewType, setOptionPreviewType] = useState(option.media_type || "");
  // Update columnType if option.column changes
  React.useEffect(() => {
    setColumnType(option.column || "");
    
  }, [option.column]);
console.log(columnTypes, lang, "columnTypes, lang")
  // Update preview if option.media_url changes from parent
  React.useEffect(() => {
    if (option.media_url) {
      setOptionPreviewUrl(getPreviewUrl(option.media_url));
    }
    if (option.media_type) {
      setOptionPreviewType(option.media_type);
    }
  }, [option.media_url, option.media_type]);


  // Media upload handler for option
  const handleOptionMediaChange = async (e) => {
    setOptionFileError("");
    if (e && e.target && e.target.files && e.target.files[0]) {
      setOptionPreviewType("");
      setOptionPreviewUrl("");
      const file = e.target.files[0];
      const allowedTypes = ["image/jpeg", "image/png", "video/mp4"];
      const isImage = file.type === "image/jpeg" || file.type === "image/png";
      const isVideo = file.type === "video/mp4";
      
      // Type check
      if (!allowedTypes.includes(file.type)) {
        setOptionFileError("Only JPG, PNG, or MP4 files are allowed.");
        // Reset the input to allow selecting another file
        e.target.value = "";
        return;
      }
      
      // For images, upload directly without validation
      if (isImage) {
        if (mediaUpload) {
          await mediaUpload(id, "media", file, setOptionFileError, setOptionPreviewUrl);
          setOptionPreviewType("image");
          // Reset the input to allow selecting another file
          e.target.value = "";
        }
        return;
      }
      
      // For video (mp4), let API handle size validation and show error if too large
      if (isVideo) {
        if (mediaUpload) {
          await mediaUpload(id, "media", file, setOptionFileError, setOptionPreviewUrl);
          setOptionPreviewType("video");
          // Reset the input to allow selecting another file
          e.target.value = "";
        }
      }
    } else {
      setOptionFileError("");
      setOptionPreviewType("");
    }
  };


  /**
   * Handles column type change for matching questions
   * @param {Event} e - Change event from select element
   */
  const handleColumnChange = (e) => {
    setColumnType(e.target.value);
    handleOptionChange(id, "column", e.target.value);
  };

  /**
   * Handles media deletion - removes media from option but keeps the option
   */
  const handleMediaDelete = (e) => {
    // Prevent event bubbling to avoid triggering file input
    e.preventDefault();
    e.stopPropagation();
    
    // Clear media-related fields
    handleOptionChange(id, "media_url", "");
    handleOptionChange(id, "media_source", "");
    setOptionPreviewUrl("");
    setOptionPreviewType("");
    setOptionFileError("");
    
    // Reset the file input
    if (typeof document !== 'undefined') {
      const fileInput = document.getElementById("trans_mediainput_" + id);
      if (fileInput) {
        fileInput.value = "";
      }
    }
  };

  // Conditional flags for rendering different UI elements
  const shouldShowCheckbox = qtype !== "Ranking" && qtype !== "Matching";
  const shouldShowDeleteButton = qtype !== "TrueFalse";



  const isRequiredOption = id < 2; // First two options are typically required

  /**
   * Renders the checkbox or checkmark based on question type and tickmarks setting
   * @returns {JSX.Element|null} Checkbox input or checkmark icon
   */
  const renderCheckbox = () => {
    // Don't show checkbox for Ranking and Matching questions
    if (!shouldShowCheckbox) return null;

    // Show regular checkbox if tickmarks are disabled
    if (!tickmarks) {
      return (
        <input
          type="checkbox"
          className="w-3 h-5 cursor-pointer mb-2"
          checked={option.is_correct}
          onChange={(e) =>
            handleOptionChange(id, "is_correct", e.target.checked)
          }
        />
      );
    }

    // Show checkmark icon if option is correct, empty space if not
    return option.is_correct ? (
      <div style={{ color: "#3884bc" }} className="mb-2 ">
        <i className="fal fa-check-circle text-xl"></i>
      </div>
    ) : (
      <div className="w-5 h-5 mb-2"></div>
    );
  };

  /**
   * Renders column selector for matching questions
   * @returns {JSX.Element|null} Select dropdown for column A or B
   */
  const renderMatchingSelect = () => {
    // Only show for Matching question type and English language
    if (!(qtype === "Matching" && lang === "en")) return null;



    return (
      <select
        className="bg-white px-3 py-2 border border-gray-300 rounded-md"
        onChange={handleColumnChange}
        value={columnType}
        name="columnType"
      >
        <option value="">Select Column <span className="text-red-500">*</span></option>
        <option value="A">A</option>
        <option value="B">B</option>
      </select>
    );
  };

  /**
   * Renders delete button for removable options
   * @returns {JSX.Element|null} Delete button with trash icon
   */
  const renderDeleteButton = () => {
    // Don't show delete button for TrueFalse questions (always have 2 options)
    if (!shouldShowDeleteButton) return null;

    return (
      <button
        title="Delete this option"
        className="text-[#D70010] text-[21px] hover:opacity-80 transition-opacity mb-2 cursor-pointer"
        onClick={() => removeOption(id)}
      >
        <i className="fas fa-trash"></i>
      </button>
    );
  };

  // Compute the preview URL: use server URL if media_url exists, else use local preview
  const getPreviewUrl = (name) => {
     return `${process.env.NEXT_PUBLIC_API_BASE_URL || 'https://assessmentenginedev.mediantlabs.com'}/api/media/stream/${name}`;
   
  };
console.log(columnTypes, "columnTypes", option?.column, "column prop:", column, "qtype:", qtype)
console.log("Text input condition:", !(qtype === "Matching" && columnTypes?.[column || option?.column] === "image"))
console.log("File upload condition:", !(qtype === "Matching" && columnTypes?.[column || option?.column] === "text"))
  // Check if this is a matching question with Column A as image type for special layout
  const isMatchingColumnAImage = qtype === "Matching" && columnTypes?.[column || option?.column] === "image";
  
  return (
    <div className={`relative flex flex-col md:flex-row md:items-center space-y-3 md:space-y-0 ${isMatchingColumnAImage ? 'md:space-x-2' : 'md:space-x-4'}`}>
      {/* Mobile: Row 1, Desktop: Left side - Checkbox and Text input */}
        {!(qtype === "Matching" && columnTypes?.[column || option?.column] === "image") && renderCheckbox()}
        {!(qtype === "Matching" && columnTypes?.[column || option?.column] === "image") && <div className={`flex items-center space-x-2 md:space-x-4 flex-1 min-w-0 '}`}>
          {/* Checkbox/Checkmark for correct answer selection */}

        {/* Text input for option label with box styling */}
        {/* Show text input if NOT matching, OR if matching and column type is text */}
        
          <div className="flex-1">
            <InputBox
              wrapperClass="w-full"
              className="text-sm text-gray-500 rounded-md border border-gray-300"
              type="text"
              charLimit={qtype === "TrueFalse" ? null : 150}
              placeholder={"Option text"}
              classList="bg-white w-full"
              inputText={option.label || ""}
              onChangeValue={(e) => handleOptionChange(id, "label", e.target.value)}
              isRTL={isRTL}
            />
          </div>
        </div>}

      {/* Mobile: Row 2, Desktop: Right side - File upload, Media Source, and Delete button */}
      {shouldShowDeleteButton &&!(qtype === "Matching" && columnTypes?.[column || option?.column] === "text") &&  (
        <div className={`flex flex-row items-center space-x-2 flex-1 `}>
          {/* File upload, Media Source input, and Delete button */}
          {/* Show file upload if NOT matching, OR if matching and column type is image */}
          
            
              {/* File upload section with box styling */}
              <div className="flex-1 min-w-0">
                <label className={`relative flex items-center w-full h-full mb-2 ${isUploading ? 'cursor-wait opacity-60' : 'cursor-pointer'}`}>
                  <input
                    type="file"
                    id={"trans_mediainput_" + id}
                    name="media"
                    className="sr-only"
                    onChange={handleOptionMediaChange}
                    disabled={isUploading}
                  />
                  <div className="w-full border rounded-lg px-3 py-2 frm_input bg-white flex items-center gap-2 mb-2">
                    {!isUploading && (
                      <span className="block px-3 py-1 bg-gray-200 text-gray-700 rounded-md font-semibold text-sm whitespace-nowrap flex-shrink-0">
                        Choose File
                      </span>
                    )}
                    <span className={`text-gray-700 text-sm flex-1 min-w-0 ${isUploading ? 'flex items-center' : 'truncate'}`}>
                      {isUploading ? (
                        <div className="flex items-center text-blue-600 whitespace-nowrap">
                          <i className="fas fa-spinner fa-spin mr-2"></i>
                          <span className="text-sm">Uploading...</span>
                        </div>
                      ) : (
                        option.media_url
                          ? option.media_url.split('/').pop()
                          : 'No File Chosen'
                      )}
                    </span>
                    {/* Media delete button - only show when media is uploaded and not uploading */}
                    {option.media_url && !isUploading && (
                      <button
                        type="button"
                        title="Delete media"
                        className="text-red-500 hover:text-red-700 transition-colors ml-2 flex-shrink-0 cursor-pointer"
                        onClick={handleMediaDelete}
                      >
                        <i className="fas fa-times text-sm"></i>
                      </button>
                    )}
                  </div>
                </label>
              </div>
              
              {/* Media Source input field with same width */}
              <div className="flex-1 min-w-0">
                <InputBox
                  charLimit={150}
                  wrapperClass="w-full"
                  className="text-sm text-gray-500 rounded-md border border-gray-300 cursor-pointer "
                  type="text"
                  placeholder="Media Source"
                  classList="bg-white w-full cursor-pointer"
                  inputText={option.media_source || ""}
                  onChangeValue={(e) => handleOptionChange(id, "media_source", e.target.value)}
                  isRTL={isRTL}
                />
              </div>
        </div>
      )}

      {/* Delete button - Show for all question types except TrueFalse and when not from add language question */}
      {shouldShowDeleteButton && !fromAddLanguageQuestion && (
        <div className="flex-shrink-0">
          {renderDeleteButton()}
        </div>
      )}

      {/* Error messages - Fixed positioning to prevent layout disruption */}
      {optionFileError && (
        <div className="absolute top-full left-0 z-50 bg-white border border-red-200 rounded-md shadow-lg p-3 mt-1 w-auto">
          <div className="flex justify-between items-center">
            <div className="text-xs text-red-600 whitespace-nowrap pr-2">
              {optionFileError}
            </div>
            <button
              type="button"
              className="text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0 ml-2"
              onClick={() => {
                setOptionFileError("");
              }}
              title="Close"
            >
              <i className="fas fa-times text-sm"></i>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

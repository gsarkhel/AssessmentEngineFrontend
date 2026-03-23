"use client";
import React, { useRef, useState, useEffect } from "react";

export default function InputBox({
  labelText,
  type,
  placeholder,
  inputText = "",
  onChangeValue,
  classList = "",
  name,
  multiline,
  noOfLines = 4,
  deleteMedia,
  disabled = false,
  wrapperClass = "",
  hasError = false,
  errorText = "",
  needValue = false,
  mandatory = false,
  min,
  maxValue,
  charLimit,
  isRTL = false,
  autoComplete,
  noValidate = false
}) {
  const [mediaSelected, setMediaSelected] = useState(false);
  const [fileName, setFileName] = useState("");
  const [charLimitExceeded, setCharLimitExceeded] = useState(false);
  const fileInputRef = useRef(null);

  // Track when character limit is exceeded
  useEffect(() => {
    console.log("inputText", inputText);
    if (charLimit && inputText && inputText.length > charLimit) {
      setCharLimitExceeded(true);
    } else {
      setCharLimitExceeded(false);
    }
  }, [charLimit, inputText]);

  const handleFileDelete = () => {
    setMediaSelected(false);
    setFileName("");
    if (fileInputRef.current) {
      fileInputRef.current.value = null; // Clear file input
    }
    onChangeValue(null); // Notify parent
    deleteMedia?.(); // Optional chaining in case it's not passed
  };

  const handleChange = (e) => {
    if (type === "file" && e.target.files?.length > 0) {
      setMediaSelected(true);
      setFileName(e.target.files[0].name);
      onChangeValue(e); // For file, pass the event
    } else if (type === "number") {
      // For number inputs, prevent negative values
      const rawValue = e.target.value;
      
      // Allow empty string
      if (rawValue === '' || rawValue === null || rawValue === undefined) {
        onChangeValue('');
        return;
      }
      
      // Remove any non-numeric characters
      const numericString = rawValue.toString().replace(/[^0-9]/g, '');
      
      // If empty after cleaning, allow it
      if (numericString === '') {
        onChangeValue('');
        return;
      }
      
      // For maxValue validation, check string length first to allow partial input
      // If maxValue is 99 (2 digits), allow up to 2 characters
      if (maxValue) {
        const maxDigits = maxValue.toString().length;
        if (numericString.length > maxDigits) {
          // Truncate to maxDigits instead of setting to maxValue
          const truncated = numericString.substring(0, maxDigits);
          const truncatedNum = parseInt(truncated) || 0;
          if (truncatedNum > maxValue) {
            // If truncated value still exceeds maxValue, don't update
            return;
          }
          onChangeValue(truncated);
          return;
        }
        
        // Check if numeric value exceeds maxValue
        const numValue = parseInt(numericString) || 0;
        if (numValue < 0) {
          return; // Don't update if negative
        }
        if (numValue > maxValue) {
          // Don't update if exceeding maxValue (don't auto-set to maxValue)
          return;
        }
      } else {
        // No maxValue, just check for negative
        const numValue = parseFloat(numericString);
        if (numValue < 0) {
          return; // Don't update if negative
        }
      }
      
      onChangeValue(numericString); // Pass the cleaned numeric string
    } else {
      // For text inputs, check character limit
      const newValue = e.target.value;
      if (charLimit && newValue.length > charLimit) {
        
        return; // Don't update if exceeding character limit
      }
      
      // For date, text, and other input types, always pass the value
      if (type === "date" || needValue) {
        onChangeValue(newValue);
      } else {
        onChangeValue(e); // For backward compatibility with other components
      }
    }
  };

  const handleTextareaChange = (e) => {
    const newValue = e.target.value;
    if (charLimit && newValue.length > charLimit) {
      return; // Don't update if exceeding character limit
    }
    onChangeValue(newValue);
  };

  const handleWheel = (e) => {
    // Prevent scroll from changing number input value
    if (type === "number") {
      e.target.blur();
    }
  };

  return (
    <div className={`${wrapperClass} `}>
      <label className={`block font-medium frm_label ${isRTL ? "text-right" : ""}`}>{labelText} {mandatory && <span className="text-red-500">*</span>}</label>
      <div className={`flex items-center gap-2 ${isRTL && type === "file" ? "flex-row-reverse" : ""} ${type === "file" ? "file-input-wrapper" : ""}`}>
        {multiline ? (
          <textarea
            rows={noOfLines}
            className={`w-full px-3 py-2 frm_input ${classList} ${hasError ? "border-red-500" : ""}`}
            value={inputText || ""}
            onChange={handleTextareaChange}
            placeholder={placeholder}
            aria-invalid={hasError}
            maxLength={charLimit || undefined}
            style={{
              direction: isRTL ? "rtl" : "ltr",
              textAlign: isRTL ? "right" : "left"
            }}
          />
        ) : (
          <>
            <input
              ref={type === "file" ? fileInputRef : null}
              type={type}
              name={name}
              value={type !== "file" ? (inputText || "") : undefined}
              disabled={disabled}
              className={`w-full px-3 ${type !== "file" ? "h-[38px]" : "py-2"} bg-white frm_input ${classList} ${hasError ? "border-red-500" : ""} ${type === "file" ? "file-input-custom" : ""}`}
              placeholder={placeholder}
              onChange={handleChange}
              onWheel={handleWheel}
              aria-invalid={hasError}
              min={type === "number" || type === "date" ? min : undefined}
              maxLength={charLimit || undefined}
              autoComplete={autoComplete}
              noValidate={noValidate}
              style={{
                color: (type !== "file" && inputText) ? "#000000" : undefined,
                direction: isRTL && type !== "file" ? "rtl" : "ltr",
                textAlign: isRTL && type !== "file" ? "right" : "left",
                cursor: type === "file" ? "pointer" : undefined,
                // placeholder color is handled below
                ...((type !== "file" && !inputText) ? { } : {})
              }}
              // Custom placeholder color using inline style for cross-browser support
              // We'll use a global CSS rule below for placeholder color
            />
            <style jsx global>{`
              input::placeholder {
                color: #6f6f6f !important;
                opacity: 1;
              }
              /* Hide number input arrows */
              input[type="number"]::-webkit-inner-spin-button,
              input[type="number"]::-webkit-outer-spin-button {
                -webkit-appearance: none;
                margin: 0;
              }
              input[type="number"] {
                -moz-appearance: textfield;
              }
              /* Safari file input fix - ensure proper display */
              input[type="file"].file-input-custom {
                color: #000000;
                cursor: pointer !important;
              }
              input[type="file"].file-input-custom::-webkit-file-upload-button {
                margin-right: 10px;
                padding: 6px 12px;
                cursor: pointer !important;
                -webkit-appearance: button;
              }
              /* Firefox file input button */
              input[type="file"].file-input-custom::file-selector-button {
                margin-right: 10px;
                padding: 6px 12px;
                cursor: pointer !important;
              }
              /* RTL support for file input */
              [dir="rtl"] input[type="file"].file-input-custom::-webkit-file-upload-button {
                margin-right: 0;
                margin-left: 10px;
                cursor: pointer !important;
                -webkit-appearance: button;
              }
              [dir="rtl"] input[type="file"].file-input-custom::file-selector-button {
                margin-right: 0;
                margin-left: 10px;
                cursor: pointer !important;
              }
              /* Ensure delete button and all its children have pointer cursor */
              .file-delete-button,
              button.file-delete-button,
              button[title="Delete"],
              .file-delete-button *,
              button.file-delete-button *,
              button[title="Delete"] * {
                cursor: pointer !important;
              }
              /* Force cursor on file input button with all possible selectors */
              input[type="file"]::-webkit-file-upload-button,
              input[type="file"]::file-selector-button,
              input.file-input-custom::-webkit-file-upload-button,
              input.file-input-custom::file-selector-button {
                cursor: pointer !important;
              }
              /* Ensure entire file input area shows pointer */
              input[type="file"],
              input[type="file"].file-input-custom {
                cursor: pointer !important;
              }
              /* File input wrapper - ensure all interactive elements have pointer */
              .file-input-wrapper input[type="file"],
              .file-input-wrapper input[type="file"]::-webkit-file-upload-button,
              .file-input-wrapper input[type="file"]::file-selector-button,
              .file-input-wrapper .file-delete-button,
              .file-input-wrapper button.file-delete-button {
                cursor: pointer !important;
              }
            `}</style>
          </>
        )}

        {type === "file" && mediaSelected && (
          <button 
            type="button"
            title="Delete" 
            className="text-red-600 px-3 py-2 flex-shrink-0 file-delete-button" 
            onClick={handleFileDelete}
            style={{ cursor: 'pointer' }}
          >
            <i className="fas fa-trash-alt" style={{ cursor: 'pointer' }}></i>
          </button>
        )}
      </div>

      {/* 👇 File name display */}
      {type === "file" && fileName && (
        <div className={`text-xs text-gray-500 mt-1 ${isRTL ? "text-right" : ""}`}>{fileName}</div>
      )}

      {/* 👇 Error display */}
      {hasError && errorText && (
        <div className={`text-xs text-red-600 mt-1 ${isRTL ? "text-right" : ""}`}>{errorText}</div>
      )}

      {charLimit && (
        <div className={`text-xs mt-1 ${isRTL ? "text-right" : ""}`}>
          <div className={inputText?.length > charLimit ? "text-red-500" : "text-gray-500"}>
            {inputText?.length || 0}/{charLimit} characters
          </div>
          {charLimitExceeded && (
            <div className="text-red-500 mt-1">
              ⚠️ Character limit exceeded by {inputText?.length - charLimit} characters
            </div>
          )}
        </div>
      )}
    </div>
  );
}

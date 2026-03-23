"use client";

import React, { useMemo, useCallback, useState, useEffect, useRef } from "react";
import { CKEditor } from "@ckeditor/ckeditor5-react";
import ClassicEditor from "@ckeditor/ckeditor5-build-classic";
import './ProjectStyle.css';
// Fix for CKEditor 5 v42+ (nightly) compatibility: 
// The default export for the build has changed in v42+ (nightly). 
// Instead of importing ClassicEditor directly, use .default if available.
const EditorBuild = ClassicEditor?.default || ClassicEditor;

const CkEditorWrapper = ({ submitClick, value, onChange, multiline, isRTL = false, maxLength = 500, onOverLimitChange }) => {
   const [charCount, setCharCount] = useState(0);
   const [editorData, setEditorData] = useState(value || "");
   const editorRef = useRef(null);
   const isInternalUpdateRef = useRef(false);
   const isEmpty = submitClick && (!value || value.replace(/<[^>]*>/g, "").trim().length === 0);
   const isOverLimit = charCount > maxLength;
   const isNearLimit = charCount > maxLength * 0.9; // Warning at 90% of limit
  
  // Memoize the config to prevent unnecessary re-renders
  const editorConfig = useMemo(() => ({
    toolbar: ['bold', 'italic', 'link', 'bulletedList', 'numberedList'],
    language: isRTL ? 'ar' : 'en',
    direction: isRTL ? 'rtl' : 'ltr',
    list: {
      properties: {
        styles: true,
        startIndex: true,
        reversed: true
      }
    }
  }), [isRTL]);

  // Memoize the onReady callback to prevent re-creation on every render
  const handleReady = useCallback((editor) => {
    editor.editing.view.change((writer) => {
      writer.setStyle(
        'min-height',
        '150px', // Adjust this as needed (150px ≈ 5 lines)
        editor.editing.view.document.getRoot()
      );
      
      // Set RTL direction for the editor content
      if (isRTL) {
        writer.setStyle(
          'direction',
          'rtl',
          editor.editing.view.document.getRoot()
        );
        writer.setStyle(
          'text-align',
          'right',
          editor.editing.view.document.getRoot()
        );
      }
    });
  }, [isRTL]);

  // Update editorData when value changes from parent (only if not an internal update)
  useEffect(() => {
    if (!isInternalUpdateRef.current && value !== editorData) {
      setEditorData(value || "");
    }
    isInternalUpdateRef.current = false;
  }, [value]);

  // Track previous over-limit status to avoid unnecessary callbacks
  const prevOverLimitRef = useRef(false);
  const onOverLimitChangeRef = useRef(onOverLimitChange);

  // Update ref when callback changes
  useEffect(() => {
    onOverLimitChangeRef.current = onOverLimitChange;
  }, [onOverLimitChange]);

  // Update character count based on editorData
  useEffect(() => {
    if (editorData) {
      const plainText = editorData.replace(/<[^>]*>/g, "").trim();
      const newCharCount = plainText.length;
      setCharCount(newCharCount);
      
      // Notify parent only if over limit status actually changed
      const isOverLimitNow = newCharCount > maxLength;
      if (onOverLimitChangeRef.current && prevOverLimitRef.current !== isOverLimitNow) {
        prevOverLimitRef.current = isOverLimitNow;
        onOverLimitChangeRef.current(isOverLimitNow);
      }
    } else {
      setCharCount(0);
      // Notify parent only if over limit status actually changed
      if (onOverLimitChangeRef.current && prevOverLimitRef.current !== false) {
        prevOverLimitRef.current = false;
        onOverLimitChangeRef.current(false);
      }
    }
  }, [editorData, maxLength]); // Removed onOverLimitChange from dependencies

  // Memoize the onChange callback to prevent re-creation on every render
  const handleChange = useCallback((event, editor) => {
    // Store editor instance
    editorRef.current = editor;
    
    const data = editor.getData();
    const plainText = data.replace(/<[^>]*>/g, "").trim();
    const plainTextLength = plainText.length;
    
    // ALWAYS update editorData state to keep editor content in sync
    // This prevents the editor from resetting when content exceeds limit
    isInternalUpdateRef.current = true;
    setEditorData(data);
    
    // ALWAYS update character count to show the ACTUAL count in the editor
    // This ensures the count updates correctly even when pasting text that exceeds the limit
    setCharCount(plainTextLength);
    
    // ALWAYS call onChange to keep parent state in sync with actual editor content
    // This ensures parent always has the actual content for validation
    // The parent component will handle validation and prevent submission if over limit
    onChange(data);
  }, [onChange]);
  
  return (
    <div className="my-4">
       <div className={`${isEmpty ? "border border-red-500 rounded" : ""} ${isOverLimit ? "border border-red-500 rounded" : ""}`}>
      <CKEditor
        editor={ClassicEditor}
        data={editorData}
        config={editorConfig}
        onReady={handleReady}
        onChange={handleChange}
      />
      </div>
      
      {/* Character counter */}
      <div className="flex justify-between items-center mt-2">
        <div>
          {isEmpty && (
            <p className="text-red-500 text-sm">This field is required.</p>
          )}
          {isOverLimit && (
            <p className="text-red-500 text-sm">Character limit exceeded. Please reduce content.</p>
          )}
        </div>
        
        <div className={`text-sm ${isOverLimit ? 'text-red-500' : isNearLimit ? 'text-yellow-600' : 'text-gray-500'}`}>
          {charCount}/{maxLength}
        </div>
      </div>
    </div>
  );
};

export default CkEditorWrapper;

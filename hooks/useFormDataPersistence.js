import { useEffect, useCallback, useRef } from 'react';
import formDataPersistence from '@/utils/formDataPersistence';

/**
 * Custom hook for automatic form data persistence
 * Automatically saves form data when user leaves screen and restores it when they return
 * 
 * @param {string} formId - Unique identifier for the form
 * @param {Object} formData - Current form data
 * @param {Function} onDataRestored - Callback when data is restored
 * @param {Object} options - Configuration options
 * @returns {Object} - Persistence utilities
 */
export const useFormDataPersistence = (formId, formData, onDataRestored, options = {}) => {
  const {
    autoSave = true,
    saveInterval = 30000, // 30 seconds
    enableRestore = true,
    enableLogging = true
  } = options;

  const saveTimeoutRef = useRef(null);
  const isInitializedRef = useRef(false);
  const lastSavedDataRef = useRef(null);

  /**
   * Save current form data
   */
  const saveFormData = useCallback(() => {
    if (!formData || !formId) return;

    try {
      // Only save if data has changed
      const currentDataString = JSON.stringify(formData);
      if (lastSavedDataRef.current === currentDataString) {
        return; // No changes to save
      }

      formDataPersistence.saveFormData(formId, formData);
      lastSavedDataRef.current = currentDataString;
      
      if (enableLogging) {
        console.log(`💾 Form data auto-saved for ${formId}`);
      }
    } catch (error) {
      if (enableLogging) {
        console.warn('Failed to auto-save form data:', error);
      }
    }
  }, [formData, formId, enableLogging]);

  /**
   * Restore saved form data
   */
  const restoreFormData = useCallback(() => {
    if (!enableRestore || !formId) return null;

    try {
      const savedData = formDataPersistence.getFormData(formId);
      if (savedData && onDataRestored) {
        onDataRestored(savedData);
        if (enableLogging) {
          console.log(`📥 Form data restored for ${formId}`);
        }
        return savedData;
      }
      return null;
    } catch (error) {
      if (enableLogging) {
        console.warn('Failed to restore form data:', error);
      }
      return null;
    }
  }, [formId, onDataRestored, enableRestore, enableLogging]);

  /**
   * Clear saved form data
   */
  const clearSavedData = useCallback(() => {
    try {
      formDataPersistence.clearFormData(formId);
      lastSavedDataRef.current = null;
      if (enableLogging) {
        console.log(`🗑️ Saved form data cleared for ${formId}`);
      }
    } catch (error) {
      if (enableLogging) {
        console.warn('Failed to clear saved form data:', error);
      }
    }
  }, [formId, enableLogging]);

  /**
   * Force save form data
   */
  const forceSave = useCallback(() => {
    saveFormData();
  }, [saveFormData]);

  /**
   * Get storage statistics
   */
  const getStorageStats = useCallback(() => {
    return formDataPersistence.getStorageStats();
  }, []);

  // Auto-save effect
  useEffect(() => {
    if (!autoSave || !formId || !formData) return;

    // Clear existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Set new timeout for auto-save
    saveTimeoutRef.current = setTimeout(() => {
      saveFormData();
    }, saveInterval);

    // Cleanup timeout on unmount or dependency change
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [formData, formId, autoSave, saveInterval, saveFormData]);

  // Register form for global persistence handling
  useEffect(() => {
    if (!formId) return;

    // Register this form with the persistence manager
    formDataPersistence.registerForm(formId, saveFormData);

    // Cleanup on unmount
    return () => {
      formDataPersistence.unregisterForm(formId);
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [formId, saveFormData]);

  // Restore data on mount (only once) - but only if not creating new items
  useEffect(() => {
    if (!isInitializedRef.current && enableRestore) {
      isInitializedRef.current = true;
      // Only restore data if we're not in create mode
      // Check if formId contains 'create' to determine if this is a new item
      if (!formId.includes('create')) {
        restoreFormData();
      } else {
        // Clear any existing saved data for create forms
        clearSavedData();
      }
    }
  }, [enableRestore, restoreFormData, formId, clearSavedData]);

  // Save data on beforeunload
  useEffect(() => {
    if (!formId) return;

    const handleBeforeUnload = () => {
      saveFormData();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', handleBeforeUnload);
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', handleBeforeUnload);
      }
    };
  }, [formId, saveFormData]);

  return {
    saveFormData,
    restoreFormData,
    clearSavedData,
    forceSave,
    getStorageStats,
    isInitialized: isInitializedRef.current
  };
};

export default useFormDataPersistence;

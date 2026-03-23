/**
 * Form Data Persistence Utility
 * Automatically saves form data to localStorage when user leaves screen
 * and restores it when they return, preventing data loss during long sessions
 */

class FormDataPersistence {
  constructor() {
    this.storageKey = 'form_data_backup';
    this.maxStorageSize = 5 * 1024 * 1024; // 5MB limit
    this.cleanupInterval = 24 * 60 * 60 * 1000; // 24 hours
    this.init();
  }

  init() {
    // Clean up old data on initialization
    this.cleanupOldData();
    
    // Set up visibility change handler
    if (typeof window !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange.bind(this));
      window.addEventListener('beforeunload', this.handleBeforeUnload.bind(this));
    }
  }

  /**
   * Save form data to localStorage
   * @param {string} formId - Unique identifier for the form
   * @param {Object} formData - Form data to save
   */
  saveFormData(formId, formData) {
    try {
      if (typeof window === 'undefined') return;

      const dataToSave = {
        formId,
        formData,
        timestamp: Date.now(),
        url: window.location.pathname
      };

      const serializedData = JSON.stringify(dataToSave);
      
      // Check storage size limit
      if (serializedData.length > this.maxStorageSize) {
        console.warn('Form data too large to save, skipping...');
        return;
      }

      // Get existing data
      const existingData = this.getAllFormData();
      
      // Update with new data
      existingData[formId] = dataToSave;
      
      // Save to localStorage
      localStorage.setItem(this.storageKey, JSON.stringify(existingData));
      
      console.log(`✅ Form data saved for ${formId}`);
    } catch (error) {
      console.warn('Failed to save form data:', error);
    }
  }

  /**
   * Retrieve saved form data
   * @param {string} formId - Form identifier
   * @returns {Object|null} - Saved form data or null
   */
  getFormData(formId) {
    try {
      if (typeof window === 'undefined') return null;

      const allData = this.getAllFormData();
      const savedData = allData[formId];

      if (!savedData) return null;

      // Check if data is not too old (24 hours)
      const maxAge = 24 * 60 * 60 * 1000; // 24 hours
      if (Date.now() - savedData.timestamp > maxAge) {
        this.clearFormData(formId);
        return null;
      }

      return savedData.formData;
    } catch (error) {
      console.warn('Failed to retrieve form data:', error);
      return null;
    }
  }

  /**
   * Clear saved form data
   * @param {string} formId - Form identifier
   */
  clearFormData(formId) {
    try {
      if (typeof window === 'undefined') return;

      const allData = this.getAllFormData();
      delete allData[formId];
      
      localStorage.setItem(this.storageKey, JSON.stringify(allData));
      console.log(`🗑️ Form data cleared for ${formId}`);
    } catch (error) {
      console.warn('Failed to clear form data:', error);
    }
  }

  /**
   * Get all saved form data
   * @returns {Object} - All saved form data
   */
  getAllFormData() {
    try {
      if (typeof window === 'undefined') return {};

      const data = localStorage.getItem(this.storageKey);
      return data ? JSON.parse(data) : {};
    } catch (error) {
      console.warn('Failed to get all form data:', error);
      return {};
    }
  }

  /**
   * Handle visibility change - save data when tab becomes hidden
   */
  handleVisibilityChange() {
    if (document.hidden) {
      // Tab became hidden - trigger save for all active forms
      this.saveAllActiveForms();
    }
  }

  /**
   * Handle before unload - save data when page is about to close
   */
  handleBeforeUnload() {
    this.saveAllActiveForms();
  }

  /**
   * Save all active forms (to be implemented by components)
   */
  saveAllActiveForms() {
    // This will be called by components that register themselves
    if (this.activeForms) {
      Object.values(this.activeForms).forEach(saveFunction => {
        try {
          saveFunction();
        } catch (error) {
          console.warn('Failed to save form data:', error);
        }
      });
    }
  }

  /**
   * Register a form for automatic saving
   * @param {string} formId - Form identifier
   * @param {Function} saveFunction - Function to call when saving
   */
  registerForm(formId, saveFunction) {
    if (!this.activeForms) {
      this.activeForms = {};
    }
    this.activeForms[formId] = saveFunction;
  }

  /**
   * Unregister a form
   * @param {string} formId - Form identifier
   */
  unregisterForm(formId) {
    if (this.activeForms) {
      delete this.activeForms[formId];
    }
  }

  /**
   * Clean up old data
   */
  cleanupOldData() {
    try {
      if (typeof window === 'undefined') return;

      const allData = this.getAllFormData();
      const maxAge = 24 * 60 * 60 * 1000; // 24 hours
      const now = Date.now();
      
      let cleaned = 0;
      Object.keys(allData).forEach(formId => {
        if (now - allData[formId].timestamp > maxAge) {
          delete allData[formId];
          cleaned++;
        }
      });

      if (cleaned > 0) {
        localStorage.setItem(this.storageKey, JSON.stringify(allData));
        console.log(`🧹 Cleaned up ${cleaned} expired form data entries`);
      }
    } catch (error) {
      console.warn('Failed to cleanup old data:', error);
    }
  }

  /**
   * Get storage usage information
   * @returns {Object} - Storage usage stats
   */
  getStorageStats() {
    try {
      if (typeof window === 'undefined') return {};

      const allData = this.getAllFormData();
      const totalSize = JSON.stringify(allData).length;
      const formCount = Object.keys(allData).length;
      
      return {
        totalSize,
        formCount,
        maxSize: this.maxStorageSize,
        usagePercent: (totalSize / this.maxStorageSize) * 100
      };
    } catch (error) {
      console.warn('Failed to get storage stats:', error);
      return {};
    }
  }
}

// Create singleton instance
const formDataPersistence = new FormDataPersistence();

export default formDataPersistence;

import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  selectedTasks: [],
  ojtFormData: {
    OJTTaskData: {
      language: "en",
      title: "",
      tags: "",
      description: "test",
      translated: []
    },
    editorData: "",
    timestamp: null,
    isDirty: false // Track if data has been modified
  }
};

const Taskslice = createSlice({
  name: "task",
  initialState,
  reducers: {
    setTasksInStore: (state, action) => {
      state.selectedTasks = action.payload;
      // console.log(state.selectedTasks)
    },
    setOJTFormData: (state, action) => {
      console.log("OJTFormData set in store", action.payload);
      state.ojtFormData = {
        ...action.payload,
        timestamp: Date.now(),
        isDirty: true
      };
    },
    updateOJTFormData: (state, action) => {
      // Update specific fields without replacing entire object
      const { field, value } = action.payload;
      if (field === 'OJTTaskData') {
        state.ojtFormData.OJTTaskData = {
          ...state.ojtFormData.OJTTaskData,
          ...value
        };
      } else if (field === 'editorData') {
        state.ojtFormData.editorData = value;
      }
      state.ojtFormData.timestamp = Date.now();
      state.ojtFormData.isDirty = true;
    },
    clearOJTFormData: (state) => {
      // Only clear if we're not in the middle of editing
      // This prevents accidental data loss during navigation
      if (state.ojtFormData.timestamp) {
        state.ojtFormData = {
          OJTTaskData: {
            language: "en",
            title: "",
            tags: "",
            description: "test",
            translated: []
          },
          editorData: "",
          timestamp: null,
          isDirty: false
        } 
      }
    },
    deleteOJTFormData: (state) => {
      console.log("deleteOJTFormData");
      // Delete OJT data after successful save
      state.ojtFormData = {
        OJTTaskData: {
          language: "en",
          title: "",
          tags: "",
          description: "test",
          translated: []
        },
        editorData: "",
        timestamp: null,
        isDirty: false
      };
    },
    updateOJTTranslatedData: (state, action) => {
      const { index, data } = action.payload;
      if (state.ojtFormData.OJTTaskData.translated && 
          index >= 0 && 
          index < state.ojtFormData.OJTTaskData.translated.length) {
        state.ojtFormData.OJTTaskData.translated[index] = {
          ...state.ojtFormData.OJTTaskData.translated[index],
          ...data
        };
        state.ojtFormData.timestamp = Date.now();
        state.ojtFormData.isDirty = true;
        console.log('OJT Translated data updated in store:', state.ojtFormData.OJTTaskData.translated);
      }
    },
    addOJTTranslatedLanguage: (state, action) => {
      const newLanguageData = action.payload;
      if (!state.ojtFormData.OJTTaskData.translated) {
        state.ojtFormData.OJTTaskData.translated = [];
      }
      
      const alreadyExists = state.ojtFormData.OJTTaskData.translated.some(
        (item) => item.language === newLanguageData.language
      );

      if (!alreadyExists) {
        state.ojtFormData.OJTTaskData.translated.push(newLanguageData);
        state.ojtFormData.timestamp = Date.now();
        state.ojtFormData.isDirty = true;
      }
    },
    removeOJTTranslatedLanguage: (state, action) => {
      const { language } = action.payload;
      if (state.ojtFormData.OJTTaskData.translated) {
        state.ojtFormData.OJTTaskData.translated = state.ojtFormData.OJTTaskData.translated.filter(
          (item) => item.language !== language
        );
        state.ojtFormData.timestamp = Date.now();
        state.ojtFormData.isDirty = true;
      }
    }
  },
});

export const { 
  setTasksInStore, 
  setOJTFormData, 
  updateOJTFormData,
  clearOJTFormData, 
  deleteOJTFormData,
  updateOJTTranslatedData,
  addOJTTranslatedLanguage,
  removeOJTTranslatedLanguage
} = Taskslice.actions;
export default Taskslice.reducer;

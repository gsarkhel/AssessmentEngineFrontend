import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  backnavigation: {
    isBackEnable: false,
    label: "",
    navigationPath: "",
  },
  loader: false,
  languages: [],
  users: [],
};

const globalSlice = createSlice({
  name: "global",
  initialState,
  reducers: {
    setBackNavigation: (state, action) => {
      state.backnavigation = {
        isBackEnable: action.payload?.isBackEnable,
        label: action.payload?.label,
        navigationPath: action.payload?.navigationPath || "",
      };
    },
    showLoader: (state) => {
      state.loader = true;
    },
    hideLoader: (state) => {
      state.loader = false;
    },
    setLanguages: (state, action) => {
      state.languages = action.payload;
    },
    setUsers: (state, action) => {
      state.users = action.payload;
    },
    clearAllState: (state) => {
      // Reset all state to initial values
      state.backnavigation = {
        isBackEnable: false,
        label: "",
        navigationPath: "",
      };
      state.loader = false;
      state.languages = [];
      state.users = [];
    },
  },
});

export const { setBackNavigation, showLoader, hideLoader, setLanguages, setUsers, clearAllState } = globalSlice.actions;
export default globalSlice.reducer;

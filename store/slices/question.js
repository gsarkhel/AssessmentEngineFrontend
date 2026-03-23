import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  selectedQuestions: [],
  selectedQuestionsForBank: [],
};

const questionSlice = createSlice({
  name: "question",
  initialState,
  reducers: {
    setQuestionsInStore: (state, action) => {
      state.selectedQuestions = action.payload;
    },
    setQuestionsInStoreForbank: (state, action) => {
      if (action.payload?.modify) {
        state.selectedQuestionsForBank = action.payload.banks;
        return;
      }
      // Only add unique questions by id
      const newQuestions = Array.isArray(action.payload) ? action.payload : [action.payload];
      const combined = [...state.selectedQuestionsForBank, ...newQuestions];
      const unique = combined.filter((q, idx, arr) =>
        arr.findIndex(item => item.id === q.id) === idx
      );
      state.selectedQuestionsForBank = unique;
    },
    resetQuestionsInStoreForbank: (state, action) => {
      state.selectedQuestionsForBank = [];
    },
  },
});

export const { setQuestionsInStore, setQuestionsInStoreForbank, resetQuestionsInStoreForbank } = questionSlice.actions;
export default questionSlice.reducer;

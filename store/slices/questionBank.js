import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  selectedQuestionBanks: [],
  bankData: null,
  assessmentForm: {},
};
// export const setAssessmentForm = (payload) => (state) => {
//   // Log the payload and the current assessmentForm for debugging
//   console.log(payload, "payload", state);

//   // Merge the payload into the current assessmentForm
//   state.assessmentForm = { ...state?.assessmentForm, ...payload };
// };

// export const resetAssessmentForm = (state) => {
//   state.selectedQuestionBanks = [];
//   state.bankData = null;
//   state.assessmentForm = {};
// };

const questionBanksSlice = createSlice({
  name: "questionBanks",
  initialState,
  reducers: {
    setQuestionBanksInStore: (state, action) => {
      console.log("Redux setQuestionBanksInStore action:", action);
      console.log("Payload being stored:", action.payload);
      console.log("Languages in payload:", action.payload?.map(bank => ({ 
        id: bank.id, 
        name: bank.name, 
        languages: bank.languages,
        languagesType: typeof bank.languages,
        languagesIsArray: Array.isArray(bank.languages),
        languagesLength: bank.languages?.length || 0
      })));

      // Ensure languages and question_ids are preserved
      const payloadWithLanguages = action.payload?.map(bank => ({
        ...bank,
        languages: bank.languages || [],
        question_ids: bank.question_ids || [] // Preserve question_ids array
      }));

      console.log("Payload with languages and question_ids preserved:", payloadWithLanguages);
      state.selectedQuestionBanks = payloadWithLanguages;
    },
    setAssessmentFormInStore: (state, action) => {
      console.log(action);
      state.assessmentForm = { ...state?.assessmentForm, ...action.payload };
    },
    resetAssessmentForm: (state) => {
      state.selectedQuestionBanks = [];
      state.bankData = null;
      state.assessmentForm = {};
    },
    setBankData: (state, action) => {
      state.bankData = action.payload;
    },
  },
});

export const { setQuestionBanksInStore, setBankData, setAssessmentFormInStore, resetAssessmentForm } = questionBanksSlice.actions;
export default questionBanksSlice.reducer;

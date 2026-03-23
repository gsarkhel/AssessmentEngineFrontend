import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  selectedTaskLists: [],
  selectedTaskListDetails: {},
  tempOJTTaskList: null,
};

const TaskListslice = createSlice({
  name: "TaskList",
  initialState,
  reducers: {
    setTaskListsInStore: (state, action) => {
      state.selectedTaskLists = action.payload;
      console.log(state.selectedTaskLists)
    },
    setTaskListDetailsInStore: (state, action) => {
      state.selectedTaskListDetails = action.payload;
      console.log("Task List Details:", state.selectedTaskListDetails);
    },
    setTempOJTTaskList: (state, action) => {
      state.tempOJTTaskList = action.payload;
      console.log("Temp OJT Task List:", state.tempOJTTaskList);
    },
    clearTempOJTTaskList: (state) => {
      state.tempOJTTaskList = null;
      console.log("Temp OJT Task List cleared");
    },
  },
});

export const { 
  setTaskListsInStore, 
  setTaskListDetailsInStore, 
  setTempOJTTaskList, 
  clearTempOJTTaskList 
} = TaskListslice.actions;
export default TaskListslice.reducer;

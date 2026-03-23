import { configureStore } from "@reduxjs/toolkit";
import storage from "redux-persist/lib/storage"; // defaults to localStorage
import { persistReducer, persistStore, createTransform } from "redux-persist";
import { combineReducers } from "redux";

import globalReducer from "@/store/slices/global";
import questionReducer from "@/store/slices/question";
import taskReducer from "@/store/slices/task";
import taskListReducer from "@/store/slices/taskList";
import questionBank from "@/store/slices/questionBank";
import { FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER } from "redux-persist";

// Transform to exclude users array from persistence to prevent QuotaExceededError
const globalTransform = createTransform(
  // Transform state on its way to being serialized and persisted
  (inboundState, key) => {
    if (key === 'global' && inboundState) {
      // Exclude users array from persisted state
      const { users, ...stateToPersist } = inboundState;
      return stateToPersist;
    }
    return inboundState;
  },
  // Transform state being rehydrated
  (outboundState, key) => {
    if (key === 'global' && outboundState) {
      // Ensure users array is initialized as empty on rehydrate
      return {
        ...outboundState,
        users: [],
      };
    }
    return outboundState;
  },
  { whitelist: ['global'] } // Only apply this transform to global reducer
);

const persistConfig = {
  key: "root",
  storage,
  transforms: [globalTransform], // Apply transform to exclude users from persistence
};

const rootReducer = combineReducers({
  global: globalReducer,
  question: questionReducer,
  task: taskReducer,
  taskList: taskListReducer,
  questionBank: questionBank,
});

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
});

export const persistor = persistStore(store);

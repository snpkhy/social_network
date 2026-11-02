import { configureStore } from "@reduxjs/toolkit";

import chatsReducer from "./chatsSlice";
import pinnedReducer from "./pinnedSlice";
import selectionReducer from "./selectionSlice";
import settingsReducer from "./settingsSlice";
import sidebarReducer from "./sidebarSlice";

// Один store на застосунок (на вкладку): створює його сам застосунок, бо на
// сервері Next.js модульний синглтон спільний для всіх запитів.
export const makeStore = () =>
  configureStore({
    reducer: {
      chats: chatsReducer,
      settings: settingsReducer,
      selection: selectionReducer,
      sidebar: sidebarReducer,
      pinned: pinnedReducer,
    },
  });

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];

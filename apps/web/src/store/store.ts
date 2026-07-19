import { configureStore } from '@reduxjs/toolkit';
import chatsReducer from './chatsSlice';
import settingsReducer from './settingsSlice';
import selectionReducer from './selectionSlice';
import sidebarReducer from './sidebarSlice';
import pinnedReducer from './pinnedSlice';

export const store = configureStore({
    reducer: {
        chats: chatsReducer,
        settings: settingsReducer,
        selection: selectionReducer,
        sidebar: sidebarReducer,
        pinned: pinnedReducer,
    },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

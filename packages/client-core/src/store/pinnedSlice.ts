import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { PinnedMessage } from "../types/chat";

export interface PinnedState {
  pinnedByChatId: Record<string, PinnedMessage[]>;
  activeIndexByChatId: Record<string, number>;
}

const initialState: PinnedState = {
  pinnedByChatId: {},
  activeIndexByChatId: {},
};

const pinnedSlice = createSlice({
  name: "pinned",
  initialState,
  reducers: {
    setPinnedMessages: (
      state,
      action: PayloadAction<{
        chatId: string;
        pinnedMessages: PinnedMessage[];
      }>,
    ) => {
      const { chatId, pinnedMessages } = action.payload;
      state.pinnedByChatId[chatId] = pinnedMessages;
      // Reset active index if out of bounds
      const currentIdx = state.activeIndexByChatId[chatId] || 0;
      if (currentIdx >= pinnedMessages.length) {
        state.activeIndexByChatId[chatId] = 0;
      }
    },
    setActiveIndex: (
      state,
      action: PayloadAction<{ chatId: string; index: number }>,
    ) => {
      const { chatId, index } = action.payload;
      state.activeIndexByChatId[chatId] = index;
    },
    cycleNextPinned: (state, action: PayloadAction<{ chatId: string }>) => {
      const { chatId } = action.payload;
      const pinned = state.pinnedByChatId[chatId] || [];
      if (pinned.length === 0) return;
      const currentIdx = state.activeIndexByChatId[chatId] || 0;
      state.activeIndexByChatId[chatId] = (currentIdx + 1) % pinned.length;
    },
  },
});

export const { setPinnedMessages, setActiveIndex, cycleNextPinned } =
  pinnedSlice.actions;
export default pinnedSlice.reducer;

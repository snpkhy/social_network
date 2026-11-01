import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface ChatState {
  messagesByChatId: Record<string, any[]>;
  loadingStates: Record<string, boolean>;
  replyToByChatId: Record<string, any | null>;
  // Курсор наступної (старшої) сторінки історії; `null` — старіших немає.
  olderCursorByChatId: Record<string, string | null>;
}

const initialState: ChatState = {
  messagesByChatId: {},
  loadingStates: {},
  replyToByChatId: {},
  olderCursorByChatId: {},
};

const compareByCreatedAt = (a: any, b: any) =>
  Date.parse(a.createdAt) - Date.parse(b.createdAt);

// Повідомлення старше за найстаріше завантажене, поки є незавантажені сторінки:
// воно прийде разом зі своєю сторінкою, вставляти його зараз не можна.
const isBeforeLoadedHistory = (state: ChatState, chatId: string, message: any) => {
  const chatMessages = state.messagesByChatId[chatId];
  const oldestLoaded = chatMessages?.[0];
  return Boolean(
    state.olderCursorByChatId[chatId] &&
      oldestLoaded &&
      compareByCreatedAt(message, oldestLoaded) < 0,
  );
};

const chatsSlice = createSlice({
  name: "chats",
  initialState,
  reducers: {
    // Перша (найновіша) сторінка, від старших до новіших.
    setMessages: (
      state,
      action: PayloadAction<{
        chatId: string;
        messages: any[];
        olderCursor?: string | null;
      }>,
    ) => {
      const { chatId, messages, olderCursor = null } = action.payload;
      state.messagesByChatId[chatId] = messages;
      state.olderCursorByChatId[chatId] = olderCursor;
      state.loadingStates[chatId] = false;
    },
    // Старша сторінка, від старших до новіших; дублікати за `id` пропускаються.
    prependMessages: (
      state,
      action: PayloadAction<{
        chatId: string;
        messages: any[];
        olderCursor: string | null;
      }>,
    ) => {
      const { chatId, messages, olderCursor } = action.payload;
      const chatMessages = state.messagesByChatId[chatId] ?? [];
      const loadedIds = new Set(chatMessages.map((m) => m.id));
      state.messagesByChatId[chatId] = [
        ...messages.filter((m) => !loadedIds.has(m.id)),
        ...chatMessages,
      ];
      state.olderCursorByChatId[chatId] = olderCursor;
    },
    setLoading: (
      state,
      action: PayloadAction<{ chatId: string; isLoading: boolean }>,
    ) => {
      state.loadingStates[action.payload.chatId] = action.payload.isLoading;
    },
    setReplyToMessage: (
      state,
      action: PayloadAction<{ chatId: string; message: any | null }>,
    ) => {
      state.replyToByChatId[action.payload.chatId] = action.payload.message;
    },
    clearReplyToMessage: (
      state,
      action: PayloadAction<{ chatId: string }>,
    ) => {
      state.replyToByChatId[action.payload.chatId] = null;
    },
    addMessage: (
      state,
      action: PayloadAction<{ chatId: string; message: any }>,
    ) => {
      const { chatId, message } = action.payload;
      if (!state.messagesByChatId[chatId]) {
        state.messagesByChatId[chatId] = [];
      }

      const chatMessages = state.messagesByChatId[chatId];

      const isRealMessage = !message.id.startsWith("temp-");

      if (isRealMessage) {
        let tempMsgIndex = -1;

        if (message.tempId) {
          tempMsgIndex = chatMessages.findIndex((m) => m.id === message.tempId);
        } else {
          // Fallback for older text messages without tempId
          tempMsgIndex = chatMessages.findIndex(
            (m) =>
              m.id.startsWith("temp-") &&
              ((m.encryptedPayload &&
                m.encryptedPayload === message.encryptedPayload) ||
                (m.text && m.text === message.text)) &&
              m.senderId === message.senderId,
          );
        }

        if (tempMsgIndex !== -1) {
          chatMessages[tempMsgIndex] = message;
          return;
        }
      }

      if (!chatMessages.some((m) => m.id === message.id)) {
        chatMessages.push(message);
      }
    },
    updateMessageReactions: (
      state,
      action: PayloadAction<{
        chatId: string;
        messageId: string;
        reactions: any[];
      }>,
    ) => {
      const { chatId, messageId, reactions } = action.payload;
      const chatMessages = state.messagesByChatId[chatId];
      if (!chatMessages) {
        return;
      }

      const message = chatMessages.find((m) => m.id === messageId);
      if (!message) {
        return;
      }

      message.reactions = reactions;
    },
    upsertMessage: (
      state,
      action: PayloadAction<{
        chatId: string;
        message: any;
      }>,
    ) => {
      const { chatId, message } = action.payload;
      const chatMessages = state.messagesByChatId[chatId];
      if (!chatMessages) {
        return;
      }

      const existingIndex = chatMessages.findIndex((m) => m.id === message.id);
      if (existingIndex === -1) {
        if (!isBeforeLoadedHistory(state, chatId, message)) {
          chatMessages.push(message);
        }
        return;
      }

      chatMessages[existingIndex] = message;
    },
    removeMessage: (
      state,
      action: PayloadAction<{
        chatId: string;
        messageId: string;
      }>,
    ) => {
      const { chatId, messageId } = action.payload;
      const chatMessages = state.messagesByChatId[chatId];
      if (!chatMessages) {
        return;
      }

      state.messagesByChatId[chatId] = chatMessages.filter(
        (message) => message.id !== messageId,
      );
    },
  },
});

export const {
  setMessages,
  setLoading,
  prependMessages,
  setReplyToMessage,
  clearReplyToMessage,
  addMessage,
  updateMessageReactions,
  upsertMessage,
  removeMessage,
} = chatsSlice.actions;
export default chatsSlice.reducer;

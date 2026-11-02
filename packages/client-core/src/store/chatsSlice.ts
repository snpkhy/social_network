import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { Message, MessageReaction } from "../types/chat";

// Повідомлення з сервера, що відповідає на оптимістичне, несе його `tempId`.
type IncomingMessage = Message & { tempId?: string };

// Порядок у історії: лише (createdAt, id).
type HistoryOrderKey = Pick<Message, "id" | "createdAt">;

export interface ChatState {
  messagesByChatId: Record<string, Message[]>;
  loadingStates: Record<string, boolean>;
  replyToByChatId: Record<string, Message | null>;
  // Курсор наступної (старшої) сторінки історії; `null` — старіших немає.
  olderCursorByChatId: Record<string, string | null>;
}

const initialState: ChatState = {
  messagesByChatId: {},
  loadingStates: {},
  replyToByChatId: {},
  olderCursorByChatId: {},
};

// Той самий порядок, що й в API: (createdAt, id).
const compareHistoryOrder = (a: HistoryOrderKey, b: HistoryOrderKey) => {
  const byTime = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  if (byTime !== 0) return byTime;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
};

// Повідомлення старше за найстаріше завантажене, поки є незавантажені сторінки:
// воно прийде разом зі своєю сторінкою, вставляти його зараз не можна.
const isBeforeLoadedHistory = (
  state: ChatState,
  chatId: string,
  message: HistoryOrderKey,
) => {
  const chatMessages = state.messagesByChatId[chatId];
  const oldestLoaded = chatMessages?.[0];
  return Boolean(
    state.olderCursorByChatId[chatId] &&
    oldestLoaded &&
    compareHistoryOrder(message, oldestLoaded) < 0,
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
        messages: Message[];
        olderCursor?: string | null;
      }>,
    ) => {
      const { chatId, messages, olderCursor = null } = action.payload;
      // Повідомлення, що прийшли сокетом або були надіслані (оптимістично),
      // поки сторінка завантажувалась, лишаються після неї.
      const pageIds = new Set(messages.map((m) => m.id));
      const arrivedWhileLoading = (state.messagesByChatId[chatId] ?? []).filter(
        (m) => !pageIds.has(m.id),
      );
      state.messagesByChatId[chatId] = [...messages, ...arrivedWhileLoading];
      state.olderCursorByChatId[chatId] = olderCursor;
      state.loadingStates[chatId] = false;
    },
    // Старша сторінка, від старших до новіших; дублікати за `id` пропускаються.
    prependMessages: (
      state,
      action: PayloadAction<{
        chatId: string;
        messages: Message[];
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
      action: PayloadAction<{ chatId: string; message: Message | null }>,
    ) => {
      state.replyToByChatId[action.payload.chatId] = action.payload.message;
    },
    clearReplyToMessage: (state, action: PayloadAction<{ chatId: string }>) => {
      state.replyToByChatId[action.payload.chatId] = null;
    },
    addMessage: (
      state,
      action: PayloadAction<{ chatId: string; message: IncomingMessage }>,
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
          // Сервер уже повернув це повідомлення (напр. у першій сторінці
          // історії) — прибираємо оптимістичне замість дубля.
          if (chatMessages.some((m) => m.id === message.id)) {
            chatMessages.splice(tempMsgIndex, 1);
          } else {
            chatMessages[tempMsgIndex] = message;
          }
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
        reactions: MessageReaction[];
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
        message: Message;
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

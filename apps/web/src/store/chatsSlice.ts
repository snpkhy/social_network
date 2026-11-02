import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface ChatState {
  messagesByChatId: Record<string, any[]>;
  loadingStates: Record<string, boolean>;
  replyToByChatId: Record<string, any | null>;
  // Курсор наступної (старшої) сторінки історії; `null` — старіших немає.
  olderCursorByChatId: Record<string, string | null>;
  // Курсор новішої сторінки, коли завантажене вікно навколо старого
  // повідомлення (`around`); `null`/немає — завантажено до найновішого.
  newerCursorByChatId: Record<string, string | null>;
  // Живі повідомлення (сокет), новіші за відкрите вікно. Остання новіша
  // сторінка могла бути запитана до них, тож вони доливаються в список,
  // коли вікно доходить до найновішого (курсор стає `null`).
  newerArrivalsByChatId: Record<string, any[]>;
}

const initialState: ChatState = {
  messagesByChatId: {},
  loadingStates: {},
  replyToByChatId: {},
  olderCursorByChatId: {},
  newerCursorByChatId: {},
  newerArrivalsByChatId: {},
};

// Той самий порядок, що й в API: (createdAt, id).
const compareHistoryOrder = (a: any, b: any) => {
  const byTime = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  if (byTime !== 0) return byTime;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
};

// Повідомлення старше за найстаріше завантажене, поки є незавантажені сторінки:
// воно прийде разом зі своєю сторінкою, вставляти його зараз не можна.
const isBeforeLoadedHistory = (state: ChatState, chatId: string, message: any) => {
  const chatMessages = state.messagesByChatId[chatId];
  const oldestLoaded = chatMessages?.[0];
  return Boolean(
    state.olderCursorByChatId[chatId] &&
      oldestLoaded &&
      compareHistoryOrder(message, oldestLoaded) < 0,
  );
};

// Вікно дійшло до найновішого: доливаємо живі повідомлення, що прийшли,
// поки воно було відкрите (без дублікатів, у порядку історії).
const mergeNewerArrivals = (state: ChatState, chatId: string) => {
  if (state.newerCursorByChatId[chatId]) return;
  const arrivals = state.newerArrivalsByChatId[chatId];
  delete state.newerArrivalsByChatId[chatId];
  if (!arrivals?.length) return;
  const chatMessages = state.messagesByChatId[chatId] ?? [];
  const loadedIds = new Set(chatMessages.map((m) => m.id));
  state.messagesByChatId[chatId] = [
    ...chatMessages,
    ...arrivals.filter((m) => !loadedIds.has(m.id)),
  ].sort(compareHistoryOrder);
};

// Живе повідомлення за відкритим вікном: запам'ятовуємо (або оновлюємо вже
// запам'ятоване), щоб не загубити його, якщо остання сторінка його не має.
const rememberNewerArrival = (state: ChatState, chatId: string, message: any) => {
  const arrivals = (state.newerArrivalsByChatId[chatId] ??= []);
  const index = arrivals.findIndex((m) => m.id === message.id);
  if (index === -1) arrivals.push(message);
  else arrivals[index] = message;
};

// Те саме з іншого боку: поки відкрите вікно навколо старого повідомлення,
// новіші за нього повідомлення лежать за незавантаженими сторінками.
const isAfterLoadedHistory = (state: ChatState, chatId: string, message: any) => {
  const chatMessages = state.messagesByChatId[chatId];
  const newestLoaded = chatMessages?.[chatMessages.length - 1];
  return Boolean(
    state.newerCursorByChatId[chatId] &&
      newestLoaded &&
      compareHistoryOrder(message, newestLoaded) > 0,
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
      // Повідомлення, що прийшли сокетом або були надіслані (оптимістично),
      // поки сторінка завантажувалась, лишаються після неї.
      const pageIds = new Set(messages.map((m) => m.id));
      const arrivedWhileLoading = (state.messagesByChatId[chatId] ?? []).filter(
        (m) => !pageIds.has(m.id),
      );
      state.messagesByChatId[chatId] = [...messages, ...arrivedWhileLoading];
      state.olderCursorByChatId[chatId] = olderCursor;
      state.newerCursorByChatId[chatId] = null;
      delete state.newerArrivalsByChatId[chatId];
      state.loadingStates[chatId] = false;
    },
    // Вікно навколо повідомлення (`around`), від старших до новіших: замінює
    // завантажені сторінки, бо між ними й вікном може бути розрив.
    setMessageWindow: (
      state,
      action: PayloadAction<{
        chatId: string;
        messages: any[];
        olderCursor: string | null;
        newerCursor: string | null;
      }>,
    ) => {
      const { chatId, messages, olderCursor, newerCursor } = action.payload;
      state.messagesByChatId[chatId] = messages;
      state.olderCursorByChatId[chatId] = olderCursor;
      state.newerCursorByChatId[chatId] = newerCursor;
      state.loadingStates[chatId] = false;
      mergeNewerArrivals(state, chatId);
    },
    // Новіша сторінка, від старших до новіших; дублікати за `id` пропускаються.
    appendNewerMessages: (
      state,
      action: PayloadAction<{
        chatId: string;
        messages: any[];
        newerCursor: string | null;
      }>,
    ) => {
      const { chatId, messages, newerCursor } = action.payload;
      const chatMessages = state.messagesByChatId[chatId] ?? [];
      const loadedIds = new Set(chatMessages.map((m) => m.id));
      state.messagesByChatId[chatId] = [
        ...chatMessages,
        ...messages.filter((m) => !loadedIds.has(m.id)),
      ];
      state.newerCursorByChatId[chatId] = newerCursor;
      mergeNewerArrivals(state, chatId);
    },
    // Забуває завантажені сторінки: `useMessageHistory` знову завантажить
    // найновішу (повернення з вікна `around` до кінця чату).
    resetMessageHistory: (
      state,
      action: PayloadAction<{ chatId: string }>,
    ) => {
      const { chatId } = action.payload;
      delete state.messagesByChatId[chatId];
      delete state.olderCursorByChatId[chatId];
      delete state.newerCursorByChatId[chatId];
      delete state.newerArrivalsByChatId[chatId];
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

      if (chatMessages.some((m) => m.id === message.id)) {
        return;
      }
      if (isAfterLoadedHistory(state, chatId, message)) {
        rememberNewerArrival(state, chatId, message);
        return;
      }
      chatMessages.push(message);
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
        if (isAfterLoadedHistory(state, chatId, message)) {
          // Оновлюємо лише вже запам'ятоване живе повідомлення.
          if (
            state.newerArrivalsByChatId[chatId]?.some((m) => m.id === message.id)
          ) {
            rememberNewerArrival(state, chatId, message);
          }
        } else if (!isBeforeLoadedHistory(state, chatId, message)) {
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
  setMessageWindow,
  appendNewerMessages,
  resetMessageHistory,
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

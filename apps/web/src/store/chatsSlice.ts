import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface ChatState {
    messagesByChatId: Record<string, any[]>;
    loadingStates: Record<string, boolean>;
}

const initialState: ChatState = {
    messagesByChatId: {},
    loadingStates: {},
};

const chatsSlice = createSlice({
    name: 'chats',
    initialState,
    reducers: {
        setMessages: (state, action: PayloadAction<{ chatId: string; messages: any[] }>) => {
            state.messagesByChatId[action.payload.chatId] = action.payload.messages;
            state.loadingStates[action.payload.chatId] = false;
        },
        setLoading: (state, action: PayloadAction<{ chatId: string; isLoading: boolean }>) => {
            state.loadingStates[action.payload.chatId] = action.payload.isLoading;
        },
        addMessage: (state, action: PayloadAction<{ chatId: string; message: any }>) => {
            const { chatId, message } = action.payload;
            if (!state.messagesByChatId[chatId]) {
                state.messagesByChatId[chatId] = [];
            }

            const chatMessages = state.messagesByChatId[chatId];

            const isRealMessage = !message.id.startsWith('temp-');

            if (isRealMessage) {
                const tempMsgIndex = chatMessages.findIndex(m =>
                    m.id.startsWith('temp-') &&
                    m.text === message.text &&
                    m.senderId === message.senderId
                );

                if (tempMsgIndex !== -1) {
                    chatMessages[tempMsgIndex] = message;
                    return;
                }
            }

            if (!chatMessages.some(m => m.id === message.id)) {
                chatMessages.push(message);
            }
        },
    },
});

export const { setMessages, setLoading, addMessage } = chatsSlice.actions;
export default chatsSlice.reducer;

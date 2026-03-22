'use client';

import { useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '@/store/store';
import { setMessages, setLoading, addMessage } from '@/store/chatsSlice';
import { api } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';
import type { Message } from '@/types/chat';

export function useChatMessages(chatId: string | undefined, currentUserId: string | undefined) {
  const dispatch = useDispatch();
  const socketRef = useSocket();

  const storedMessages: Message[] = useSelector(
    (state: RootState) => state.chats.messagesByChatId[chatId ?? ''] || [],
  );
  const isLoading = useSelector(
    (state: RootState) => state.chats.loadingStates[chatId ?? ''],
  );
  const isFirstTimeLoading = isLoading === undefined;
  const loading = isFirstTimeLoading || isLoading;

  useEffect(() => {
    if (!chatId) return;
    if (storedMessages.length > 0 || !isFirstTimeLoading) return;

    dispatch(setLoading({ chatId, isLoading: true }));
    api
      .getMessages(chatId)
      .then((data: Message[]) => dispatch(setMessages({ chatId, messages: data })))
      .catch((err: unknown) => {
        console.error('Failed to load messages', err);
        dispatch(setLoading({ chatId, isLoading: false }));
      });
  }, [chatId, dispatch, isFirstTimeLoading, storedMessages.length]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !chatId) return;

    socket.emit('joinChat', chatId);

    const handleNewMessage = (msg: Message) => {
      dispatch(addMessage({ chatId, message: msg }));
    };

    socket.on('newMessage', handleNewMessage);
    return () => {
      socket.off('newMessage', handleNewMessage);
    };
  }, [chatId, dispatch, socketRef]);

  const sendMessage = useCallback(
    (text: string) => {
      if (!text || !socketRef.current || !currentUserId || !chatId) return;

      const tempId = `temp-${Date.now()}`;
      const optimisticMessage: Message = {
        id: tempId,
        chatId,
        senderId: currentUserId,
        text,
        createdAt: new Date().toISOString(),
        sender: { id: currentUserId, username: 'Ви' },
      };

      dispatch(addMessage({ chatId, message: optimisticMessage }));

      socketRef.current.emit('sendMessage', {
        chatId,
        senderId: currentUserId,
        text,
        tempId,
      });
    },
    [chatId, currentUserId, dispatch, socketRef],
  );

  return { messages: storedMessages, loading, sendMessage };
}

"use client";

import { useEffect, useCallback, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "@/store/store";
import { setPinnedMessages, cycleNextPinned, setActiveIndex } from "@/store/pinnedSlice";
import { api } from "@/lib/api";
import { useSocket } from "@/hooks/useSocket";
import { decryptMessagePayload, getCachedChat } from "@/lib/e2ee";
import type { Chat, PinnedMessage } from "@/types/chat";

export function usePinnedMessages(
  chat: Chat | undefined,
  currentUserId: string | undefined,
) {
  const dispatch = useDispatch();
  const socketRef = useSocket();
  const chatId = chat?.id;

  const chatRef = useRef(chat);
  useEffect(() => {
    chatRef.current = chat;
  }, [chat]);

  // Закріплене повідомлення може бути старшим за завантажені сторінки історії,
  // тож прев'ю розшифровуємо тут, а не беремо зі списку повідомлень.
  // Лічильник (окремий для кожного чату) відкидає застарілий результат, якщо
  // новіший список для того ж чату вже прийшов.
  const storeSequenceRef = useRef<Record<string, number>>({});
  const storePinnedMessages = useCallback(
    async (targetChatId: string, pins: PinnedMessage[]) => {
      const sequence = (storeSequenceRef.current[targetChatId] ?? 0) + 1;
      storeSequenceRef.current[targetChatId] = sequence;
      // Відповідь може прийти вже після переходу в інший чат — ключ беремо
      // саме для targetChatId, а не для відкритого зараз чату.
      const chatMeta =
        getCachedChat(targetChatId) ??
        (chatRef.current?.id === targetChatId ? chatRef.current : targetChatId);
      const decryptedPins = currentUserId
        ? await Promise.all(
            pins.map(async (pin) => ({
              ...pin,
              message: pin.message
                ? await decryptMessagePayload(chatMeta, pin.message, currentUserId)
                : pin.message,
            })),
          )
        : pins;
      if (sequence === storeSequenceRef.current[targetChatId]) {
        dispatch(setPinnedMessages({ chatId: targetChatId, pinnedMessages: decryptedPins }));
      }
    },
    [currentUserId, dispatch],
  );

  const pinnedMessages: PinnedMessage[] = useSelector(
    (state: RootState) => state.pinned.pinnedByChatId[chatId ?? ""] || [],
  );

  const activeIndex: number = useSelector(
    (state: RootState) => state.pinned.activeIndexByChatId[chatId ?? ""] || 0,
  );

  // Fetch initial pinned messages on mount or when chatId changes
  useEffect(() => {
    if (!chatId) return;

    let isMounted = true;
    api.getPinnedMessages(chatId)
      .then((data: PinnedMessage[]) => {
        if (isMounted) {
          void storePinnedMessages(chatId, data);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch pinned messages:", err);
      });

    return () => {
      isMounted = false;
    };
  }, [chatId, storePinnedMessages]);

  // Listen for realtime socket updates for pinned messages
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !chatId) return;

    const handlePinnedUpdated = (payload: { chatId: string; pinnedMessages: PinnedMessage[] }) => {
      if (payload.chatId === chatId) {
        void storePinnedMessages(chatId, payload.pinnedMessages);
      }
    };

    socket.on("pinnedMessagesUpdated", handlePinnedUpdated);
    return () => {
      socket.off("pinnedMessagesUpdated", handlePinnedUpdated);
    };
  }, [chatId, socketRef, storePinnedMessages]);

  const pinMessage = useCallback(
    async (messageId: string, keepPrevious: boolean, forEveryone: boolean = true) => {
      if (!chatId) return;
      try {
        const updated = await api.pinMessage(chatId, messageId, keepPrevious, forEveryone);
        await storePinnedMessages(chatId, updated);
      } catch (err) {
        console.error("Failed to pin message:", err);
      }
    },
    [chatId, storePinnedMessages],
  );

  const unpinMessage = useCallback(
    async (messageId: string) => {
      if (!chatId) return;
      try {
        const updated = await api.unpinMessage(chatId, messageId);
        await storePinnedMessages(chatId, updated);
      } catch (err) {
        console.error("Failed to unpin message:", err);
      }
    },
    [chatId, storePinnedMessages],
  );

  const cycleNext = useCallback(() => {
    if (!chatId) return;
    dispatch(cycleNextPinned({ chatId }));
  }, [chatId, dispatch]);

  const setIndex = useCallback(
    (index: number) => {
      if (!chatId) return;
      dispatch(setActiveIndex({ chatId, index }));
    },
    [chatId, dispatch],
  );

  const activePinnedMessage = pinnedMessages[activeIndex] ?? pinnedMessages[0] ?? null;

  return {
    pinnedMessages,
    activePinnedMessage,
    activeIndex,
    pinMessage,
    unpinMessage,
    cycleNext,
    setIndex,
  };
}

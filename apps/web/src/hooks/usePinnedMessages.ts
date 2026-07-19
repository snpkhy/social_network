"use client";

import { useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "@/store/store";
import { setPinnedMessages, cycleNextPinned, setActiveIndex } from "@/store/pinnedSlice";
import { api } from "@/lib/api";
import { useSocket } from "@/hooks/useSocket";
import type { PinnedMessage } from "@/types/chat";

export function usePinnedMessages(chatId: string | undefined) {
  const dispatch = useDispatch();
  const socketRef = useSocket();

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
          dispatch(setPinnedMessages({ chatId, pinnedMessages: data }));
        }
      })
      .catch((err) => {
        console.error("Failed to fetch pinned messages:", err);
      });

    return () => {
      isMounted = false;
    };
  }, [chatId, dispatch]);

  // Listen for realtime socket updates for pinned messages
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !chatId) return;

    const handlePinnedUpdated = (payload: { chatId: string; pinnedMessages: PinnedMessage[] }) => {
      if (payload.chatId === chatId) {
        dispatch(setPinnedMessages({ chatId, pinnedMessages: payload.pinnedMessages }));
      }
    };

    socket.on("pinnedMessagesUpdated", handlePinnedUpdated);
    return () => {
      socket.off("pinnedMessagesUpdated", handlePinnedUpdated);
    };
  }, [chatId, socketRef, dispatch]);

  const pinMessage = useCallback(
    async (messageId: string, keepPrevious: boolean, forEveryone: boolean = true) => {
      if (!chatId) return;
      try {
        const updated = await api.pinMessage(chatId, messageId, keepPrevious, forEveryone);
        dispatch(setPinnedMessages({ chatId, pinnedMessages: updated }));
      } catch (err) {
        console.error("Failed to pin message:", err);
      }
    },
    [chatId, dispatch],
  );

  const unpinMessage = useCallback(
    async (messageId: string) => {
      if (!chatId) return;
      try {
        const updated = await api.unpinMessage(chatId, messageId);
        dispatch(setPinnedMessages({ chatId, pinnedMessages: updated }));
      } catch (err) {
        console.error("Failed to unpin message:", err);
      }
    },
    [chatId, dispatch],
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

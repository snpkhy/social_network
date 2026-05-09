"use client";

import { useEffect, useRef } from "react";
import { useDispatch } from "react-redux";
import { setMessages, setLoading } from "@/store/chatsSlice";
import { api } from "@/lib/api";
import { decryptMessagePayload, getCachedChat, primeChatEncryption } from "@/lib/e2ee";
import type { Chat, Message } from "@/types/chat";

export function useMessageHistory(
  chat: Chat | undefined,
  currentUserId: string | undefined,
  storedMessages: Message[]
) {
  const dispatch = useDispatch();
  const chatId = chat?.id;

  const chatRef = useRef(chat);
  useEffect(() => {
    chatRef.current = chat;
  }, [chat]);

  useEffect(() => {
    if (!chatId || !currentUserId) {
      return;
    }
    if (storedMessages.length > 0) {
      return;
    }

    const chatMeta = getCachedChat(chatId) ?? chatRef.current;
    if (!chatMeta) {
      return;
    }

    let cancelled = false;
    primeChatEncryption(chatMeta);
    dispatch(setLoading({ chatId, isLoading: true }));

    void api
      .getMessages(chatId)
      .then(async (data: Message[]) => {
        let decryptedMessages: Message[];
        try {
          decryptedMessages = await Promise.all(
            data.map((message) =>
              decryptMessagePayload(chatMeta, message, currentUserId),
            ),
          );
        } catch (err: unknown) {
          console.error("Failed to decrypt message history", err);
          decryptedMessages = data;
        }

        if (cancelled) {
          return;
        }

        dispatch(setMessages({ chatId, messages: decryptedMessages }));
      })
      .catch((err: unknown) => {
        console.error("Failed to load messages", err);
        if (!cancelled) {
          dispatch(setLoading({ chatId, isLoading: false }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [chatId, currentUserId, dispatch, storedMessages.length]);
}

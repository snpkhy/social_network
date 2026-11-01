"use client";

import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { prependMessages, setMessages, setLoading } from "@/store/chatsSlice";
import type { RootState } from "@/store/store";
import { api } from "@/lib/api";
import { getCachedChat, primeChatEncryption } from "@/lib/e2ee";
import { decryptMessageWithReplyPreview } from "@/lib/messageDecryption";
import type { Chat, Message } from "@/types/chat";

// API повертає сторінку від найновіших до старіших; у сторі повідомлення
// лежать від старших до новіших, як їх показує список.
async function decryptPage(
  chatMeta: Chat,
  items: Message[],
  currentUserId: string,
): Promise<Message[]> {
  const oldestFirst = [...items].reverse();
  try {
    return await Promise.all(
      oldestFirst.map((message) =>
        decryptMessageWithReplyPreview(chatMeta, message, currentUserId),
      ),
    );
  } catch (err: unknown) {
    console.error("Failed to decrypt message history", err);
    return oldestFirst;
  }
}

export function useMessageHistory(
  chat: Chat | undefined,
  currentUserId: string | undefined,
) {
  const dispatch = useDispatch();
  const chatId = chat?.id;

  const olderCursor = useSelector((state: RootState) =>
    chatId ? state.chats.olderCursorByChatId[chatId] : undefined,
  );
  // Курсор з'являється (рядок або null) лише після першої сторінки. Не
  // дивимося на кількість повідомлень: socket або оптимістичне повідомлення
  // під час завантаження не має скасовувати першу сторінку.
  const historyLoaded = olderCursor !== undefined;
  const [loadingOlderChatId, setLoadingOlderChatId] = useState<string | null>(
    null,
  );
  const loadingOlderRef = useRef<string | null>(null);

  const chatRef = useRef(chat);
  useEffect(() => {
    chatRef.current = chat;
  }, [chat]);

  useEffect(() => {
    if (!chatId || !currentUserId) {
      return;
    }
    if (historyLoaded) {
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
      .then(async (page) => {
        const decryptedMessages = await decryptPage(
          chatMeta,
          page.items,
          currentUserId,
        );

        if (cancelled) {
          return;
        }

        dispatch(
          setMessages({
            chatId,
            messages: decryptedMessages,
            olderCursor: page.nextCursor,
          }),
        );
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
  }, [chatId, currentUserId, dispatch, historyLoaded]);

  const loadOlderMessages = () => {
    if (!chatId || !currentUserId || !olderCursor) {
      return;
    }
    // Ref, а не стан: скрол може викликати це кілька разів до ре-рендеру.
    if (loadingOlderRef.current === chatId) {
      return;
    }

    const chatMeta = getCachedChat(chatId) ?? chatRef.current;
    if (!chatMeta) {
      return;
    }

    loadingOlderRef.current = chatId;
    setLoadingOlderChatId(chatId);

    void api
      .getMessages(chatId, { before: olderCursor })
      .then(async (page) => {
        const decryptedMessages = await decryptPage(
          chatMeta,
          page.items,
          currentUserId,
        );
        dispatch(
          prependMessages({
            chatId,
            messages: decryptedMessages,
            olderCursor: page.nextCursor,
          }),
        );
      })
      .catch((err: unknown) => {
        // Курсор лишається, наступний скрол угору спробує ще раз.
        console.error("Failed to load older messages", err);
      })
      .finally(() => {
        if (loadingOlderRef.current === chatId) {
          loadingOlderRef.current = null;
        }
        setLoadingOlderChatId((current) =>
          current === chatId ? null : current,
        );
      });
  };

  return {
    hasOlderMessages: Boolean(olderCursor),
    loadingOlderMessages: loadingOlderChatId === chatId,
    loadOlderMessages,
  };
}

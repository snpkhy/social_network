"use client";

import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import {
  appendNewerMessages,
  prependMessages,
  resetMessageHistory,
  setMessageWindow,
  setMessages,
  setLoading,
} from "@/store/chatsSlice";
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
  const store = useStore<RootState>();
  const chatId = chat?.id;

  const olderCursor = useSelector((state: RootState) =>
    chatId ? state.chats.olderCursorByChatId[chatId] : undefined,
  );
  const newerCursor = useSelector((state: RootState) =>
    chatId ? state.chats.newerCursorByChatId[chatId] : undefined,
  );
  // Курсор з'являється (рядок або null) лише після першої сторінки. Не
  // дивимося на кількість повідомлень: socket або оптимістичне повідомлення
  // під час завантаження не має скасовувати першу сторінку.
  const historyLoaded = olderCursor !== undefined;
  const [loadingOlderChatId, setLoadingOlderChatId] = useState<string | null>(
    null,
  );
  const [loadingNewerChatId, setLoadingNewerChatId] = useState<string | null>(
    null,
  );
  const loadingOlderRef = useRef<string | null>(null);
  const loadingNewerRef = useRef<string | null>(null);
  // Покоління per chat: росте, коли завантажені сторінки чату замінюються
  // (перехід до повідомлення, повернення до кінця) — відповіді на старіші
  // запити вже не про цей список. Per chat, бо ChatView не перемонтовується
  // між чатами: перехід у чаті A не має відкидати першу сторінку чату B.
  const generationsRef = useRef(new Map<string, number>());
  const generationOf = (id: string) => generationsRef.current.get(id) ?? 0;
  const bumpGeneration = (id: string) => {
    generationsRef.current.set(id, generationOf(id) + 1);
  };
  // Росте на кожен перехід і на повернення до кінця: виграє останній.
  const jumpIdRef = useRef(0);

  const chatRef = useRef(chat);
  useEffect(() => {
    chatRef.current = chat;
  }, [chat]);

  // Вікно навколо старого повідомлення не переживає закриття чату: при
  // поверненні чат відкривається на найновіших, як завжди.
  useEffect(() => {
    if (!chatId) {
      return;
    }
    const generations = generationsRef.current;
    return () => {
      if (store.getState().chats.newerCursorByChatId[chatId]) {
        generations.set(chatId, (generations.get(chatId) ?? 0) + 1);
        dispatch(resetMessageHistory({ chatId }));
      }
    };
  }, [chatId, dispatch, store]);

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
    const generation = generationsRef.current.get(chatId) ?? 0;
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

        if (
          cancelled ||
          generation !== (generationsRef.current.get(chatId) ?? 0)
        ) {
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

    const generation = generationOf(chatId);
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
        if (generation !== generationOf(chatId)) {
          return;
        }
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

  // Новіша сторінка — лише у вікні навколо старого повідомлення.
  const loadNewerMessages = () => {
    if (!chatId || !currentUserId || !newerCursor) {
      return;
    }
    if (loadingNewerRef.current === chatId) {
      return;
    }

    const chatMeta = getCachedChat(chatId) ?? chatRef.current;
    if (!chatMeta) {
      return;
    }

    const generation = generationOf(chatId);
    loadingNewerRef.current = chatId;
    setLoadingNewerChatId(chatId);

    void api
      .getMessages(chatId, { after: newerCursor })
      .then(async (page) => {
        const decryptedMessages = await decryptPage(
          chatMeta,
          page.items,
          currentUserId,
        );
        if (generation !== generationOf(chatId)) {
          return;
        }
        dispatch(
          appendNewerMessages({
            chatId,
            messages: decryptedMessages,
            newerCursor: page.prevCursor,
          }),
        );
      })
      .catch((err: unknown) => {
        console.error("Failed to load newer messages", err);
      })
      .finally(() => {
        if (loadingNewerRef.current === chatId) {
          loadingNewerRef.current = null;
        }
        setLoadingNewerChatId((current) =>
          current === chatId ? null : current,
        );
      });
  };

  // Завантажує вікно навколо повідомлення, якщо його ще немає в списку.
  // `true` — повідомлення в списку, до нього можна скролити; `false` — його
  // немає (видалене, чуже) або запит упав, список лишається як був.
  // `onShown` викликається синхронно разом із заміною списку, щоб підсвітка
  // потрапила в той самий рендер: інакше список уже замінено, а скролу до
  // цілі ще немає, і MessageList бачить «низ» та просить новішу сторінку.
  const jumpToMessage = async (
    messageId: string,
    onShown?: () => void,
  ): Promise<boolean> => {
    if (!chatId || !currentUserId) {
      return false;
    }
    const loaded = store.getState().chats.messagesByChatId[chatId] ?? [];
    if (loaded.some((message) => message.id === messageId)) {
      onShown?.();
      return true;
    }

    const chatMeta = getCachedChat(chatId) ?? chatRef.current;
    if (!chatMeta) {
      return false;
    }

    // Покоління збільшуємо лише коли вікно вже є: якщо запит упаде, сторінки,
    // що вантажаться зараз (зокрема перша), мають лягти як звичайно.
    const generation = generationOf(chatId);
    const jumpId = ++jumpIdRef.current;
    try {
      const page = await api.getMessages(chatId, { around: messageId });
      const decryptedMessages = await decryptPage(
        chatMeta,
        page.items,
        currentUserId,
      );
      // Новіший перехід, повернення до кінця (зокрема надсилання) або інший
      // відкритий чат — це вікно вже нікому не потрібне.
      if (
        jumpId !== jumpIdRef.current ||
        generation !== generationOf(chatId) ||
        chatRef.current?.id !== chatId
      ) {
        return false;
      }
      bumpGeneration(chatId);
      dispatch(
        setMessageWindow({
          chatId,
          messages: decryptedMessages,
          olderCursor: page.nextCursor,
          newerCursor: page.prevCursor,
        }),
      );
      onShown?.();
      return true;
    } catch (err: unknown) {
      console.error("Failed to load messages around", messageId, err);
      return false;
    }
  };

  // Повертає список до найновіших повідомлень (перед надсиланням або за
  // кнопкою «донизу»); ефект вище знову завантажить найновішу сторінку.
  const jumpToLatest = () => {
    // Перехід, що ще вантажиться, скасовуємо завжди: інакше вікно прийде вже
    // після надісланого повідомлення й сховає його.
    jumpIdRef.current += 1;
    if (!chatId || !newerCursor) {
      return;
    }
    bumpGeneration(chatId);
    dispatch(resetMessageHistory({ chatId }));
  };

  return {
    hasOlderMessages: Boolean(olderCursor),
    loadingOlderMessages: loadingOlderChatId === chatId,
    loadOlderMessages,
    hasNewerMessages: Boolean(newerCursor),
    loadingNewerMessages: loadingNewerChatId === chatId,
    loadNewerMessages,
    jumpToMessage,
    jumpToLatest,
  };
}

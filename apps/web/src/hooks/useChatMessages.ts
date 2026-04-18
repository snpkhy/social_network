"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store/store";
import { setMessages, setLoading, addMessage } from "@/store/chatsSlice";
import { api } from "@/lib/api";
import { useSocket } from "@/hooks/useSocket";
import {
  decryptMessagePayload,
  encryptMessagePayload,
  getCachedChat,
  primeChatEncryption,
} from "@/lib/e2ee";
import type { Chat, Message } from "@/types/chat";

export function useChatMessages(
  chat: Chat | undefined,
  currentUserId: string | undefined,
) {
  const dispatch = useDispatch();
  const socketRef = useSocket();
  const chatId = chat?.id;
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const storedMessages: Message[] = useSelector(
    (state: RootState) => state.chats.messagesByChatId[chatId ?? ""] || [],
  );
  const isLoading = useSelector(
    (state: RootState) => state.chats.loadingStates[chatId ?? ""],
  );
  const isFirstTimeLoading = isLoading === undefined;
  const loading = isFirstTimeLoading || isLoading;

  const chatRef = useRef(chat);
  chatRef.current = chat;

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

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !chatId || !chat || !currentUserId) {
      return;
    }

    primeChatEncryption(chat);
    socket.emit("joinChat", chatId);

    const handleNewMessage = (message: Message) => {
      if (String(message.chatId) !== String(chatId)) {
        return;
      }

      void decryptMessagePayload(chat, message, currentUserId).then(
        (decryptedMessage) => {
          dispatch(addMessage({ chatId, message: decryptedMessage }));
        },
      );
    };

    socket.on("newMessage", handleNewMessage);
    return () => {
      socket.off("newMessage", handleNewMessage);
    };
  }, [chat, chatId, currentUserId, dispatch, socketRef]);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text || !socketRef.current || !currentUserId || !chat) {
        return;
      }

      setSendError(null);
      setSending(true);

      try {
        const encryptedMessage = await encryptMessagePayload(
          chat,
          currentUserId,
          text,
        );
        const tempId = `temp-${Date.now()}`;
        const optimisticMessage: Message = {
          id: tempId,
          chatId: chat.id,
          senderId: currentUserId,
          text,
          encryptedPayload: encryptedMessage.encryptedPayload,
          encryptionIv: encryptedMessage.encryptionIv,
          encryptionVersion: encryptedMessage.encryptionVersion,
          keyVersion: encryptedMessage.keyVersion,
          createdAt: new Date().toISOString(),
          sender: { id: currentUserId, username: "Ви" },
        };

        dispatch(addMessage({ chatId: chat.id, message: optimisticMessage }));

        socketRef.current.emit("sendMessage", {
          chatId: chat.id,
          encryptedPayload: encryptedMessage.encryptedPayload,
          encryptionIv: encryptedMessage.encryptionIv,
          encryptionVersion: encryptedMessage.encryptionVersion,
          keyVersion: encryptedMessage.keyVersion,
          tempId,
        });
      } catch (error) {
        console.error("Failed to send encrypted message", error);
        setSendError(
          error instanceof Error
            ? error.message
            : "Не вдалося зашифрувати повідомлення.",
        );
      } finally {
        setSending(false);
      }
    },
    [chat, currentUserId, dispatch, socketRef],
  );

  const sendVoiceMessage = useCallback(
    async (blob: Blob, durationMs: number) => {
      if (!socketRef.current || !currentUserId || !chat) {
        return;
      }

      setSendError(null);
      setSending(true);

      const tempId = `temp-voice-${Date.now()}`;
      try {
        const optimisticMessage: Message = {
          id: tempId,
          chatId: chat.id,
          senderId: currentUserId,
          voiceUrl: URL.createObjectURL(blob),
          voiceDurationMs: durationMs,
          createdAt: new Date().toISOString(),
          sender: { id: currentUserId, username: "Ви" },
        };

        dispatch(addMessage({ chatId: chat.id, message: optimisticMessage }));

        await api.sendVoiceMessage(chat.id, blob, durationMs, tempId);
        // The real message will come via socket and replace the temp one
      } catch (error) {
        console.error("Failed to send voice message", error);
        setSendError(
          error instanceof Error
            ? error.message
            : "Не вдалося відправити голосове повідомлення.",
        );
        // Could dispatch removeMessage here
      } finally {
        setSending(false);
      }
    },
    [chat, currentUserId, dispatch, socketRef],
  );

  return { messages: storedMessages, loading, sendMessage, sendVoiceMessage, sendError, sending };
}

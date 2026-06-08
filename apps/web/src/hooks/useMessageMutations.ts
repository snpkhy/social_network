"use client";

import { useCallback, useState } from "react";
import { useDispatch } from "react-redux";
import { addMessage, updateMessageReactions, upsertMessage, removeMessage } from "@/store/chatsSlice";
import { api } from "@/lib/api";
import { useSocket } from "@/hooks/useSocket";
import { decryptMessagePayload, encryptMessagePayload } from "@/lib/e2ee";
import type { Chat, Message } from "@/types/chat";

type SendMessageOptions = {
  replyToMessageId?: string | undefined;
};

export function useMessageMutations(
  chat: Chat | undefined,
  currentUserId: string | undefined,
  storedMessages: Message[],
) {
  const dispatch = useDispatch();
  const socketRef = useSocket();
  const chatId = chat?.id;

  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const sendMessage = useCallback(
    async (text: string, options?: SendMessageOptions) => {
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
        const replyToMessage = options?.replyToMessageId
          ? storedMessages.find((message) => message.id === options.replyToMessageId)
          : undefined;
        const tempId = `temp-${Date.now()}`;
        const optimisticMessage: Message = {
          id: tempId,
          chatId: chat.id,
          senderId: currentUserId,
          ...(options?.replyToMessageId
            ? { replyToMessageId: options.replyToMessageId }
            : {}),
          text,
          encryptedPayload: encryptedMessage.encryptedPayload,
          encryptionIv: encryptedMessage.encryptionIv,
          encryptionVersion: encryptedMessage.encryptionVersion,
          keyVersion: encryptedMessage.keyVersion,
          createdAt: new Date().toISOString(),
          sender: { id: currentUserId, username: "Ви" },
          replyToMessage: replyToMessage
            ? {
                id: replyToMessage.id,
                senderId: replyToMessage.senderId,
                text: replyToMessage.text ?? null,
                voiceUrl: replyToMessage.voiceUrl ?? null,
                createdAt: replyToMessage.createdAt,
                deletedAt: replyToMessage.deletedAt ?? null,
                ...(replyToMessage.sender
                  ? { sender: replyToMessage.sender }
                  : {}),
              }
            : null,
        };

        dispatch(addMessage({ chatId: chat.id, message: optimisticMessage }));

        socketRef.current.emit("sendMessage", {
          chatId: chat.id,
          encryptedPayload: encryptedMessage.encryptedPayload,
          encryptionIv: encryptedMessage.encryptionIv,
          encryptionVersion: encryptedMessage.encryptionVersion,
          keyVersion: encryptedMessage.keyVersion,
          replyToMessageId: options?.replyToMessageId,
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
    [chat, currentUserId, dispatch, socketRef, storedMessages],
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
      } catch (error) {
        console.error("Failed to send voice message", error);
        setSendError(
          error instanceof Error
            ? error.message
            : "Не вдалося відправити голосове повідомлення.",
        );
      } finally {
        setSending(false);
      }
    },
    [chat, currentUserId, dispatch, socketRef],
  );

  const sendMediaFile = useCallback(
    async (
      file: File,
      caption?: string,
      replyToMessageId?: string,
      onUploadProgress?: (progress: number) => void,
    ) => {
      if (!currentUserId || !chat) {
        return;
      }

      setSendError(null);
      setSending(true);

      const tempId = `temp-media-${Date.now()}`;
      const isImage = file.type.startsWith("image/");

      try {
        const optimisticMessage: Message = {
          id: tempId,
          chatId: chat.id,
          senderId: currentUserId,
          mediaUrl: `${URL.createObjectURL(file)}#${file.name}`,
          // If a caption text is provided, use it.
          // Otherwise, for non-images fall back to the filename.
          ...(caption ? { text: caption } : isImage ? {} : { text: file.name }),
          createdAt: new Date().toISOString(),
          sender: { id: currentUserId, username: "Ви" },
          ...(replyToMessageId ? { replyToMessageId } : {}),
        };

        dispatch(addMessage({ chatId: chat.id, message: optimisticMessage }));

        await api.sendMediaFile(
          chat.id,
          file,
          tempId,
          caption,
          replyToMessageId,
          onUploadProgress,
        );
      } catch (error) {
        console.error("Failed to send media file", error);
        setSendError(
          error instanceof Error
            ? error.message
            : "Не вдалося відправити файл.",
        );
      } finally {
        setSending(false);
      }
    },
    [chat, currentUserId, dispatch],
  );

  const toggleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      if (!chatId) {
        return;
      }

      try {
        const payload = await api.toggleMessageReaction(messageId, emoji);
        dispatch(
          updateMessageReactions({
            chatId,
            messageId: payload.messageId,
            reactions: payload.reactions ?? [],
          }),
        );
      } catch (error) {
        console.error("Failed to toggle message reaction", error);
      }
    },
    [chatId, dispatch],
  );

  const deleteMessage = useCallback(
    async (messageId: string) => {
      if (!chatId) {
        return;
      }

      try {
        const updatedMessage = await api.deleteMessage(messageId);
        if (!updatedMessage) {
          return;
        }

        if (updatedMessage.deletedAt) {
          dispatch(
            removeMessage({
              chatId,
              messageId: updatedMessage.id,
            }),
          );
          return;
        }

        dispatch(
          upsertMessage({
            chatId,
            message: updatedMessage,
          }),
        );
      } catch (error) {
        console.error("Failed to delete message", error);
      }
    },
    [chatId, dispatch],
  );

  const deleteMessageForEveryone = useCallback(
    async (messageId: string) => {
      if (!chatId) {
        return;
      }

      try {
        const updatedMessage = await api.deleteMessageForEveryone(messageId);
        if (!updatedMessage) {
          return;
        }

        if (updatedMessage.deletedAt) {
          dispatch(removeMessage({ chatId, messageId: updatedMessage.id }));
          return;
        }

        dispatch(upsertMessage({ chatId, message: updatedMessage }));
      } catch (error) {
        console.error("Failed to delete message for everyone", error);
      }
    },
    [chatId, dispatch],
  );

  const editMessage = useCallback(
    async (messageId: string, text: string) => {
      if (!chatId || !chat || !currentUserId) {
        return;
      }

      try {
        const encryptedMessage = await encryptMessagePayload(
          chat,
          currentUserId,
          text,
        );

        const updatedMessage = await api.editMessage(messageId, {
          encryptedPayload: encryptedMessage.encryptedPayload,
          encryptionIv: encryptedMessage.encryptionIv,
          encryptionVersion: encryptedMessage.encryptionVersion,
          keyVersion: encryptedMessage.keyVersion,
        });

        const decryptedMessage = await decryptMessagePayload(
          chat,
          updatedMessage,
          currentUserId,
        );

        dispatch(
          upsertMessage({
            chatId,
            message: decryptedMessage,
          }),
        );
      } catch (error) {
        console.error("Failed to edit message", error);
      }
    },
    [chatId, chat, currentUserId, dispatch],
  );

  return {
    sendMessage,
    sendVoiceMessage,
    sendMediaFile,
    toggleReaction,
    deleteMessage,
    deleteMessageForEveryone,
    editMessage,
    sendError,
    sending,
  };
}

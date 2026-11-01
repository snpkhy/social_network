"use client";

import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { addMessage, updateMessageReactions, upsertMessage, removeMessage } from "@/store/chatsSlice";
import { useSocket } from "@/hooks/useSocket";
import { primeChatEncryption } from "@/lib/e2ee";
import { decryptMessageWithReplyPreview } from "@/lib/messageDecryption";
import type { Chat, Message } from "@/types/chat";

type MessageReactionsUpdatedPayload = {
  chatId: string;
  messageId: string;
  reactions: Message["reactions"];
};

export function useMessageSubscriptions(
  chat: Chat | undefined,
  currentUserId: string | undefined,
) {
  const dispatch = useDispatch();
  const socketRef = useSocket();
  const chatId = chat?.id;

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

      void decryptMessageWithReplyPreview(chat, message, currentUserId).then(
        (decryptedMessage) => {
          dispatch(addMessage({ chatId, message: decryptedMessage }));
        },
      );
    };

    const handleMessageReactionsUpdated = (
      payload: MessageReactionsUpdatedPayload,
    ) => {
      if (String(payload.chatId) !== String(chatId)) {
        return;
      }

      dispatch(
        updateMessageReactions({
          chatId,
          messageId: payload.messageId,
          reactions: payload.reactions ?? [],
        }),
      );
    };

    const handleMessageUpdated = (message: Message) => {
      if (String(message.chatId) !== String(chatId)) {
        return;
      }

      if (message.deletedAt) {
        dispatch(
          removeMessage({
            chatId,
            messageId: message.id,
          }),
        );
        return;
      }

      void decryptMessageWithReplyPreview(chat, message, currentUserId).then(
        (decryptedMessage) => {
          dispatch(
            upsertMessage({
              chatId,
              message: decryptedMessage,
            }),
          );
        },
      );
    };

    socket.on("newMessage", handleNewMessage);
    socket.on("messageReactionsUpdated", handleMessageReactionsUpdated);
    socket.on("messageUpdated", handleMessageUpdated);
    return () => {
      socket.off("newMessage", handleNewMessage);
      socket.off("messageReactionsUpdated", handleMessageReactionsUpdated);
      socket.off("messageUpdated", handleMessageUpdated);
    };
  }, [chat, chatId, currentUserId, dispatch, socketRef]);
}

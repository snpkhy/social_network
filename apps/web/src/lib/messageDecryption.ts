import { decryptMessagePayload } from "@/lib/e2ee";
import type { Chat, Message, MessageReplyPreview } from "@repo/client-core";

// Розшифровує повідомлення і прев'ю відповіді в ньому. Прев'ю потрібне, коли
// повідомлення-ціль ще не завантажене (історія приходить сторінками).
export async function decryptMessageWithReplyPreview(
  chat: Chat | string,
  message: Message,
  currentUserId: string,
): Promise<Message> {
  const preview = message.replyToMessage;
  if (!preview?.encryptedPayload) {
    return decryptMessagePayload(chat, message, currentUserId);
  }

  const [decrypted, replyToMessage] = await Promise.all([
    decryptMessagePayload(chat, message, currentUserId),
    decryptReplyPreview(chat, message.chatId, preview, currentUserId),
  ]);

  return { ...decrypted, replyToMessage };
}

async function decryptReplyPreview(
  chat: Chat | string,
  chatId: string,
  preview: MessageReplyPreview,
  currentUserId: string,
): Promise<MessageReplyPreview> {
  const decrypted = await decryptMessagePayload(
    chat,
    {
      id: preview.id,
      chatId: preview.chatId ?? chatId,
      senderId: preview.senderId,
      createdAt: preview.createdAt,
      encryptedPayload: preview.encryptedPayload ?? null,
      encryptionIv: preview.encryptionIv ?? null,
      ...(preview.keyVersion !== undefined
        ? { keyVersion: preview.keyVersion }
        : {}),
    },
    currentUserId,
  );

  return { ...preview, text: decrypted.text ?? null };
}

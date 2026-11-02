import type { Message, MessageReplyPreview } from "../types/chat";

export function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const IMAGE_URL_REGEX = /\.(jpe?g|png|gif|webp|svg|heic|heif)(#|\?|$)/i;

export interface ReplyPreviewOptions {
  includeCaption?: boolean;
}

export function getReplyPreviewText(
  replyTarget?:
    | ((Message | MessageReplyPreview) & { encryptedPayload?: string | null })
    | null,
  options?: ReplyPreviewOptions,
): string {
  if (!replyTarget) {
    return "Повідомлення";
  }

  const text = replyTarget.text?.trim() || "";
  const withCaption = options?.includeCaption && text;

  if (replyTarget.videoUrl) {
    return withCaption ? `📹 ${text}` : "📹 Відеоповідомлення";
  }

  if (replyTarget.voiceUrl) {
    return withCaption ? `🎤 ${text}` : "🎤 Голосове повідомлення";
  }

  if (replyTarget.mediaUrl) {
    const isImage = IMAGE_URL_REGEX.test(replyTarget.mediaUrl);
    if (isImage) {
      return withCaption ? `🖼️ ${text}` : "🖼️ Зображення";
    }
    return withCaption ? `📎 ${text}` : "📎 Файл";
  }

  if (text) {
    return text;
  }

  if ("encryptedPayload" in replyTarget && !replyTarget.encryptedPayload) {
    return "Повідомлення";
  }

  return "[Зашифроване повідомлення]";
}

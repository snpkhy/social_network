import type { Message, MessageReplyPreview } from "@/types/chat";

export function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getReplyPreviewText(
  replyTarget?: Message | MessageReplyPreview | null,
): string {
  if (!replyTarget) {
    return "Повідомлення";
  }

  if (replyTarget.videoUrl) {
    return "📹 Відеоповідомлення";
  }

  if (replyTarget.voiceUrl) {
    return "🎤 Голосове повідомлення";
  }

  if (replyTarget.mediaUrl) {
    const isImage = replyTarget.mediaUrl.match(
      /\.(jpe?g|png|gif|webp|svg|heic|heif)(#|\?|$)/i,
    );
    return isImage ? "🖼️ Зображення" : "📎 Файл";
  }

  if (replyTarget.text?.trim()) {
    return replyTarget.text;
  }

  return "[Зашифроване повідомлення]";
}

"use client";

import { X, Pin } from "lucide-react";
import type { PinnedMessage, Message } from "@/types/chat";

interface PinnedMessageBarProps {
  pinnedMessages: PinnedMessage[];
  activeIndex: number;
  onSelectPinned: (pinnedMessage: PinnedMessage) => void;
  onUnpin: (messageId: string) => void;
}

function getMessagePreviewText(message: Message | undefined): string {
  if (!message) return "";
  if (message.text?.trim()) return message.text;
  if (message.videoUrl) return "📹 Відеоповідомлення";
  if (message.voiceUrl) return "🎤 Голосове повідомлення";
  if (message.mediaUrl) {
    const isImage = message.mediaUrl.match(/\.(jpe?g|png|gif|webp|svg|heic|heif)(#|\?|$)/i);
    return isImage ? "🖼️ Зображення" : "📎 Файл";
  }
  return "[Повідомлення]";
}

export default function PinnedMessageBar({
  pinnedMessages,
  activeIndex,
  onSelectPinned,
  onUnpin,
}: PinnedMessageBarProps) {
  if (!pinnedMessages || pinnedMessages.length === 0) {
    return null;
  }

  const currentPin = pinnedMessages[activeIndex] ?? pinnedMessages[0];
  if (!currentPin) return null;

  const totalCount = pinnedMessages.length;
  const currentNumber = totalCount - (activeIndex < totalCount ? activeIndex : 0);
  const previewText = getMessagePreviewText(currentPin.message);

  return (
    <div className="px-3 sm:px-4 py-2 border-b border-white/20 bg-violet-50/70 backdrop-blur-xl flex items-center justify-between gap-3 shadow-xs select-none">
      {/* Clickable body for scrolling and cycling */}
      <button
        type="button"
        onClick={() => onSelectPinned(currentPin)}
        className="flex-1 flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
      >
        {/* Purple vertical accent bar */}
        <div className="w-1 h-8 rounded-full bg-violet-500 shrink-0 group-hover:scale-y-110 transition-transform" />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Pin size={12} className="text-violet-600 shrink-0" />
            <p className="text-[11px] font-semibold text-violet-600 truncate">
              {totalCount > 1
                ? `Прикріплене повідомлення #${currentNumber}`
                : "Прикріплене повідомлення"}
            </p>
          </div>
          <p className="text-xs text-slate-700 truncate font-normal leading-snug">
            {currentPin.message?.sender?.username ? (
              <span className="font-medium text-slate-800 mr-1">
                {currentPin.message.sender.username}:
              </span>
            ) : null}
            {previewText}
          </p>
        </div>
      </button>

      {/* Unpin action button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onUnpin(currentPin.messageId);
        }}
        className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-100/50 rounded-lg transition-all shrink-0 cursor-pointer"
        title="Відкріпити повідомлення"
        aria-label="Відкріпити повідомлення"
      >
        <X size={16} />
      </button>
    </div>
  );
}

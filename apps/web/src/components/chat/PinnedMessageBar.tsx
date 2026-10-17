"use client";

import { Pin, X } from "lucide-react";
import type { PinnedMessage, Message } from "@/types/chat";
import { getReplyPreviewText } from "@/lib/messageUtils";

interface PinnedMessageBarProps {
  pinnedMessages: PinnedMessage[];
  activeIndex: number;
  onSelectPinned: (pinnedMessage: PinnedMessage, index?: number) => void;
  onUnpin?: (messageId: string) => void;
}

export function getMessagePreviewText(message: Message | undefined): string {
  if (!message) return "";
  return getReplyPreviewText(message, { includeCaption: true });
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
  const previewText = getMessagePreviewText(currentPin.message);
  const maxVisibleSegments = 4;

  const renderSegments = () => {
    if (totalCount === 1) {
      return (
        <div className="w-full h-full rounded-full bg-violet-600 group-hover:scale-y-105 transition-transform" />
      );
    }

    if (totalCount <= maxVisibleSegments) {
      return pinnedMessages.map((pin, i) => {
        const isActive = i === activeIndex;
        return (
          <div
            key={pin.id}
            onClick={(e) => {
              e.stopPropagation();
              onSelectPinned(pin, i);
            }}
            className={`w-full flex-1 rounded-full transition-all duration-200 ${
              isActive
                ? "bg-violet-600 shadow-xs scale-x-110"
                : "bg-violet-300/50 hover:bg-violet-400/80"
            }`}
            title={`Прикріплене #${totalCount - i}`}
          />
        );
      });
    }

    // For > 4 pinned messages, display a 4-segment sliding window with edge blur/fade
    const start = Math.max(
      0,
      Math.min(activeIndex - 1, totalCount - maxVisibleSegments),
    );
    const visibleIndices = Array.from(
      { length: maxVisibleSegments },
      (_, idx) => start + idx,
    );

    return visibleIndices.map((i, idx) => {
      const pin = pinnedMessages[i];
      if (!pin) return null;
      const isActive = i === activeIndex;
      const isTopEdge = idx === 0 && start > 0;
      const isBottomEdge =
        idx === maxVisibleSegments - 1 && start + maxVisibleSegments < totalCount;
      const isEdgeFade = isTopEdge || isBottomEdge;

      return (
        <div
          key={pin.id}
          onClick={(e) => {
            e.stopPropagation();
            onSelectPinned(pin, i);
          }}
          className={`w-full flex-1 rounded-full transition-all duration-200 ${
            isActive
              ? "bg-violet-600 shadow-xs scale-x-110 z-10"
              : isEdgeFade
              ? "bg-violet-400/40 opacity-40 blur-[0.5px] scale-y-75"
              : "bg-violet-300/50 hover:bg-violet-400/80"
          }`}
          title={`Прикріплене #${totalCount - i}`}
        />
      );
    });
  };

  return (
    <div className="px-3 sm:px-4 py-2 border-b border-white/20 bg-violet-50/70 backdrop-blur-xl flex items-center justify-between gap-3 shadow-xs select-none">
      {/* Clickable body for scrolling and cycling */}
      <button
        type="button"
        onClick={() => onSelectPinned(currentPin)}
        className="flex-1 flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
      >
        {/* Telegram-style Segmented Indicator Bar with blur edge transition */}
        <div className="flex flex-col gap-0.5 h-8 w-1 shrink-0 justify-center">
          {renderSegments()}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Pin size={12} className="text-violet-600 shrink-0" />
            <p className="text-[11px] font-semibold text-violet-600 truncate">
              Прикріплене повідомлення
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

      {onUnpin && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onUnpin(currentPin.messageId);
          }}
          className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-violet-100/60 rounded-full transition-colors shrink-0 cursor-pointer"
          aria-label="Відкріпити повідомлення"
          title="Відкріпити повідомлення"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}


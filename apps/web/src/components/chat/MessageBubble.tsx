"use client";

import { memo } from "react";
import { useContextMenu } from "react-contexify";
import { Reply } from "lucide-react";
import type { Message } from "@/types/chat";
import VoiceMessageBubble from "./VoiceMessageBubble";
import VideoMessageBubble from "./VideoMessageBubble";
import MediaImageBubble, { MediaFileBubble } from "./MediaBubble";
import { CONTEXT_MENU_ID } from "@/components/context-window/ContextWindowForChats";
import { setContextMessage } from "@/components/context-window/contextMenuStore";
import MessageReactions from "./MessageReactions";
import { isEmojiOnlyMessage, countEmojis, emojiSizeClass } from "@/lib/emoji";
import { useSwipeToReply } from "@/hooks/useSwipeToReply";
import { formatTime, getReplyPreviewText } from "@/lib/messageUtils";

interface MessageBubbleProps {
  message: Message;
  replyTarget: Message | undefined;
  isSent: boolean;
  currentUserId: string | undefined;
  onToggleReaction: (messageId: string, emoji: string) => void;
  showSender?: boolean;
  isSelecting?: boolean;
  isSelected?: boolean;
  onToggleSelect?: ((messageId: string) => void) | undefined;
  isFirstInGroup?: boolean;
  isLastInGroup?: boolean;
  onImageClick?: ((messageId: string) => void) | undefined;
  onReply?: ((message: Message) => void) | undefined;
  onScrollToMessage?: ((messageId: string) => void) | undefined;
  isHighlighted?: boolean;
}

interface SwipeToReplyWrapperProps {
  children: React.ReactNode;
  onReply?: () => void;
  disabled?: boolean;
}

function SwipeToReplyWrapper({
  children,
  onReply,
  disabled = false,
}: SwipeToReplyWrapperProps) {
  const {
    containerRef,
    offset,
    isSwiping,
    progress,
    hasReachedThreshold,
    pointerHandlers,
  } = useSwipeToReply({
    onReply,
    disabled,
  });

  const circumference = 2 * Math.PI * 14;
  const strokeDashoffset = circumference * (1 - progress);
  const isVisible = progress > 0.02;

  const snapBackTransition = isSwiping
    ? "none"
    : "transform 0.45s cubic-bezier(0.18, 0.89, 0.32, 1.28)";

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-visible touch-pan-y ${
        isSwiping ? "select-none" : ""
      }`}
      {...pointerHandlers}
    >
      <div
        aria-hidden="true"
        className="absolute right-2 top-1/2 flex items-center justify-center pointer-events-none z-10"
        style={{
          opacity: isVisible ? Math.min(1, progress * 1.15) : 0,
          transform: `translateY(-50%) scale(${isVisible ? 0.55 + 0.45 * progress : 0.4})`,
          transition: isSwiping
            ? "none"
            : "opacity 0.28s ease-out, transform 0.42s cubic-bezier(0.18, 0.89, 0.32, 1.28)",
        }}
      >
        <div
          className={`relative w-9 h-9 rounded-full flex items-center justify-center shadow-lg backdrop-blur-xl transition-all duration-200 ${
            hasReachedThreshold
              ? "bg-linear-to-tr from-violet-600 to-fuchsia-600 text-white scale-110 shadow-violet-500/40"
              : "bg-white/95 text-violet-600 border border-violet-100/90 shadow-slate-200/80 scale-100"
          }`}
        >
          <svg
            className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none p-0.5"
            viewBox="0 0 36 36"
          >
            <circle
              cx="18"
              cy="18"
              r="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              className={hasReachedThreshold ? "text-white/30" : "text-violet-200/60"}
            />
            <circle
              cx="18"
              cy="18"
              r="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className={`${
                isSwiping ? "" : "transition-[stroke-dashoffset] duration-300 ease-out"
              } ${hasReachedThreshold ? "text-white" : "text-violet-600"}`}
            />
          </svg>

          <Reply
            size={16}
            className={`shrink-0 relative z-10 -scale-x-100 transition-transform duration-200 ${
              hasReachedThreshold ? "rotate-0" : "-rotate-12"
            }`}
          />
        </div>
      </div>

      <div
        style={{
          transform: `translateX(${offset}px)`,
          transition: snapBackTransition,
        }}
        className={`w-full ${isSwiping ? "select-none will-change-transform" : ""}`}
      >
        {children}
      </div>
    </div>
  );
}

function MessageBubble({
  message,
  replyTarget,
  isSent,
  currentUserId,
  onToggleReaction,
  showSender = false,
  isSelecting = false,
  isSelected = false,
  onToggleSelect,
  isFirstInGroup = true,
  isLastInGroup = true,
  onImageClick,
  onReply,
  onScrollToMessage,
  isHighlighted = false,
}: MessageBubbleProps) {
  const { show } = useContextMenu({ id: CONTEXT_MENU_ID });

  if (message.deletedAt) {
    return null;
  }

  const handleContextMenu = (e: React.MouseEvent) => {
    if (isSelecting) return;
    e.preventDefault();
    setContextMessage(message, isSent);
    show({ event: e, props: { message, isSent } });
  };

  const handleClick = () => {
    if (isSelecting) {
      onToggleSelect?.(message.id);
    }
  };

  const handleSwipeReply = () => {
    if (onReply) {
      onReply(message);
    }
  };

  const handleQuoteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const targetId = message.replyToMessageId || replyTarget?.id;
    if (targetId && onScrollToMessage) {
      onScrollToMessage(targetId);
    }
  };

  if (message.videoUrl) {
    return (
      <SwipeToReplyWrapper onReply={handleSwipeReply} disabled={isSelecting}>
        <div
          className={`flex items-center gap-2 ${isSent ? "flex-row-reverse" : "flex-row"}`}
          onClick={handleClick}
        >
          {isSelecting && (
            <div className={`shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? "bg-violet-500 border-violet-500" : "border-slate-300 bg-white"}`}>
              {isSelected && <span className="text-white text-[10px] font-bold">✓</span>}
            </div>
          )}
          <div className={`transition-all duration-300 ${isSelected ? "opacity-80" : ""} ${isHighlighted ? "ring-2 ring-violet-500 ring-offset-2 ring-offset-white/80 rounded-full shadow-[0_0_24px_rgba(139,92,246,0.45)]" : ""}`}>
            <VideoMessageBubble
              message={message}
              replyTarget={replyTarget}
              isSent={isSent}
              currentUserId={currentUserId}
              onToggleReaction={onToggleReaction}
              showSender={showSender}
              onContextMenu={handleContextMenu}
              onScrollToMessage={onScrollToMessage}
            />
          </div>
        </div>
      </SwipeToReplyWrapper>
    );
  }

  if (message.voiceUrl) {
    return (
      <SwipeToReplyWrapper onReply={handleSwipeReply} disabled={isSelecting}>
        <div
          className={`flex items-center gap-2 ${isSent ? "flex-row-reverse" : "flex-row"}`}
          onClick={handleClick}
        >
          {isSelecting && (
            <div className={`shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? "bg-violet-500 border-violet-500" : "border-slate-300 bg-white"}`}>
              {isSelected && <span className="text-white text-[10px] font-bold">✓</span>}
            </div>
          )}
          <div className={`transition-all duration-300 ${isSelected ? "opacity-80" : ""} ${isHighlighted ? "ring-2 ring-violet-500 ring-offset-2 ring-offset-white/80 rounded-[20px] shadow-[0_0_24px_rgba(139,92,246,0.45)]" : ""}`}>
            <VoiceMessageBubble
              message={message}
              replyTarget={replyTarget}
              isSent={isSent}
              currentUserId={currentUserId}
              onToggleReaction={onToggleReaction}
              showSender={showSender}
              onContextMenu={handleContextMenu}
              onScrollToMessage={onScrollToMessage}
            />
          </div>
        </div>
      </SwipeToReplyWrapper>
    );
  }

  // ---- Media (image or file) bubble ----
  if (message.mediaUrl) {
    const isImage = !!message.mediaUrl.match(/\.(jpe?g|png|gif|webp|svg|heic|heif)(#|\?|$)/i);
    const fileName = message.text || message.mediaUrl.split("/").pop() || "Файл";

    return (
      <SwipeToReplyWrapper onReply={handleSwipeReply} disabled={isSelecting}>
        <div
          className={`flex flex-col ${isSent ? "items-end" : "items-start"} mb-1`}
          onClick={handleClick}
        >
          <div className={`flex items-center gap-2 ${isSent ? "flex-row-reverse" : "flex-row"}`}>
            {isSelecting && (
              <div className={`shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? "bg-violet-500 border-violet-500" : "border-slate-300 bg-white"}`}>
                {isSelected && <span className="text-white text-[10px] font-bold">✓</span>}
              </div>
            )}

            <div
              onContextMenu={handleContextMenu}
              className={`max-w-[min(82vw,320px)] rounded-[20px] overflow-hidden shadow-sm cursor-pointer transition-all duration-300 ${
                isSelected ? "ring-2 ring-violet-400 ring-offset-1" : ""
              } ${
                isHighlighted ? "ring-2 ring-violet-500 ring-offset-2 ring-offset-white/80 shadow-[0_0_24px_rgba(139,92,246,0.45)]" : ""
              } ${
                isSent
                  ? "bg-linear-to-tr from-violet-500 to-rose-400"
                  : "bg-white/80 backdrop-blur-xl border border-white/40"
              }`}
            >
              {isImage ? (
                <MediaImageBubble
                  mediaUrl={message.mediaUrl}
                  isSent={isSent}
                  caption={message.text}
                  onClick={onImageClick ? () => onImageClick(message.id) : undefined}
                />
              ) : (
                <MediaFileBubble
                  mediaUrl={message.mediaUrl}
                  fileName={fileName}
                  isSent={isSent}
                />
              )}

              {/* Reactions + timestamp row */}
              {message.reactions && message.reactions.length > 0 ? (
                <div className={`flex items-end justify-between gap-3 px-2.5 pb-2 pt-1 ${isSent ? "text-white/80" : "text-gray-500/80"}`}>
                  <div>
                    <MessageReactions
                      reactions={message.reactions}
                      currentUserId={currentUserId}
                      isSent={isSent}
                      onToggleReaction={(emoji) => onToggleReaction(message.id, emoji)}
                    />
                  </div>
                  <span className="text-[10px] font-medium leading-none whitespace-nowrap mb-0.5">
                    {formatTime(message.createdAt)}
                    {message.editedAt && !message.deletedAt ? " · ред." : ""}
                  </span>
                </div>
              ) : (
                <div className={`flex justify-end px-2.5 pb-1.5 pt-0 ${isSent ? "text-white/70" : "text-gray-500/80"}`}>
                  <span className="text-[10px] font-medium">{formatTime(message.createdAt)}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </SwipeToReplyWrapper>
    );
  }

  const text = message.deletedAt
    ? ""
    : message.text ?? "[Зашифроване повідомлення]";
  const replySource = replyTarget ?? message.replyToMessageId;
  const canShowReplyPreview = Boolean(
    message.replyToMessageId && replySource && (typeof replySource === "string" || !replySource.deletedAt),
  );
  const replySourceObj = typeof replySource === "object" ? replySource : undefined;

  // Emoji-only detection (Telegram-style rendering)
  const emojiOnly = !canShowReplyPreview && isEmojiOnlyMessage(text);
  const emojiCount = emojiOnly ? countEmojis(text) : 0;

  const radiusClasses = isSent
    ? `rounded-[20px] ${!isFirstInGroup ? "rounded-tr-[4px]" : ""} ${!isLastInGroup ? "rounded-br-[4px]" : "rounded-br-[4px]"}`
    : `rounded-[20px] ${!isFirstInGroup ? "rounded-tl-[4px]" : ""} ${!isLastInGroup ? "rounded-bl-[4px]" : "rounded-bl-[4px]"}`;

  // ── Emoji-only message: no bubble, large emoji ──
  if (emojiOnly) {
    const hasReactions = message.reactions && message.reactions.length > 0;
    const timestampEl = (
      <span className="text-[10px] font-medium leading-none whitespace-nowrap text-gray-400/90">
        {formatTime(message.createdAt)}
        {message.editedAt && !message.deletedAt ? " · ред." : ""}
      </span>
    );

    return (
      <SwipeToReplyWrapper onReply={handleSwipeReply} disabled={isSelecting}>
        <div
          className={`flex flex-col ${isSent ? "items-end" : "items-start"} mb-1`}
          onClick={handleClick}
        >
          <div className={`flex items-center gap-2 w-full ${isSent ? "flex-row-reverse" : "flex-row"}`}>
            {isSelecting && (
              <div
                className={`shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all cursor-pointer ${isSelected ? "bg-violet-500 border-violet-500" : "border-slate-300 bg-white"
                  }`}
              >
                {isSelected && <span className="text-white text-[10px] font-bold">✓</span>}
              </div>
            )}

            <div
              onContextMenu={handleContextMenu}
              className={`flex flex-col select-none cursor-pointer transition-all duration-300 p-1.5 rounded-2xl ${
                isHighlighted ? "ring-2 ring-violet-500 ring-offset-2 ring-offset-white/80 bg-violet-100/60 shadow-[0_0_20px_rgba(139,92,246,0.4)]" : ""
              } ${isSent ? "items-end" : "items-start"}`}
            >
              <span className={`${emojiSizeClass(emojiCount)} transition-transform hover:scale-105 active:scale-95`}>
                {text}
              </span>

              {hasReactions ? (
                <div className="flex items-center gap-2 mt-1">
                  <MessageReactions
                    reactions={message.reactions!}
                    currentUserId={currentUserId}
                    isSent={isSent}
                    onToggleReaction={(emoji) => onToggleReaction(message.id, emoji)}
                  />
                  {timestampEl}
                </div>
              ) : (
                <div className="mt-0.5">{timestampEl}</div>
              )}
            </div>
          </div>
        </div>
      </SwipeToReplyWrapper>
    );
  }

  // ── Standard text message bubble ──
  return (
    <SwipeToReplyWrapper onReply={handleSwipeReply} disabled={isSelecting}>
      <div
        className={`flex flex-col ${isSent ? "items-end" : "items-start"} mb-1`}
        onClick={handleClick}
      >
        <div className={`flex items-center gap-2 w-full ${isSent ? "flex-row-reverse" : "flex-row"}`}>
          {isSelecting && (
            <div
              className={`shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all cursor-pointer ${isSelected ? "bg-violet-500 border-violet-500" : "border-slate-300 bg-white"
                }`}
            >
              {isSelected && <span className="text-white text-[10px] font-bold">✓</span>}
            </div>
          )}

          <div className={`flex ${isSent ? "justify-end" : "justify-start"} flex-1`}>
            <div
              onContextMenu={handleContextMenu}
              className={`max-w-[min(82vw,420px)] sm:max-w-md min-w-[60px] px-3.5 py-2 shadow-sm flex flex-col relative transition-all duration-300 cursor-pointer ${isSelected ? "ring-2 ring-violet-400 ring-offset-1" : ""
                } ${isHighlighted ? "ring-2 ring-violet-500 ring-offset-2 ring-offset-white/80 shadow-[0_0_24px_rgba(139,92,246,0.45)]" : ""
                } ${radiusClasses} ${isSent
                  ? "bg-linear-to-tr from-violet-500 to-rose-400 text-white"
                  : "bg-white/80 backdrop-blur-xl border border-white/40 text-gray-800"
                }`}
            >
              {!isSent && showSender && (
                <p className="text-[11px] font-semibold text-violet-600 mb-0.5">
                  {message.sender?.username}
                </p>
              )}

              {canShowReplyPreview && (
                <div
                  onClick={handleQuoteClick}
                  className={`mb-1.5 rounded-xl px-2.5 py-1.5 cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all select-none ${isSent
                      ? "bg-white/14 border-l-[3px] border-white/80"
                      : "bg-slate-100/80 border-l-[3px] border-violet-500"
                    }`}
                >
                  <p
                    className={`text-[11px] font-semibold ${isSent ? "text-white/90" : "text-violet-600"
                      }`}
                  >
                    {replySourceObj?.sender?.username ?? "Повідомлення"}
                  </p>
                  <p
                    className={`text-[12px] truncate ${isSent ? "text-white/80" : "text-slate-600"
                      }`}
                  >
                    {getReplyPreviewText(replySourceObj)}
                  </p>
                </div>
              )}

              <div className="flex flex-col relative">
                <span className="text-[15px] leading-snug break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
                  {text}
                  {(!message.reactions || message.reactions.length === 0) && (
                    <span className="inline-block w-16 h-1" />
                  )}
                </span>

                {(!message.reactions || message.reactions.length === 0) && (
                  <span
                    className={`absolute bottom-0 right-0 text-[10px] font-medium leading-none ${isSent ? "text-white/80" : "text-gray-500/80"
                      }`}
                  >
                    {formatTime(message.createdAt)}
                    {message.editedAt && !message.deletedAt ? " · ред." : ""}
                  </span>
                )}

                {/* Reactions inside the bubble flow */}
                {message.reactions && message.reactions.length > 0 && (
                  <div className="flex items-end justify-between gap-3 mt-1.5 -mb-0.5">
                    <div className="-ml-1">
                      <MessageReactions
                        reactions={message.reactions}
                        currentUserId={currentUserId}
                        isSent={isSent}
                        onToggleReaction={(emoji) => onToggleReaction(message.id, emoji)}
                      />
                    </div>
                    <span
                      className={`text-[10px] font-medium leading-none whitespace-nowrap mb-0.5 ${isSent ? "text-white/80" : "text-gray-500/80"
                        }`}
                    >
                      {formatTime(message.createdAt)}
                      {message.editedAt && !message.deletedAt ? " · ред." : ""}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </SwipeToReplyWrapper>
  );
}

export default memo(MessageBubble);


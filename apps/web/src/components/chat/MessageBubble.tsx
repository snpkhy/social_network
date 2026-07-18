import { useContextMenu } from "react-contexify";
import type { Message, MessageReplyPreview } from "@/types/chat";
import VoiceMessageBubble from "./VoiceMessageBubble";
import VideoMessageBubble from "./VideoMessageBubble";
import MediaImageBubble, { MediaFileBubble } from "./MediaBubble";
import { CONTEXT_MENU_ID } from "@/components/context-window/ContextWindowForChats";
import { setContextMessage } from "@/components/context-window/contextMenuStore";
import MessageReactions from "./MessageReactions";
import { isEmojiOnlyMessage, countEmojis, emojiSizeClass } from "@/lib/emoji";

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
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getReplyPreviewText(replyTarget?: Message | MessageReplyPreview | null) {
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
    const isImage = replyTarget.mediaUrl.match(/\.(jpe?g|png|gif|webp|svg|heic|heif)(#|\?|$)/i);
    return isImage ? "🖼️ Зображення" : "📎 Файл";
  }

  if (replyTarget.text?.trim()) {
    return replyTarget.text;
  }

  return "[Зашифроване повідомлення]";
}

export default function MessageBubble({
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

  if (message.videoUrl) {
    return (
      <div
        className={`flex items-center gap-2 ${isSent ? "flex-row-reverse" : "flex-row"}`}
        onClick={handleClick}
      >
        {isSelecting && (
          <div className={`shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? "bg-violet-500 border-violet-500" : "border-slate-300 bg-white"}`}>
            {isSelected && <span className="text-white text-[10px] font-bold">✓</span>}
          </div>
        )}
        <div className={`flex-1 transition-all ${isSelected ? "opacity-80" : ""}`}>
          <VideoMessageBubble
            message={message}
            replyTarget={replyTarget}
            isSent={isSent}
            currentUserId={currentUserId}
            onToggleReaction={onToggleReaction}
            showSender={showSender}
            onContextMenu={handleContextMenu}
          />
        </div>
      </div>
    );
  }

  if (message.voiceUrl) {
    return (
      <div
        className={`flex items-center gap-2 ${isSent ? "flex-row-reverse" : "flex-row"}`}
        onClick={handleClick}
      >
        {isSelecting && (
          <div className={`shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? "bg-violet-500 border-violet-500" : "border-slate-300 bg-white"}`}>
            {isSelected && <span className="text-white text-[10px] font-bold">✓</span>}
          </div>
        )}
        <div className={`flex-1 transition-all ${isSelected ? "opacity-80" : ""}`}>
          <VoiceMessageBubble
            message={message}
            replyTarget={replyTarget}
            isSent={isSent}
            currentUserId={currentUserId}
            onToggleReaction={onToggleReaction}
            showSender={showSender}
            onContextMenu={handleContextMenu}
          />
        </div>
      </div>
    );
  }

  // ---- Media (image or file) bubble ----
  if (message.mediaUrl) {
    const isImage = !!message.mediaUrl.match(/\.(jpe?g|png|gif|webp|svg|heic|heif)(#|\?|$)/i);
    const fileName = message.text || message.mediaUrl.split("/").pop() || "Файл";

    return (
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
            className={`max-w-[min(82vw,320px)] rounded-[20px] overflow-hidden shadow-sm cursor-pointer transition-all ${
              isSelected ? "ring-2 ring-violet-400 ring-offset-1" : ""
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
    );
  }

  const text = message.deletedAt
    ? ""
    : message.text ?? "[Зашифроване повідомлення]";
  const replySource = replyTarget ?? message.replyToMessage;
  const canShowReplyPreview = Boolean(
    message.replyToMessageId && replySource && !replySource.deletedAt,
  );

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
              className={`max-w-[min(82vw,420px)] sm:max-w-md flex flex-col cursor-pointer transition-all ${
                isSelected ? "opacity-80" : ""
              }`}
            >
              {!isSent && showSender && (
                <p className="text-[11px] font-semibold text-violet-600 mb-0.5">
                  {message.sender?.username}
                </p>
              )}

              <div className="flex flex-col">
                <span className={`break-words whitespace-pre-wrap [overflow-wrap:anywhere] ${emojiSizeClass(emojiCount)}`}>
                  {text}
                </span>

                {hasReactions ? (
                  <div className="flex items-end justify-between gap-3 mt-1">
                    <div>
                      <MessageReactions
                        reactions={message.reactions!}
                        currentUserId={currentUserId}
                        isSent={isSent}
                        onToggleReaction={(emoji) => onToggleReaction(message.id, emoji)}
                      />
                    </div>
                    {timestampEl}
                  </div>
                ) : (
                  <div className={`flex mt-0.5 ${isSent ? "justify-end" : "justify-start"}`}>
                    {timestampEl}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Regular text message: standard bubble ──
  return (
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
            className={`max-w-[min(82vw,420px)] sm:max-w-md min-w-[60px] px-3.5 py-2 shadow-sm flex flex-col relative transition-all cursor-pointer ${isSelected ? "ring-2 ring-violet-400 ring-offset-1" : ""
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
                className={`mb-1.5 rounded-xl px-2.5 py-1.5 ${isSent
                    ? "bg-white/14 border-l-[3px] border-white/80"
                    : "bg-slate-100/80 border-l-[3px] border-violet-500"
                  }`}
              >
                <p
                  className={`text-[11px] font-semibold ${isSent ? "text-white/90" : "text-violet-600"
                    }`}
                >
                  {replySource?.sender?.username ?? "Повідомлення"}
                </p>
                <p
                  className={`text-[12px] truncate ${isSent ? "text-white/80" : "text-slate-600"
                    }`}
                >
                  {getReplyPreviewText(replySource)}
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
  );
}


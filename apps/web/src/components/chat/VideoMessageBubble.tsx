"use client";

import React, { useEffect, useRef, useState } from "react";
import { Play, Pause } from "lucide-react";
import type { Message, MessageReplyPreview } from "@/types/chat";
import MessageReactions from "./MessageReactions";

interface VideoMessageBubbleProps {
  message: Message;
  replyTarget: Message | undefined;
  isSent: boolean;
  currentUserId: string | undefined;
  onToggleReaction: (messageId: string, emoji: string) => void;
  showSender?: boolean;
  onContextMenu?: (e: React.MouseEvent) => void;
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function getReplyPreviewText(
  replyTarget?: Message | MessageReplyPreview | null,
) {
  if (!replyTarget) return "Повідомлення";
  if (replyTarget.videoUrl) return "📹 Відеоповідомлення";
  if (replyTarget.voiceUrl) return "🎤 Голосове повідомлення";
  if (replyTarget.text?.trim()) return replyTarget.text;
  return "[Зашифроване повідомлення]";
}

export default function VideoMessageBubble({
  message,
  replyTarget,
  isSent,
  currentUserId,
  onToggleReaction,
  showSender = false,
  onContextMenu,
}: VideoMessageBubbleProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const durationMs = message.videoDurationMs || 0;
  const replySource = replyTarget ?? message.replyToMessage;
  const canShowReplyPreview = Boolean(
    message.replyToMessageId && replySource && !replySource.deletedAt,
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => setIsPlaying(false);
    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);
    video.addEventListener("ended", handleEnded);
    return () => {
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("ended", handleEnded);
    };
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) {
      video.pause();
    } else {
      video.play().catch(console.error);
    }
  };

  if (message.deletedAt) return null;
  if (!message.videoUrl) return null;

  const reactions = message.reactions ?? [];

  return (
    <div className={`flex flex-col ${isSent ? "items-end" : "items-start"}`}>
      <div
        onContextMenu={onContextMenu}
        className="relative inline-flex flex-col gap-1.5"
      >
        {!isSent && showSender && (
          <p className="text-xs font-semibold text-violet-600 ml-1">
            {message.sender?.username}
          </p>
        )}

        {canShowReplyPreview && (
          <div
            className={`rounded-xl px-2.5 py-1.5 max-w-[60vw] sm:max-w-[280px] ${
              isSent
                ? "bg-violet-500/15 border-l-[3px] border-violet-400"
                : "bg-slate-100/80 border-l-[3px] border-violet-500"
            }`}
          >
            <p className="text-[11px] font-semibold text-violet-600">
              {replySource?.sender?.username ?? "Повідомлення"}
            </p>
            <p className="text-[12px] truncate text-slate-600">
              {getReplyPreviewText(replySource)}
            </p>
          </div>
        )}

        <div
          className="relative w-44 h-44 sm:w-56 sm:h-56 rounded-full overflow-hidden bg-black shadow-lg ring-1 ring-white/40 cursor-pointer group"
          onClick={togglePlay}
        >
          <video
            ref={videoRef}
            src={message.videoUrl}
            playsInline
            preload="metadata"
            className="w-full h-full object-cover"
          />

          {/* Play / pause overlay */}
          <div
            className={`absolute inset-0 flex items-center justify-center transition-opacity ${
              isPlaying
                ? "opacity-0 group-hover:opacity-100 bg-black/30"
                : "opacity-100 bg-black/30"
            }`}
          >
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/85 backdrop-blur-sm flex items-center justify-center text-violet-700 shadow-lg">
              {isPlaying ? (
                <Pause size={20} fill="currentColor" />
              ) : (
                <Play size={22} fill="currentColor" className="translate-x-0.5" />
              )}
            </div>
          </div>

          {/* Duration + sent time chip */}
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-sm text-white text-[11px] font-medium tabular-nums whitespace-nowrap">
            {formatDuration(durationMs)} · {formatTime(message.createdAt)}
            {message.editedAt && !message.deletedAt ? " · ред." : ""}
          </div>
        </div>

        {reactions.length > 0 && (
          <div className={`${isSent ? "self-end" : "self-start"} -mt-0.5`}>
            <MessageReactions
              reactions={reactions}
              currentUserId={currentUserId}
              isSent={isSent}
              onToggleReaction={(emoji) => onToggleReaction(message.id, emoji)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

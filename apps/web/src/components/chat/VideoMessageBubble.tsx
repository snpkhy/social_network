"use client";

import React, { useEffect, useRef, useState } from "react";
import { Play, Pause, Loader2, VideoOff } from "lucide-react";
import type { Message } from "@/types/chat";
import MessageReactions from "./MessageReactions";
import { useDecryptedMedia } from "@/hooks/useDecryptedMedia";
import { useMediaPlayability } from "@/hooks/useMediaPlayability";
import { formatTime, getReplyPreviewText } from "@/lib/messageUtils";

interface VideoMessageBubbleProps {
  message: Message;
  replyTarget: Message | undefined;
  isSent: boolean;
  currentUserId: string | undefined;
  onToggleReaction: (messageId: string, emoji: string) => void;
  showSender?: boolean;
  onContextMenu?: (e: React.MouseEvent) => void;
  onScrollToMessage?: ((messageId: string) => void) | undefined;
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function VideoMessageBubble({
  message,
  replyTarget,
  isSent,
  currentUserId,
  onToggleReaction,
  showSender = false,
  onContextMenu,
  onScrollToMessage,
}: VideoMessageBubbleProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const durationMs = message.videoDurationMs || 0;
  const replySource = replyTarget ?? message.replyToMessage;
  const canShowReplyPreview = Boolean(
    message.replyToMessageId && replySource && !replySource.deletedAt,
  );

  const { mediaUrl: videoUrl, mimeType, isLoading, error } = useDecryptedMedia(
    message.videoUrl,
    message.encryptionIv,
    {
      chatId: message.chatId,
      keyVersion: message.keyVersion,
      currentUserId,
      fallbackMimeType: "video/webm",
    },
  );

  const { cannotPlay, handleMediaError, play } = useMediaPlayability(videoUrl, mimeType);
  const isUnavailable = isLoading || !!error || cannotPlay;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      setRemainingMs(null);
      video.currentTime = 0;
    };
    const handleTimeUpdate = () => {
      // WebM from MediaRecorder often reports Infinity duration —
      // fall back to the duration we stored alongside the message.
      const totalSec = Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : durationMs / 1000;
      if (totalSec > 0) {
        setProgress(Math.min(1, video.currentTime / totalSec));
        setRemainingMs(Math.max(0, (totalSec - video.currentTime) * 1000));
      }
    };

    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);
    video.addEventListener("ended", handleEnded);
    video.addEventListener("timeupdate", handleTimeUpdate);
    return () => {
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("timeupdate", handleTimeUpdate);
    };
  }, [videoUrl, durationMs]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video || isUnavailable) return;
    if (isPlaying) {
      video.pause();
    } else {
      play(video);
    }
  };

  if (message.deletedAt) return null;
  if (!message.videoUrl) return null;

  const reactions = message.reactions ?? [];
  const showRing = isPlaying || progress > 0;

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
            onClick={(e) => {
              e.stopPropagation();
              const targetId = message.replyToMessageId || replyTarget?.id;
              if (targetId && onScrollToMessage) {
                onScrollToMessage(targetId);
              }
            }}
            className={`rounded-xl px-2.5 py-1.5 max-w-[60vw] sm:max-w-[280px] cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all select-none ${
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

        <div className="relative w-44 h-44 sm:w-56 sm:h-56">
          <div
            className={`relative w-full h-full rounded-full overflow-hidden bg-black shadow-lg ring-1 ring-white/40 group ${
              isUnavailable ? "cursor-default" : "cursor-pointer"
            }`}
            onClick={togglePlay}
            role="button"
            aria-label={isPlaying ? "Пауза" : "Відтворити відеоповідомлення"}
            aria-disabled={isUnavailable}
          >
            {videoUrl && !error && !cannotPlay && (
              <video
                ref={videoRef}
                src={videoUrl}
                playsInline
                preload="metadata"
                className="w-full h-full object-cover"
                onError={handleMediaError}
              />
            )}

            {/* Loading state */}
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-violet-900/60 to-fuchsia-900/60">
                <Loader2 size={28} className="animate-spin text-white/80" />
              </div>
            )}

            {/* Error state */}
            {error && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-800 to-slate-900">
                <VideoOff size={24} className="text-rose-400" />
                <span className="text-rose-300 text-[11px] font-medium px-4 text-center">
                  Не вдалося розшифрувати
                </span>
              </div>
            )}

            {/* Can't decode on this browser (e.g. WebM on iOS) */}
            {cannotPlay && (
              <div
                role="status"
                className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-800 to-slate-900"
              >
                <VideoOff size={24} className="text-slate-300" />
                <span className="text-slate-200 text-[11px] font-medium px-6 text-center">
                  Не відтворюється на цьому пристрої
                </span>
              </div>
            )}

            {/* Play / pause overlay */}
            {!isUnavailable && (
              <div
                className={`absolute inset-0 flex items-center justify-center transition-opacity duration-200 ${
                  isPlaying
                    ? "opacity-0 group-hover:opacity-100 bg-black/25"
                    : "opacity-100 bg-black/30"
                }`}
              >
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/85 backdrop-blur-sm flex items-center justify-center text-violet-700 shadow-lg transition-transform group-hover:scale-105">
                  {isPlaying ? (
                    <Pause size={20} fill="currentColor" />
                  ) : (
                    <Play size={22} fill="currentColor" className="translate-x-0.5" />
                  )}
                </div>
              </div>
            )}

            {/* Duration / remaining time + sent time chip */}
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-sm text-white text-[11px] font-medium tabular-nums whitespace-nowrap">
              {showRing && remainingMs !== null
                ? formatDuration(remainingMs)
                : `${formatDuration(durationMs)} · ${formatTime(message.createdAt)}`}
            </div>
          </div>

          {/* Playback progress ring around the circle */}
          {showRing && (
            <svg
              className="absolute -inset-1 w-[calc(100%+8px)] h-[calc(100%+8px)] -rotate-90 pointer-events-none"
              viewBox="0 0 100 100"
            >
              <circle
                cx="50" cy="50" r="48.5"
                fill="none"
                stroke="rgba(255,255,255,0.25)"
                strokeWidth="2.5"
              />
              <circle
                cx="50" cy="50" r="48.5"
                fill="none"
                stroke="url(#video-note-progress-gradient)"
                strokeWidth="2.5"
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray="100"
                strokeDashoffset={100 - progress * 100}
                style={{ transition: "stroke-dashoffset 200ms linear" }}
              />
              <defs>
                <linearGradient id="video-note-progress-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#8B5CF6" />
                  <stop offset="100%" stopColor="#D946EF" />
                </linearGradient>
              </defs>
            </svg>
          )}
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

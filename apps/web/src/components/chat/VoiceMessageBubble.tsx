"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { Play, Pause, Loader2 } from "lucide-react";
import type { Message } from "@/types/chat";
import MessageReactions from "./MessageReactions";
import { useDecryptedMedia } from "@/hooks/useDecryptedMedia";
import { useMediaPlayability } from "@/hooks/useMediaPlayability";
import { formatTime, getReplyPreviewText } from "@/lib/messageUtils";

interface VoiceMessageBubbleProps {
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
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function VoiceMessageBubble({
  message,
  replyTarget,
  isSent,
  currentUserId,
  onToggleReaction,
  showSender = false,
  onContextMenu,
  onScrollToMessage,
}: VoiceMessageBubbleProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [durationMs, setDurationMs] = useState(message.voiceDurationMs ?? 0);

  const { mediaUrl: audioUrl, mimeType, isLoading, error } = useDecryptedMedia(
    message.voiceUrl,
    message.encryptionIv,
    {
      chatId: message.chatId,
      keyVersion: message.keyVersion,
      currentUserId,
      fallbackMimeType: "audio/webm",
    },
  );

  const { cannotPlay, handleMediaError, play } = useMediaPlayability(audioUrl, mimeType);
  const isUnavailable = isLoading || !!error || cannotPlay;

  const replySource = replyTarget ?? message.replyToMessage;
  const canShowReplyPreview = Boolean(
    message.replyToMessageId && replySource && !replySource.deletedAt,
  );
  const replySourceObj = replySource;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDurationMs(Math.round(audio.duration * 1000));
      } else if (message.voiceDurationMs && message.voiceDurationMs > 0) {
        setDurationMs(message.voiceDurationMs);
      }
    };
    const handleTimeUpdate = () => {
      setCurrentTimeMs(Math.round(audio.currentTime * 1000));
    };
    const handlePlay = () => {
      setIsPlaying(true);
    };
    const handlePause = () => {
      setIsPlaying(false);
    };
    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTimeMs(0);
    };

    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("ended", handleEnded);

    return () => {
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("ended", handleEnded);
    };
  }, [audioUrl, message.voiceDurationMs]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || isUnavailable) return;

    if (isPlaying) {
      audio.pause();
    } else {
      play(audio);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    const progressEl = progressRef.current;
    if (
      !audio ||
      !progressEl ||
      !Number.isFinite(durationMs) ||
      durationMs <= 0 ||
      isUnavailable
    ) {
      return;
    }

    const rect = progressEl.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    const percentage = Math.max(0, Math.min(1, clickX / width));
    const seekTimeSec = (percentage * durationMs) / 1000;

    audio.currentTime = seekTimeSec;
    setCurrentTimeMs(Math.round(seekTimeSec * 1000));
  };

  const waveform = useMemo(() => {
    let hash = 0;
    const id = message.id || "temp";
    for (let i = 0; i < id.length; i++) {
      hash = id.charCodeAt(i) + ((hash << 5) - hash);
    }
    const bars = [];
    const count = 35;
    for (let i = 0; i < count; i++) {
      const x = Math.sin(hash + i) * 10000;
      bars.push(0.3 + Math.abs(x - Math.floor(x)) * 0.7);
    }
    return bars;
  }, [message.id]);

  if (message.deletedAt) {
    return null;
  }

  const progress = durationMs > 0 ? (currentTimeMs / durationMs) * 100 : 0;

  return (
    <div className={`flex flex-col ${isSent ? "items-end" : "items-start"}`}>
      <div className={`flex ${isSent ? "justify-end" : "justify-start"} w-full`}>
        <div
          onContextMenu={onContextMenu}
          className={`max-w-[min(84vw,360px)] sm:max-w-sm w-56 md:w-64 px-2.5 py-2 rounded-[20px] shadow-sm flex flex-col gap-1 ${
            isSent
              ? "bg-linear-to-r from-violet-400 to-rose-400 text-white rounded-br-md"
              : "bg-white/70 backdrop-blur-xl border border-white/40 text-gray-800 rounded-bl-md shadow-md"
          }`}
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
                const targetId = message.replyToMessageId;
                if (targetId && onScrollToMessage) {
                  onScrollToMessage(targetId);
                }
              }}
              className={`mb-1 rounded-xl px-2.5 py-1.5 cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all select-none ${
                isSent
                  ? "bg-white/14 border-l-[3px] border-white/80"
                  : "bg-slate-100/80 border-l-[3px] border-violet-500"
              }`}
            >
              <p
                className={`text-[11px] font-semibold ${
                  isSent ? "text-white/90" : "text-violet-600"
                }`}
              >
                {replySourceObj?.sender?.username ?? "Повідомлення"}
              </p>
              <p
                className={`text-[12px] truncate ${
                  isSent ? "text-white/80" : "text-slate-600"
                }`}
              >
                {getReplyPreviewText(replySourceObj)}
              </p>
            </div>
          )}

          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              onClick={togglePlay}
              disabled={isUnavailable}
              aria-label={isPlaying ? "Пауза" : "Відтворити голосове повідомлення"}
              className={`flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full transition-colors shadow-sm disabled:opacity-70 disabled:cursor-not-allowed ${
                isSent
                  ? "bg-white/20 hover:bg-white/30 text-white"
                  : "bg-violet-100 hover:bg-violet-200 text-violet-600"
              }`}
            >
              {isLoading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : isPlaying ? (
                <Pause size={16} fill="currentColor" />
              ) : (
                <Play
                  size={16}
                  fill="currentColor"
                  className="translate-x-0.5"
                />
              )}
            </button>

            <div className="flex-1 min-w-0 flex flex-col justify-center">
              {/* Custom Waveform Progress */}
              <div
                ref={progressRef}
                className={`flex items-end gap-[2px] h-5 w-full ${isUnavailable ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
                onClick={handleSeek}
              >
                {waveform.map((heightPerc, i) => {
                  const isActive = (i / waveform.length) * 100 <= progress;
                  return (
                    <div
                      key={i}
                      className={`flex-1 rounded-full transition-colors duration-100 ${
                        isActive
                          ? isSent
                            ? "bg-white"
                            : "bg-violet-500"
                          : isSent
                            ? "bg-white/30"
                            : "bg-black/10"
                      }`}
                      style={{ height: `${heightPerc * 100}%`, minHeight: "3px" }}
                    />
                  );
                })}
              </div>

              <div className="flex justify-between items-center text-[11px] opacity-80 mt-0.5 font-medium px-0.5">
                <span>{formatDuration(durationMs)}</span>
                {(!message.reactions || message.reactions.length === 0) && (
                  <span>
                    {formatTime(message.createdAt)}
                    {message.editedAt && !message.deletedAt ? " · ред." : ""}
                  </span>
                )}
              </div>
            </div>
          </div>

          {error && (
            <p className={`text-[10px] mt-1 font-medium px-1 ${isSent ? "text-rose-200" : "text-red-500"}`}>
              Помилка дешифрування
            </p>
          )}

          {cannotPlay && (
            <p
              role="status"
              className={`text-[10px] mt-1 font-medium px-1 ${isSent ? "text-white/85" : "text-slate-500"}`}
            >
              Не відтворюється на цьому пристрої
            </p>
          )}

          {audioUrl && (
            <audio
              ref={audioRef}
              src={audioUrl}
              preload="metadata"
              onError={handleMediaError}
            />
          )}

          {/* Reactions inside the bubble flow */}
          {message.reactions && message.reactions.length > 0 && (
            <div className="flex items-end justify-between gap-3 mt-1.5 -mb-0.5 px-0.5">
              <div className="-ml-1">
                <MessageReactions
                  reactions={message.reactions}
                  currentUserId={currentUserId}
                  isSent={isSent}
                  onToggleReaction={(emoji) => onToggleReaction(message.id, emoji)}
                />
              </div>
              <span
                className={`text-[10px] font-medium leading-none whitespace-nowrap mb-0.5 ${
                  isSent ? "text-white/80" : "text-gray-500/80"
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
  );
}

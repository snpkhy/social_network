"use client";

import React, { useState, useRef, useEffect } from "react";
import { Play, Pause } from "lucide-react";
import type { Message, MessageReplyPreview } from "@/types/chat";
import MessageReactions from "./MessageReactions";

interface VoiceMessageBubbleProps {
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

function getReplyPreviewText(replyTarget?: Message | MessageReplyPreview | null) {
  if (!replyTarget) {
    return "Повідомлення";
  }

  if (replyTarget.voiceUrl) {
    return "🎤 Голосове повідомлення";
  }

  if (replyTarget.text?.trim()) {
    return replyTarget.text;
  }

  return "[Зашифроване повідомлення]";
}

export default function VoiceMessageBubble({
  message,
  replyTarget,
  isSent,
  currentUserId,
  onToggleReaction,
  showSender = false,
  onContextMenu,
}: VoiceMessageBubbleProps) {
  if (message.deletedAt) {
    return null;
  }

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const durationMs = message.voiceDurationMs || 0;
  const replySource = replyTarget ?? message.replyToMessage;
  const canShowReplyPreview = Boolean(
    message.replyToMessageId && replySource && !replySource.deletedAt,
  );

  // Generate a deterministic pseudo-random waveform based on message.id
  const waveform = React.useMemo(() => {
    let hash = 0;
    const id = message.id || "temp";
    for (let i = 0; i < id.length; i++) {
      hash = id.charCodeAt(i) + ((hash << 5) - hash);
    }
    const bars = [];
    const count = 35; // Number of bars to display
    for (let i = 0; i < count; i++) {
      const x = Math.sin(hash + i) * 10000;
      bars.push(0.3 + Math.abs(x - Math.floor(x)) * 0.7);
    }
    return bars;
  }, [message.id]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const updateProgress = () => {
      if (audio.duration) {
        setProgress((audio.currentTime / audio.duration) * 100);
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setProgress(0);
    };

    const handlePause = () => setIsPlaying(false);
    const handlePlay = () => setIsPlaying(true);

    audio.addEventListener("timeupdate", updateProgress);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("play", handlePlay);

    return () => {
      audio.removeEventListener("timeupdate", updateProgress);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("play", handlePlay);
    };
  }, []);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(console.error);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !progressRef.current) return;
    const rect = progressRef.current.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    audioRef.current.currentTime = percent * audioRef.current.duration;
    setProgress(percent * 100);
  };

  return (
    <div className={`flex flex-col ${isSent ? "items-end" : "items-start"}`}>
      <div className={`flex ${isSent ? "justify-end" : "justify-start"} w-full`}>
        <div
          onContextMenu={onContextMenu}
          className={`max-w-[min(84vw,380px)] sm:max-w-sm w-64 md:w-72 px-3 py-2.5 rounded-[22px] shadow-sm flex flex-col gap-1 ${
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
              className={`mb-1 rounded-xl px-2.5 py-1.5 ${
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
                {replySource?.sender?.username ?? "Повідомлення"}
              </p>
              <p
                className={`text-[12px] truncate ${
                  isSent ? "text-white/80" : "text-slate-600"
                }`}
              >
                {getReplyPreviewText(replySource)}
              </p>
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              onClick={togglePlay}
              className={`flex-shrink-0 w-11 h-11 flex items-center justify-center rounded-full transition-colors shadow-sm ${
                isSent
                  ? "bg-white/20 hover:bg-white/30 text-white"
                  : "bg-violet-100 hover:bg-violet-200 text-violet-600"
              }`}
            >
              {isPlaying ? (
                <Pause size={20} fill="currentColor" />
              ) : (
                <Play
                  size={20}
                  fill="currentColor"
                  className="translate-x-0.5"
                />
              )}
            </button>

            <div className="flex-1 flex flex-col justify-center">
              {/* Custom Waveform Progress */}
              <div
                ref={progressRef}
                className="flex items-end gap-[2px] h-6 w-full cursor-pointer py-1"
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

          {message.voiceUrl && (
            <audio ref={audioRef} src={message.voiceUrl} preload="metadata" />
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

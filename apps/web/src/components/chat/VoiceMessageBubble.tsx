"use client";

import { useState, useRef, useEffect } from "react";
import { Play, Pause } from "lucide-react";
import type { Message } from "@/types/chat";

interface VoiceMessageBubbleProps {
  message: Message;
  isSent: boolean;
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

export default function VoiceMessageBubble({ message, isSent }: VoiceMessageBubbleProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const durationMs = message.voiceDurationMs || 0;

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

    audio.addEventListener("timeupdate", updateProgress);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("pause", () => setIsPlaying(false));
    audio.addEventListener("play", () => setIsPlaying(true));

    return () => {
      audio.removeEventListener("timeupdate", updateProgress);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("pause", () => setIsPlaying(false));
      audio.removeEventListener("play", () => setIsPlaying(true));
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
    <div className={`flex ${isSent ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-xs sm:max-w-sm min-w-[200px] px-4 py-3 rounded-2xl shadow-xl backdrop-blur-xl flex flex-col gap-2 ${
          isSent
            ? "bg-linear-to-r from-violet-400 to-rose-400 text-white rounded-br-md"
            : "bg-white/50 border border-white/30 text-gray-800 rounded-bl-md"
        }`}
      >
        {!isSent && (
          <p className="text-xs font-semibold text-violet-600">
            {message.sender?.username}
          </p>
        )}

        <div className="flex items-center gap-3">
          <button
            onClick={togglePlay}
            className={`flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-full transition-colors ${
              isSent
                ? "bg-white/20 hover:bg-white/30 text-white"
                : "bg-violet-100 hover:bg-violet-200 text-violet-600"
            }`}
          >
            {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-1" />}
          </button>

          <div className="flex-1 flex flex-col justify-center gap-1">
            {/* Custom Progress Bar */}
            <div
              ref={progressRef}
              className="relative w-full h-2 rounded-full cursor-pointer bg-black/10 overflow-hidden"
              onClick={handleSeek}
            >
              <div
                className={`absolute top-0 left-0 h-full rounded-full transition-all duration-100 ${
                  isSent ? "bg-white" : "bg-violet-500"
                }`}
                style={{ width: `${progress}%` }}
              />
            </div>
            
            <div className="flex justify-between items-center text-[10px] opacity-80 font-medium">
              <span>{formatDuration(durationMs)}</span>
              <span>{formatTime(message.createdAt)}</span>
            </div>
          </div>
        </div>

        {message.voiceUrl && (
          <audio ref={audioRef} src={message.voiceUrl} preload="metadata" />
        )}
      </div>
    </div>
  );
}

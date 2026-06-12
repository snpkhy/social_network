"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Send, RotateCcw, X, Trash2, Play, Lock, ChevronUp } from "lucide-react";
import { MAX_VIDEO_DURATION_MS } from "@/hooks/useVideoRecorder";

export type VideoOverlayMode = "hold" | "locked" | "preview";

interface VideoRecorderOverlayProps {
  /**
   * hold    — користувач тримає кнопку, йде запис (жести керують ззовні)
   * locked  — запис закріплено свайпом вгору, керування кнопками
   * preview — запис зупинено, перегляд перед відправкою
   */
  mode: VideoOverlayMode;
  stream: MediaStream | null;
  videoBlob: Blob | null;
  durationMs: number;
  /** hold-режим: палець у зоні скасування */
  pendingCancel: boolean;
  onStop: () => void;
  onSend: () => void;
  onCancel: () => void;
  onRetake: () => void;
  onSwitchCamera: () => void;
}

function formatDuration(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function VideoRecorderOverlay({
  mode,
  stream,
  videoBlob,
  durationMs,
  pendingCancel,
  onStop,
  onSend,
  onCancel,
  onRetake,
  onSwitchCamera,
}: VideoRecorderOverlayProps) {
  const previewRef = useRef<HTMLVideoElement | null>(null);
  const playbackRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaybackPlaying, setIsPlaybackPlaying] = useState(false);

  const isRecordingMode = mode === "hold" || mode === "locked";

  // Підключаємо live stream до preview-відео
  useEffect(() => {
    const video = previewRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    video.play().catch(() => { /* autoplay може бути заблокований — не критично */ });
    return () => {
      video.srcObject = null;
    };
  }, [stream, mode]);

  // Object URL для перегляду записаного блоба
  const playbackUrl = useMemo(
    () =>
      mode === "preview" && videoBlob ? URL.createObjectURL(videoBlob) : null,
    [mode, videoBlob],
  );

  useEffect(() => {
    if (!playbackUrl) return;
    return () => {
      URL.revokeObjectURL(playbackUrl);
    };
  }, [playbackUrl]);

  // Автозапуск перегляду, щойно відео готове
  useEffect(() => {
    const video = playbackRef.current;
    if (!playbackUrl || !video) return;

    const handleCanPlay = () => {
      video.play().catch(() => setIsPlaybackPlaying(false));
    };

    video.addEventListener("canplay", handleCanPlay, { once: true });
    video.load();

    return () => {
      video.removeEventListener("canplay", handleCanPlay);
    };
  }, [playbackUrl]);

  const togglePlayback = () => {
    const v = playbackRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => setIsPlaybackPlaying(false));
    } else {
      v.pause();
    }
  };

  if (typeof document === "undefined") return null;

  const progressPercent = Math.min(100, (durationMs / MAX_VIDEO_DURATION_MS) * 100);

  return createPortal(
    <div className="fixed inset-0 z-[1100] flex flex-col items-center justify-between bg-white/30 backdrop-blur-xl py-8 px-4 select-none">
      {/* Top bar */}
      <div className="w-full flex items-center justify-between max-w-md">
        {mode !== "hold" ? (
          <button
            type="button"
            onClick={onCancel}
            className="w-10 h-10 rounded-full bg-white/70 hover:bg-white/90 shadow-sm transition flex items-center justify-center text-slate-600"
            aria-label="Закрити"
          >
            <X size={20} />
          </button>
        ) : (
          <span className="w-10" />
        )}

        <span className="flex items-center gap-2 rounded-full bg-white/70 px-3.5 py-1.5 shadow-sm text-slate-700 text-sm font-semibold tabular-nums">
          {isRecordingMode && (
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
            </span>
          )}
          {formatDuration(durationMs)}
          <span className="text-slate-400 font-medium">/ 1:00</span>
        </span>

        {mode === "locked" ? (
          <button
            type="button"
            onClick={onSwitchCamera}
            className="w-10 h-10 rounded-full bg-white/70 hover:bg-white/90 shadow-sm transition flex items-center justify-center text-slate-600"
            aria-label="Перемкнути камеру"
          >
            <RotateCcw size={18} />
          </button>
        ) : (
          <span className="w-10" />
        )}
      </div>

      {/* Round video circle */}
      <div className="relative w-[min(82vw,360px)] aspect-square">
        <div
          className={`relative w-full h-full rounded-full overflow-hidden bg-black shadow-2xl transition-shadow duration-200 ${
            pendingCancel
              ? "ring-4 ring-rose-500/60"
              : "ring-4 ring-white/60"
          }`}
          onClick={mode === "preview" ? togglePlayback : undefined}
          style={{ cursor: mode === "preview" ? "pointer" : "default" }}
        >
          {mode === "preview" ? (
            <video
              key={playbackUrl ?? "playback"}
              ref={playbackRef}
              src={playbackUrl ?? undefined}
              playsInline
              loop
              className="w-full h-full object-cover"
              onPlay={() => setIsPlaybackPlaying(true)}
              onPause={() => setIsPlaybackPlaying(false)}
            />
          ) : (
            <video
              ref={previewRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-cover scale-x-[-1]"
            />
          )}

          {/* Play overlay — перегляд на паузі */}
          {mode === "preview" && !isPlaybackPlaying && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30 pointer-events-none">
              <div className="w-14 h-14 rounded-full bg-white/85 backdrop-blur-sm flex items-center justify-center text-violet-700 shadow-lg">
                <Play size={22} fill="currentColor" className="translate-x-0.5" />
              </div>
            </div>
          )}
        </div>

        {/* Progress ring під час запису */}
        {isRecordingMode && (
          <svg
            className="absolute -inset-1.5 w-[calc(100%+12px)] h-[calc(100%+12px)] -rotate-90 pointer-events-none"
            viewBox="0 0 100 100"
          >
            <circle
              cx="50" cy="50" r="48"
              fill="none"
              stroke="rgba(100,116,139,0.25)"
              strokeWidth="2"
            />
            <circle
              cx="50" cy="50" r="48"
              fill="none"
              stroke={pendingCancel ? "rgb(244,63,94)" : "url(#video-record-ring)"}
              strokeWidth="2.5"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset={100 - progressPercent}
              style={{ transition: "stroke-dashoffset 100ms linear" }}
            />
            <defs>
              <linearGradient id="video-record-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F43F5E" />
                <stop offset="100%" stopColor="#D946EF" />
              </linearGradient>
            </defs>
          </svg>
        )}
      </div>

      {/* Bottom controls */}
      {mode === "hold" ? (
        <div className="flex flex-col items-center gap-3">
          <div
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium shadow-sm transition-colors ${
              pendingCancel
                ? "bg-rose-100/90 text-rose-600"
                : "bg-white/70 text-slate-600"
            }`}
          >
            {pendingCancel ? (
              <>
                <Trash2 size={15} />
                Відпустіть, щоб скасувати
              </>
            ) : (
              <>
                <span className="text-base leading-none">‹</span>
                Свайп вліво — скасувати
              </>
            )}
          </div>
          {!pendingCancel && (
            <div className="flex flex-col items-center gap-0.5 text-slate-500 text-xs">
              <span className="flex items-center gap-1.5">
                <Lock size={13} />
                Вгору — закріпити запис
              </span>
              <ChevronUp size={14} className="animate-bounce" />
              <span className="mt-1 text-slate-400">
                Відпустіть, щоб надіслати
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="w-full flex items-center justify-center gap-8">
          {mode === "preview" ? (
            <>
              <button
                type="button"
                onClick={onRetake}
                className="w-14 h-14 rounded-full bg-white/70 hover:bg-white/90 shadow-md transition flex items-center justify-center text-slate-600"
                aria-label="Перезаписати"
              >
                <RotateCcw size={22} />
              </button>
              <button
                type="button"
                onClick={onSend}
                className="w-16 h-16 rounded-full bg-linear-to-br from-violet-500 to-fuchsia-500 hover:brightness-110 transition flex items-center justify-center text-white shadow-xl"
                aria-label="Надіслати"
              >
                <Send size={26} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onCancel}
                className="w-14 h-14 rounded-full bg-white/70 hover:bg-rose-100 hover:text-rose-600 shadow-md transition flex items-center justify-center text-slate-600"
                aria-label="Скасувати"
              >
                <Trash2 size={22} />
              </button>
              <button
                type="button"
                onClick={onStop}
                className="w-20 h-20 rounded-full bg-rose-500 hover:bg-rose-600 transition flex items-center justify-center shadow-xl"
                aria-label="Зупинити запис"
              >
                <span className="block w-7 h-7 rounded-md bg-white" />
              </button>
              <button
                type="button"
                onClick={onSend}
                className="w-14 h-14 rounded-full bg-linear-to-br from-violet-500 to-fuchsia-500 hover:brightness-110 transition flex items-center justify-center text-white shadow-xl"
                aria-label="Надіслати зараз"
              >
                <Send size={22} />
              </button>
            </>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}

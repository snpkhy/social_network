"use client";

import { useEffect, useRef, useState } from "react";
import { Send, RotateCcw, X, Trash2 } from "lucide-react";
import { useVideoRecorder } from "@/hooks/useVideoRecorder";

interface VideoRecorderOverlayProps {
  open: boolean;
  onClose: () => void;
  onSend: (blob: Blob, durationMs: number) => void;
}

const MAX_DURATION_MS = 60_000;

function formatDuration(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function VideoRecorderOverlay({
  open,
  onClose,
  onSend,
}: VideoRecorderOverlayProps) {
  const {
    isRecording,
    durationMs,
    stream,
    videoBlob,
    startRecording,
    stopRecording,
    cancelRecording,
    switchCamera,
  } = useVideoRecorder();

  const previewRef = useRef<HTMLVideoElement | null>(null);
  const playbackRef = useRef<HTMLVideoElement | null>(null);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [recordedDuration, setRecordedDuration] = useState(0);

  // Auto-start camera when overlay opens.
  useEffect(() => {
    if (!open) return;
    void startRecording("user");
    return () => {
      cancelRecording();
    };
    // We intentionally only run this when `open` flips.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Wire stream to live preview.
  useEffect(() => {
    if (previewRef.current && stream) {
      previewRef.current.srcObject = stream;
      previewRef.current.play().catch(() => {
        /* user gesture may be required; will resume after first interaction */
      });
    }
  }, [stream]);

  // When a blob shows up after stop, build a playback URL.
  useEffect(() => {
    if (!videoBlob) {
      setPlaybackUrl(null);
      return;
    }
    const url = URL.createObjectURL(videoBlob);
    setPlaybackUrl(url);
    setRecordedDuration(durationMs);
    return () => URL.revokeObjectURL(url);
    // We capture durationMs at the moment of stop; subsequent renders shouldn't move it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoBlob]);

  // Auto-stop at max duration.
  useEffect(() => {
    if (isRecording && durationMs >= MAX_DURATION_MS) {
      void stopRecording();
    }
  }, [durationMs, isRecording, stopRecording]);

  if (!open) return null;

  const showingPreview = !!playbackUrl;
  const progressPercent = Math.min(100, (durationMs / MAX_DURATION_MS) * 100);

  const handleClose = () => {
    cancelRecording();
    setPlaybackUrl(null);
    onClose();
  };

  const handleStop = async () => {
    await stopRecording();
  };

  const handleRetake = () => {
    setPlaybackUrl(null);
    void startRecording("user");
  };

  const handleSend = () => {
    if (!videoBlob) return;
    onSend(videoBlob, recordedDuration);
    setPlaybackUrl(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[1100] flex flex-col items-center justify-between bg-black/85 backdrop-blur-sm py-8 px-4">
      <div className="w-full flex items-center justify-between max-w-md">
        <button
          type="button"
          onClick={handleClose}
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 transition flex items-center justify-center text-white"
          aria-label="Закрити"
        >
          <X size={20} />
        </button>
        <span className="text-white text-sm font-medium tabular-nums">
          {formatDuration(showingPreview ? recordedDuration : durationMs)}
          <span className="opacity-50"> / 1:00</span>
        </span>
        {!showingPreview && isRecording ? (
          <button
            type="button"
            onClick={() => void switchCamera()}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 transition flex items-center justify-center text-white"
            aria-label="Перемкнути камеру"
          >
            <RotateCcw size={18} />
          </button>
        ) : (
          <span className="w-10" />
        )}
      </div>

      <div className="relative w-[min(82vw,360px)] aspect-square rounded-full overflow-hidden bg-black shadow-2xl ring-4 ring-white/10">
        {showingPreview && playbackUrl ? (
          <video
            ref={playbackRef}
            src={playbackUrl}
            playsInline
            controls
            autoPlay
            loop
            className="w-full h-full object-cover"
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

        {/* Progress ring while recording */}
        {!showingPreview && (
          <svg
            className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
            viewBox="0 0 100 100"
          >
            <circle
              cx="50"
              cy="50"
              r="48"
              fill="none"
              stroke="rgba(255,255,255,0.15)"
              strokeWidth="2"
            />
            <circle
              cx="50"
              cy="50"
              r="48"
              fill="none"
              stroke="rgb(244,63,94)"
              strokeWidth="2"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset={100 - progressPercent}
              style={{ transition: "stroke-dashoffset 100ms linear" }}
            />
          </svg>
        )}
      </div>

      <div className="w-full flex items-center justify-center gap-8">
        {showingPreview ? (
          <>
            <button
              type="button"
              onClick={handleRetake}
              className="w-14 h-14 rounded-full bg-white/15 hover:bg-white/25 transition flex items-center justify-center text-white"
              aria-label="Перезаписати"
            >
              <Trash2 size={22} />
            </button>
            <button
              type="button"
              onClick={handleSend}
              className="w-16 h-16 rounded-full bg-linear-to-br from-violet-500 to-fuchsia-500 hover:brightness-110 transition flex items-center justify-center text-white shadow-xl"
              aria-label="Надіслати"
            >
              <Send size={26} />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={isRecording ? handleStop : () => void startRecording("user")}
            className={`w-20 h-20 rounded-full transition flex items-center justify-center shadow-xl ${
              isRecording
                ? "bg-rose-500 hover:bg-rose-600"
                : "bg-white/15 hover:bg-white/25 ring-2 ring-white/40"
            }`}
            aria-label={isRecording ? "Зупинити" : "Записати"}
          >
            <span
              className={`block transition-all ${
                isRecording
                  ? "w-7 h-7 rounded-md bg-white"
                  : "w-14 h-14 rounded-full bg-rose-500"
              }`}
            />
          </button>
        )}
      </div>
    </div>
  );
}

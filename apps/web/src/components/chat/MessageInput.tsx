"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Smile,
  Paperclip,
  Send,
  Mic,
  Trash2,
  Play,
  Pencil,
  X,
  Lock,
  ChevronUp,
  FileText,
} from "lucide-react";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import LiveRecordingWaveform from "./LiveRecordingWaveform";
import type { Message } from "@/types/chat";

const LOCK_THRESHOLD_PX = 56;
const CANCEL_THRESHOLD_PX = 80;
const MIN_HOLD_MS = 400;

interface MessageInputProps {
  onSend: (text: string) => void;
  onSendVoice?: (blob: Blob, durationMs: number) => void;
  onSendMedia?: (file: File, caption?: string) => void;
  onCancelEdit?: () => void;
  editingMessage?: Message | null;
  disabled?: boolean;
}

export default function MessageInput({
  onSend,
  onSendVoice,
  onSendMedia,
  onCancelEdit,
  editingMessage = null,
  disabled = false,
}: MessageInputProps) {
  const [message, setMessage] = useState("");
  const [isStartingRecording, setIsStartingRecording] = useState(false);
  const [isPausedRecording, setIsPausedRecording] = useState(false);
  const [isRecordingUiMounted, setIsRecordingUiMounted] = useState(false);
  const [isRecordingUiVisible, setIsRecordingUiVisible] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [pendingCancel, setPendingCancel] = useState(false);
  const [holdDeltaY, setHoldDeltaY] = useState(0);
  const [holdDeltaX, setHoldDeltaX] = useState(0);
  // Media file state
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const holdStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const holdStartTimeRef = useRef<number>(0);
  const holdActivePointerIdRef = useRef<number | null>(null);
  const pendingCancelRef = useRef(false);
  const isLockedRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const {
    isRecording,
    durationMs,
    startRecording,
    stopRecording,
    cancelRecording,
    audioBlob,
    stream,
  } = useVoiceRecorder();

  const sentBlobRef = useRef<Blob | null>(null);
  const voiceSendBtnRef = useRef<HTMLButtonElement>(null);
  const recordingUiTimeoutRef = useRef<number | null>(null);
  const isVoiceRecordingActive = isStartingRecording || isRecording;

  const showRecordingUi = useCallback(() => {
    if (recordingUiTimeoutRef.current) {
      window.clearTimeout(recordingUiTimeoutRef.current);
      recordingUiTimeoutRef.current = null;
    }

    setIsRecordingUiMounted(true);
    window.requestAnimationFrame(() => {
      setIsRecordingUiVisible(true);
    });
  }, []);

  const hideRecordingUi = useCallback(() => {
    if (recordingUiTimeoutRef.current) {
      window.clearTimeout(recordingUiTimeoutRef.current);
    }

    if (voiceSendBtnRef.current) {
      voiceSendBtnRef.current.style.transform = "scale(1)";
    }

    setIsRecordingUiVisible(false);
    recordingUiTimeoutRef.current = window.setTimeout(() => {
      setIsRecordingUiMounted(false);
      recordingUiTimeoutRef.current = null;
    }, 220);
  }, []);

  const finishRecording = useCallback(() => {
    setIsStartingRecording(false);
    setIsPausedRecording(false);
    setIsLocked(false);
    isLockedRef.current = false;
    hideRecordingUi();
    stopRecording();
  }, [hideRecordingUi, stopRecording]);

  // When editingMessage changes, pre-fill the input
  useEffect(() => {
    if (editingMessage) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMessage(editingMessage.text ?? "");
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [editingMessage]);

  useEffect(() => {
    if (audioBlob && durationMs > 0 && onSendVoice && sentBlobRef.current !== audioBlob) {
      sentBlobRef.current = audioBlob;
      onSendVoice(audioBlob, durationMs);
      cancelRecording();
    }
  }, [audioBlob, durationMs, onSendVoice, cancelRecording]);

  useEffect(() => {
    return () => {
      if (recordingUiTimeoutRef.current) {
        window.clearTimeout(recordingUiTimeoutRef.current);
      }
      if (pendingPreviewUrl) {
        URL.revokeObjectURL(pendingPreviewUrl);
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!stream) return;

    const audioTrack = stream.getAudioTracks()[0];
    if (!audioTrack) return;

    audioTrack.enabled = !isPausedRecording;

    return () => {
      audioTrack.enabled = true;
    };
  }, [stream, isPausedRecording]);

  useEffect(() => {
    if (isRecording || isStartingRecording || !isRecordingUiMounted) return;

    const timeoutId = window.setTimeout(() => {
      hideRecordingUi();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [hideRecordingUi, isRecording, isRecordingUiMounted, isStartingRecording]);

  const handleSendText = () => {
    if (disabled || isVoiceRecordingActive) return;
    const text = message.trim();
    if (!text) return;
    onSend(text);
    setMessage("");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Reset input so same file can be re-selected
    e.target.value = "";
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    const isImage = file.type.startsWith("image/");
    setPendingFile(file);
    setPendingPreviewUrl(isImage ? URL.createObjectURL(file) : null);
  };

  const handleSendFile = () => {
    if (!pendingFile || !onSendMedia) return;
    setUploadProgress(0);
    onSendMedia(pendingFile, message.trim());
    setMessage("");
    setPendingFile(null);
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    setPendingPreviewUrl(null);
    // Simulate progress completion
    setTimeout(() => setUploadProgress(null), 1500);
  };

  const handleCancelFile = () => {
    setPendingFile(null);
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    setPendingPreviewUrl(null);
    setUploadProgress(null);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleStartRecording = async () => {
    if (disabled || isVoiceRecordingActive) return;

    showRecordingUi();
    setIsStartingRecording(true);
    setIsPausedRecording(false);
    await startRecording();

    window.setTimeout(() => {
      setIsStartingRecording(false);
    }, 0);
  };

  const handleStopRecording = () => {
    finishRecording();
  };

  const handleCancelRecording = () => {
    setIsStartingRecording(false);
    setIsPausedRecording(false);
    setIsLocked(false);
    isLockedRef.current = false;
    hideRecordingUi();
    cancelRecording();
  };

  const handleLockRecording = () => {
    setIsLocked(true);
    isLockedRef.current = true;
    setIsHolding(false);
    setPendingCancel(false);
    pendingCancelRef.current = false;
    holdStartPosRef.current = null;
    setHoldDeltaY(0);
    setHoldDeltaX(0);
  };

  const handleMicPointerDown = async (
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (disabled || !!editingMessage) return;
    if (isVoiceRecordingActive || isLocked) return;
    // Only react to the primary mouse button.
    if (e.pointerType === "mouse" && e.button !== 0) return;

    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* noop */
    }

    holdActivePointerIdRef.current = e.pointerId;
    holdStartPosRef.current = { x: e.clientX, y: e.clientY };
    holdStartTimeRef.current = Date.now();
    setHoldDeltaY(0);
    setHoldDeltaX(0);
    setPendingCancel(false);
    pendingCancelRef.current = false;
    setIsLocked(false);
    isLockedRef.current = false;
    setIsHolding(true);

    await handleStartRecording();
  };

  const handleMicPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (
      holdActivePointerIdRef.current !== e.pointerId ||
      !holdStartPosRef.current ||
      isLockedRef.current
    ) {
      return;
    }
    const dx = e.clientX - holdStartPosRef.current.x;
    const dy = e.clientY - holdStartPosRef.current.y;
    setHoldDeltaY(dy);
    setHoldDeltaX(dx);

    if (dy <= -LOCK_THRESHOLD_PX) {
      handleLockRecording();
      return;
    }

    const cancelling = dx <= -CANCEL_THRESHOLD_PX;
    if (cancelling !== pendingCancelRef.current) {
      pendingCancelRef.current = cancelling;
      setPendingCancel(cancelling);
    }
  };

  const handleMicPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (holdActivePointerIdRef.current !== e.pointerId) return;
    holdActivePointerIdRef.current = null;

    // The browser fires a synthetic click right after pointerup for both
    // mouse and touch on disabled-but-now-enabled controls. Suppress it.
    suppressNextClickRef.current = true;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* noop */
    }

    if (isLockedRef.current) {
      // Locked: leave recording running; user will press stop/cancel explicitly.
      setIsHolding(false);
      holdStartPosRef.current = null;
      setHoldDeltaY(0);
      setHoldDeltaX(0);
      return;
    }

    const heldMs = Date.now() - holdStartTimeRef.current;
    setIsHolding(false);
    holdStartPosRef.current = null;
    setHoldDeltaY(0);
    setHoldDeltaX(0);

    if (pendingCancelRef.current) {
      pendingCancelRef.current = false;
      setPendingCancel(false);
      handleCancelRecording();
    } else if (heldMs < MIN_HOLD_MS) {
      // Too short — likely an accidental tap/click. Discard silently.
      handleCancelRecording();
    } else {
      handleStopRecording();
    }
  };

  const handleMicPointerCancel = (
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (holdActivePointerIdRef.current !== e.pointerId) return;
    holdActivePointerIdRef.current = null;
    if (isLockedRef.current) {
      setIsHolding(false);
      holdStartPosRef.current = null;
      setHoldDeltaY(0);
      setHoldDeltaX(0);
      return;
    }
    setIsHolding(false);
    holdStartPosRef.current = null;
    setHoldDeltaY(0);
    setHoldDeltaX(0);
    pendingCancelRef.current = false;
    setPendingCancel(false);
    handleCancelRecording();
  };

  const handleMicClick = () => {
    // The pointerdown gesture is the primary input. We only fall through to
    // click for keyboard activation (Enter/Space) — there's no pointerup
    // before that click, so suppressNextClickRef stays false. For mouse and
    // touch, suppressNextClickRef was set in pointerup and we ignore here.
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (disabled || !!editingMessage) return;
    if (isVoiceRecordingActive || isLocked) {
      handleStopRecording();
    } else {
      void handleStartRecording();
    }
  };

  const handlePauseToggle = () => {
    setIsPausedRecording((prev) => !prev);
  };

  const handleVolumeChange = (volume: number) => {
    if (voiceSendBtnRef.current) {
      const scale = isPausedRecording ? 1 : 1 + volume * 0.3;
      voiceSendBtnRef.current.style.transform = `scale(${scale})`;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      if (pendingFile) {
        handleSendFile();
      } else {
        handleSendText();
      }
    } else if (e.key === "Escape" && editingMessage) {
      onCancelEdit?.();
      setMessage("");
    }
  };

  const formatDuration = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const m = Math.floor(totalSeconds / 60);
    const s = Math.floor(totalSeconds % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div className="border-t border-white/20 backdrop-blur-xl bg-white/20">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*,application/pdf,.doc,.docx,.xls,.xlsx,.zip,.txt"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* File/Image preview panel */}
      {pendingFile && (
        <div className="px-4 py-3 border-t border-white/20 bg-white/30 backdrop-blur-xl">
          <div className="flex items-start gap-3">
            {pendingPreviewUrl ? (
              // Image preview
              <div className="relative shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pendingPreviewUrl}
                  alt="preview"
                  className="max-h-40 max-w-[200px] rounded-xl object-cover shadow-md border border-white/30"
                />
                <button
                  type="button"
                  onClick={handleCancelFile}
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-slate-700/80 text-white flex items-center justify-center hover:bg-slate-900 transition-all"
                >
                  <X size={12} />
                </button>
              </div>
            ) : (
              // File preview
              <div className="flex items-center gap-3 flex-1 min-w-0 bg-white/50 rounded-xl px-3 py-2.5 border border-white/30 shadow-sm">
                <div className="w-10 h-10 rounded-lg bg-violet-100 flex items-center justify-center shrink-0">
                  <FileText size={20} className="text-violet-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">{pendingFile.name}</p>
                  <p className="text-xs text-gray-500">{formatFileSize(pendingFile.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCancelFile}
                  className="p-1 text-slate-400 hover:text-slate-600 transition-colors shrink-0"
                >
                  <X size={16} />
                </button>
              </div>
            )}
          </div>

          {/* Upload progress bar */}
          {uploadProgress !== null && (
            <div className="mt-2 h-1.5 bg-white/30 rounded-full overflow-hidden">
              <div
                className="h-full bg-linear-to-r from-violet-500 to-fuchsia-500 transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}
        </div>
      )}

      <style jsx>{`
        @keyframes recording-dot-blink {
          0%,
          100% {
            opacity: 1;
          }

          50% {
            opacity: 0;
          }
        }
      `}</style>

      {/* Edit mode preview bar */}
      {editingMessage && !isRecordingUiMounted && (
        <div className="px-4 md:px-6 py-2 flex items-center gap-3 bg-amber-50/70 border-b border-amber-200/40">
          <Pencil size={15} className="text-amber-500 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-amber-600">Редагування повідомлення</p>
            <p className="text-xs text-slate-500 truncate">{editingMessage.text}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              onCancelEdit?.();
              setMessage("");
            }}
            className="p-1 text-slate-400 hover:text-slate-600 transition-colors shrink-0"
            aria-label="Скасувати редагування"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="px-3 sm:px-4 py-2 flex items-center gap-1.5">
        {!isRecordingUiMounted && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-2 text-violet-500 hover:bg-violet-100/50 rounded-lg transition-all shrink-0"
            aria-label="Додати файл"
          >
            <Paperclip size={18} />
          </button>
        )}

        {isRecordingUiMounted && isLocked && (
          <button
            type="button"
            onClick={handleCancelRecording}
            className={`flex h-9 w-9 shrink-0 items-center justify-center self-center rounded-lg text-rose-500 hover:bg-rose-50 transition-all ${
              isRecordingUiVisible
                ? "translate-y-0 scale-100 opacity-100"
                : "translate-y-1 scale-[0.96] opacity-0"
            }`}
            title="Скасувати запис"
          >
            <Trash2 size={18} />
          </button>
        )}

        {isRecordingUiMounted ? (
          isHolding && !isLocked ? (
            // Holding (pre-lock) UI: timer + slide-to-cancel hint, no buttons.
            <div
              className={`grid h-[36px] flex-1 grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-2.5 pl-3 pr-3 backdrop-blur-xl border rounded-lg overflow-hidden shadow-inner transition-all duration-200 ease-out ${
                pendingCancel
                  ? "bg-rose-50/70 border-rose-200/60"
                  : "bg-violet-50/60 border-violet-200/50"
              } ${
                isRecordingUiVisible
                  ? "translate-y-0 scale-100 opacity-100"
                  : "translate-y-1 scale-[0.98] opacity-0"
              }`}
            >
              <div className="relative flex h-4 w-4 items-center justify-center self-center">
                <div
                  className={`h-3 w-3 rounded-full ${pendingCancel ? "bg-rose-600 shadow-[0_0_10px_rgba(225,29,72,0.45)]" : "bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.35)]"}`}
                  style={{
                    animation: "recording-dot-blink 1.2s ease-in-out infinite",
                  }}
                />
              </div>

              <span
                className={`min-w-[46px] self-center whitespace-nowrap text-center text-sm font-semibold leading-none ${pendingCancel ? "text-rose-600" : "text-violet-600"}`}
              >
                {formatDuration(durationMs)}
              </span>

              <div
                className={`flex flex-1 min-w-0 items-center justify-end self-center text-xs font-medium ${pendingCancel ? "text-rose-600" : "text-violet-500"}`}
              >
                {pendingCancel ? (
                  <span className="flex items-center gap-1.5">
                    <Trash2 size={14} />
                    Відпустіть, щоб скасувати
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 opacity-80">
                    <span className="text-base leading-none">‹</span>
                    Свайп для скасування
                  </span>
                )}
              </div>
            </div>
          ) : (
          <div
            className={`grid h-[36px] flex-1 grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-2.5 pl-3 pr-3 backdrop-blur-xl bg-violet-50/60 border border-violet-200/50 rounded-lg overflow-hidden shadow-inner transition-all duration-200 ease-out ${
              isRecordingUiVisible
                ? "translate-y-0 scale-100 opacity-100"
                : "translate-y-1 scale-[0.98] opacity-0"
            }`}
          >
            <div className="relative flex h-4 w-4 items-center justify-center self-center">
              <div
                className="h-3 w-3 rounded-full bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.35)]"
                style={{ animation: "recording-dot-blink 1.2s ease-in-out infinite" }}
              />
            </div>

            <span className="min-w-[46px] self-center whitespace-nowrap text-center text-sm font-semibold leading-none text-violet-600">
              {formatDuration(durationMs)}
            </span>

            <div className="flex flex-1 min-w-0 items-center self-center px-2">
              {isPausedRecording ? (
                <span className="text-xs text-violet-400 italic">На паузі…</span>
              ) : (
                stream && (
                  <LiveRecordingWaveform
                    stream={stream}
                    onVolumeChange={handleVolumeChange}
                  />
                )
              )}
            </div>
          </div>
          )
        ) : (
          <input
            ref={inputRef}
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              disabled
                ? "Шифрування недоступне..."
                : editingMessage
                  ? "Відредагуйте повідомлення..."
                  : "Введіть повідомлення..."
            }
            disabled={disabled}
            className={`flex-1 min-w-0 h-9 px-3.5 backdrop-blur-xl border rounded-lg focus:outline-none transition-all text-sm text-gray-800 placeholder-gray-500 ${
              editingMessage
                ? "bg-amber-50/60 border-amber-300/60 focus:border-amber-400/70"
                : "bg-white/40 border-white/30 focus:border-violet-400/50"
            }`}
          />
        )}

        {!isRecordingUiMounted && (
          <button
            type="button"
            className="p-2 text-violet-500 hover:bg-violet-100/50 rounded-lg transition-all shrink-0"
            aria-label="Емоджі"
          >
            <Smile size={18} />
          </button>
        )}

        {isRecordingUiMounted && !(isHolding && !isLocked) && (
          <button
            type="button"
            onClick={handlePauseToggle}
            className={`flex h-9 w-9 shrink-0 items-center justify-center self-center rounded-lg border border-violet-300/70 bg-white/20 text-violet-600 shadow-sm transition-all duration-200 ease-out hover:bg-white/35 ${
              isRecordingUiVisible
                ? "translate-y-0 scale-100 opacity-100"
                : "translate-y-1 scale-[0.96] opacity-0"
            }`}
            title={isPausedRecording ? "Продовжити запис" : "Пауза"}
          >
            {isPausedRecording ? (
              <Play size={18} className="fill-current" />
            ) : (
              <span className="flex h-5 w-5 items-center justify-center gap-[3px]">
                <span className="block h-4 w-[5px] rounded-full border-1 border-current bg-transparent" />
                <span className="block h-4 w-[5px] rounded-full border-1 border-current bg-transparent" />
              </span>
            )}
          </button>
        )}

        {(message.trim() || pendingFile) && !isVoiceRecordingActive && !isRecordingUiMounted ? (
          <button
            type="button"
            onClick={pendingFile ? handleSendFile : handleSendText}
            disabled={disabled}
            className={`flex h-9 w-9 items-center justify-center text-white rounded-lg hover:shadow-lg hover:brightness-110 transition-all shadow-md shrink-0 ${
              editingMessage
                ? "bg-amber-400 hover:bg-amber-500"
                : "bg-linear-to-r from-[#8B5CF6] to-[#D946EF]"
            }`}
          >
            {editingMessage ? <Pencil size={16} /> : <Send size={16} />}
          </button>
        ) : (
          <div className="relative shrink-0">
            {/* Lock hint floating above mic during hold */}
            {isHolding && !isLocked && (
              <div
                className={`pointer-events-none absolute left-1/2 -translate-x-1/2 -top-16 flex flex-col items-center gap-1 rounded-2xl border border-violet-200/60 bg-white/85 px-2.5 py-2 shadow-lg backdrop-blur-md transition-all ${
                  holdDeltaY <= -LOCK_THRESHOLD_PX / 2 ? "scale-110" : "scale-100"
                }`}
              >
                <Lock size={16} className="text-violet-500" />
                <ChevronUp size={14} className="text-violet-400 animate-bounce" />
              </div>
            )}

            <button
              ref={
                isVoiceRecordingActive || isRecordingUiMounted
                  ? voiceSendBtnRef
                  : null
              }
              type="button"
              onPointerDown={handleMicPointerDown}
              onPointerMove={handleMicPointerMove}
              onPointerUp={handleMicPointerUp}
              onPointerCancel={handleMicPointerCancel}
              onClick={handleMicClick}
              disabled={
                (disabled && !isVoiceRecordingActive) ||
                (isRecordingUiMounted && !isVoiceRecordingActive && !isLocked && !isHolding) ||
                !!editingMessage
              }
              style={
                isHolding && !isLocked
                  ? {
                      transform: `translate(${Math.max(holdDeltaX, -CANCEL_THRESHOLD_PX)}px, ${Math.max(holdDeltaY, -LOCK_THRESHOLD_PX)}px) scale(1.15)`,
                    }
                  : undefined
              }
              className={`flex h-9 w-9 shrink-0 touch-none select-none items-center justify-center self-center rounded-lg text-white shadow-md hover:shadow-lg hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed ${
                pendingCancel
                  ? "bg-linear-to-r from-rose-500 to-rose-600"
                  : isRecordingUiMounted || isHolding
                    ? "bg-linear-to-r from-violet-500 to-fuchsia-500 transition-all duration-200 ease-out"
                    : "bg-linear-to-r from-violet-400 to-indigo-500 transition-all"
              } ${
                isRecordingUiMounted && !isRecordingUiVisible
                  ? "translate-y-1 scale-[0.96] opacity-0"
                  : "translate-y-0 scale-100 opacity-100"
              }`}
              title={
                pendingCancel
                  ? "Відпустіть, щоб скасувати"
                  : isHolding
                    ? "Відпустіть, щоб надіслати"
                    : isVoiceRecordingActive
                      ? "Зупинити запис"
                      : "Почати запис"
              }
            >
              {pendingCancel ? (
                <Trash2 size={16} />
              ) : isVoiceRecordingActive || isRecordingUiMounted ? (
                <span className="block h-3.5 w-3.5 rounded-[4px] bg-current shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]" />
              ) : (
                <Mic size={16} />
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}


"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { Smile, Paperclip, Send, Mic, Trash2, Play, Pencil, X } from "lucide-react";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import LiveRecordingWaveform from "./LiveRecordingWaveform";
import type { Message } from "@/types/chat";

interface MessageInputProps {
  onSend: (text: string) => void;
  onSendVoice?: (blob: Blob, durationMs: number) => void;
  onCancelEdit?: () => void;
  editingMessage?: Message | null;
  disabled?: boolean;
}

export default function MessageInput({
  onSend,
  onSendVoice,
  onCancelEdit,
  editingMessage = null,
  disabled = false,
}: MessageInputProps) {
  const [message, setMessage] = useState("");
  const [isStartingRecording, setIsStartingRecording] = useState(false);
  const [isPausedRecording, setIsPausedRecording] = useState(false);
  const [isRecordingUiMounted, setIsRecordingUiMounted] = useState(false);
  const [isRecordingUiVisible, setIsRecordingUiVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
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
    };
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
    hideRecordingUi();
    cancelRecording();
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
      handleSendText();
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

      <div className="px-4 md:px-6 py-3 flex items-center gap-2">
        {!isRecordingUiMounted && (
          <button
            type="button"
            className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all shrink-0"
          >
            <Paperclip size={20} />
          </button>
        )}

        {isRecordingUiMounted ? (
          <div
            className={`grid h-[42px] flex-1 grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-x-3 pl-4 pr-5 backdrop-blur-xl bg-violet-50/60 border border-violet-200/50 rounded-xl overflow-hidden shadow-inner transition-all duration-200 ease-out ${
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
              {stream && (
                <LiveRecordingWaveform
                  stream={stream}
                  onVolumeChange={handleVolumeChange}
                />
              )}
            </div>

            <button
              onClick={handleCancelRecording}
              className="flex h-10 w-10 shrink-0 items-center justify-center self-center rounded-xl text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-500"
              type="button"
              title="Скасувати запис"
            >
              <Trash2 size={18} />
            </button>
          </div>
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
            className={`flex-1 min-w-0 py-2.5 px-4 backdrop-blur-xl border rounded-xl focus:outline-none transition-all text-sm text-gray-800 placeholder-gray-500 ${
              editingMessage
                ? "bg-amber-50/60 border-amber-300/60 focus:border-amber-400/70"
                : "bg-white/40 border-white/30 focus:border-violet-400/50"
            }`}
          />
        )}

        {!isRecordingUiMounted && (
          <button
            type="button"
            className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all shrink-0"
          >
            <Smile size={20} />
          </button>
        )}

        {isRecordingUiMounted && (
          <button
            type="button"
            onClick={handlePauseToggle}
            className={`flex h-10 w-10 shrink-0 items-center justify-center self-center rounded-[14px] border border-violet-300/70 bg-white/20 text-violet-600 shadow-sm transition-all duration-200 ease-out hover:bg-white/35 ${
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

        {message.trim() && !isVoiceRecordingActive && !isRecordingUiMounted ? (
          <button
            type="button"
            onClick={handleSendText}
            disabled={disabled}
            className={`p-2.5 text-white rounded-xl hover:shadow-lg hover:brightness-110 transition-all shadow-md shrink-0 flex items-center justify-center ${
              editingMessage
                ? "bg-amber-400 hover:bg-amber-500"
                : "bg-linear-to-r from-[#8B5CF6] to-[#D946EF]"
            }`}
          >
            {editingMessage ? <Pencil size={18} /> : <Send size={18} />}
          </button>
        ) : (
          <button
            ref={isVoiceRecordingActive || isRecordingUiMounted ? voiceSendBtnRef : null}
            type="button"
            onClick={
              isRecordingUiMounted && !isVoiceRecordingActive
                ? undefined
                : isVoiceRecordingActive
                  ? handleStopRecording
                  : handleStartRecording
            }
            disabled={
              (disabled && !isVoiceRecordingActive) ||
              (isRecordingUiMounted && !isVoiceRecordingActive) ||
              !!editingMessage
            }
            className={`flex h-10 w-10 shrink-0 items-center justify-center self-center rounded-xl text-white shadow-md hover:shadow-lg hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed ${
              isRecordingUiMounted
                ? "bg-linear-to-r from-violet-500 to-fuchsia-500 transition-all duration-480 ease-in"
                : "bg-linear-to-r from-violet-400 to-indigo-500 transition-all"
            } ${isRecordingUiMounted && !isRecordingUiVisible ? "translate-y-1 scale-[0.96] opacity-0" : "translate-y-0 scale-100 opacity-100"}`}
            title={isVoiceRecordingActive ? "Зупинити запис" : "Почати запис"}
          >
            {isVoiceRecordingActive || isRecordingUiMounted ? (
              <span className="block h-4 w-4 rounded-[4px] bg-current shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]" />
            ) : (
              <Mic size={18} />
            )}
          </button>
        )}
      </div>
    </div>
  );
}


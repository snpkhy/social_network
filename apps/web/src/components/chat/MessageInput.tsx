"use client";

import React, { useState, useEffect, useRef } from "react";
import { Smile, Paperclip, Send, Mic, Square, Trash2, Radio, Pencil, X } from "lucide-react";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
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
  const inputRef = useRef<HTMLInputElement>(null);
  const {
    isRecording,
    durationMs,
    startRecording,
    stopRecording,
    cancelRecording,
    audioBlob,
  } = useVoiceRecorder();

  const sentBlobRef = React.useRef<Blob | null>(null);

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

  const handleSendText = () => {
    if (disabled || isRecording) return;
    const text = message.trim();
    if (!text) return;
    onSend(text);
    setMessage("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSendText();
    } else if (e.key === "Escape" && editingMessage) {
      onCancelEdit?.();
      setMessage("");
    }
  };

  const handleVoiceToggle = () => {
    if (disabled) return;
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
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
      {/* Edit mode preview bar */}
      {editingMessage && !isRecording && (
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
        {!isRecording && (
          <button
            type="button"
            className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all shrink-0"
          >
            <Paperclip size={20} />
          </button>
        )}

        {isRecording ? (
          <div className="flex-1 flex items-center gap-3 py-2.5 px-4 backdrop-blur-xl bg-rose-50 border border-rose-200 rounded-xl">
            <Radio className="text-rose-500 animate-pulse" size={20} />
            <span className="flex-1 text-sm font-semibold text-rose-600">
              Запис... {formatDuration(durationMs)}
            </span>
            <button
              onClick={cancelRecording}
              className="text-gray-400 hover:text-gray-600 transition-colors p-1"
              type="button"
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

        {!isRecording && (
          <button
            type="button"
            className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all shrink-0"
          >
            <Smile size={20} />
          </button>
        )}

        {message.trim() && !isRecording ? (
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
            type="button"
            onClick={handleVoiceToggle}
            disabled={disabled || !!editingMessage}
            className={`p-2.5 text-white rounded-xl hover:shadow-lg hover:brightness-110 transition-all shadow-md shrink-0 flex items-center justify-center ${
              isRecording
                ? "bg-rose-500 animate-pulse"
                : "bg-linear-to-r from-violet-400 to-indigo-500"
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {isRecording ? <Square size={18} fill="currentColor" /> : <Mic size={18} />}
          </button>
        )}
      </div>
    </div>
  );
}


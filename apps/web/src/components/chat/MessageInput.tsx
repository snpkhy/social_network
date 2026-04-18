"use client";

import React, { useState, useEffect } from "react";
import { Smile, Paperclip, Send, Mic, Square, Trash2, Radio } from "lucide-react";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";

interface MessageInputProps {
  onSend: (text: string) => void;
  onSendVoice?: (blob: Blob, durationMs: number) => void;
  disabled?: boolean;
}

export default function MessageInput({
  onSend,
  onSendVoice,
  disabled = false,
}: MessageInputProps) {
  const [message, setMessage] = useState("");
  const {
    isRecording,
    durationMs,
    startRecording,
    stopRecording,
    cancelRecording,
    audioBlob,
  } = useVoiceRecorder();

  const sentBlobRef = React.useRef<Blob | null>(null);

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
    <div className="px-4 md:px-6 py-3 border-t border-white/20 backdrop-blur-xl bg-white/20">
      <div className="flex items-center gap-2">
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
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSendText()}
            placeholder={
              disabled ? "Шифрування недоступне..." : "Введіть повідомлення..."
            }
            disabled={disabled}
            className="flex-1 min-w-0 py-2.5 px-4 backdrop-blur-xl bg-white/40 border border-white/30 rounded-xl focus:outline-none focus:border-violet-400/50 transition-all text-sm text-gray-800 placeholder-gray-500"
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
            className="p-2.5 bg-linear-to-r from-[#8B5CF6] to-[#D946EF] text-white rounded-xl hover:shadow-lg hover:brightness-110 transition-all shadow-md shrink-0 flex items-center justify-center"
          >
            <Send size={18} />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleVoiceToggle}
            disabled={disabled}
            className={`p-2.5 text-white rounded-xl hover:shadow-lg hover:brightness-110 transition-all shadow-md shrink-0 flex items-center justify-center ${
              isRecording
                ? "bg-rose-500 animate-pulse"
                : "bg-linear-to-r from-violet-400 to-indigo-500"
            }`}
          >
            {isRecording ? <Square size={18} fill="currentColor" /> : <Mic size={18} />}
          </button>
        )}
      </div>
    </div>
  );
}

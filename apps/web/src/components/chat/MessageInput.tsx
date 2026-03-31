"use client";

import { useState } from "react";
import { Smile, Paperclip, Send } from "lucide-react";

interface MessageInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
}

export default function MessageInput({
  onSend,
  disabled = false,
}: MessageInputProps) {
  const [message, setMessage] = useState("");

  const handleSend = () => {
    if (disabled) return;
    const text = message.trim();
    if (!text) return;
    onSend(text);
    setMessage("");
  };

  return (
    <div className="px-4 md:px-6 py-3 border-t border-white/20 backdrop-blur-xl bg-white/20">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all shrink-0"
        >
          <Paperclip size={20} />
        </button>

        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          placeholder={
            disabled ? "Шифрування недоступне..." : "Введіть повідомлення..."
          }
          disabled={disabled}
          className="flex-1 min-w-0 py-2.5 px-4 backdrop-blur-xl bg-white/40 border border-white/30 rounded-xl focus:outline-none focus:border-violet-400/50 transition-all text-sm text-gray-800 placeholder-gray-500"
        />

        <button
          type="button"
          className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all shrink-0"
        >
          <Smile size={20} />
        </button>

        <button
          type="button"
          onClick={handleSend}
          disabled={disabled}
          className="p-2.5 bg-linear-to-r from-[#8B5CF6] to-[#D946EF] text-white rounded-xl hover:shadow-lg hover:brightness-110 transition-all shadow-md shrink-0 flex items-center justify-center"
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}

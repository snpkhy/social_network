'use client'

import { useState, useEffect } from 'react';
import { X, Phone, Video, MoreVertical, Smile, Paperclip, Send, ArrowLeft } from 'lucide-react';

export default function ChatView({ chat, onClose }: any) {
  const [message, setMessage] = useState('');

  useEffect(() => {
    const handleEsc = (e: any) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleSendMessage = () => {
    if (message.trim()) {
      setMessage('');
    }
  };

  return (
    <div className="flex-1 backdrop-blur-2xl bg-white/30 rounded-[32px] shadow-2xl flex flex-col overflow-hidden border border-white/20">
      <div className="p-5 border-b border-white/20 flex items-center justify-between backdrop-blur-xl bg-white/20">
        <div className="flex items-center gap-4">
          {/* Стрілка виходу зліва від аватарки на малих екранах */}
          <button
            onClick={onClose}
            className="md:hidden p-2 text-gray-600 hover:text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="relative">
            <div className="w-12 h-12 bg-linear-to-br from-violet-400 to-rose-400 rounded-xl flex items-center justify-center text-white font-semibold shadow-lg">
              {chat.avatar}
            </div>
            {chat.online && (
              <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-400 border-2 border-white rounded-full"></div>
            )}
          </div>
          <div>
            <h3 className="font-semibold text-gray-800">{chat.name}</h3>
            <p className="text-sm text-emerald-600">{chat.online ? 'Онлайн' : 'Офлайн'}</p>
          </div>
        </div>

        <div className="flex gap-2">
          <button className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all">
            <Phone size={20} />
          </button>
          <button className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all">
            <Video size={20} />
          </button>
          <button className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all">
            <MoreVertical size={20} />
          </button>
          <button
            onClick={onClose}
            className="p-2.5 text-rose-500 hover:bg-rose-100/50 rounded-xl transition-all ml-2"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {chat.messages.map((msg: any) => (
          <div
            key={msg.id}
            className={`flex ${msg.sent ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-md px-5 py-3 rounded-2xl shadow-xl backdrop-blur-xl ${
                msg.sent
                  ? 'bg-linear-to-r from-violet-400 to-rose-400 text-white rounded-br-md'
                  : 'bg-white/50 border border-white/30 text-gray-800 rounded-bl-md'
              }`}
            >
              <p className="text-sm mb-1">{msg.text}</p>
              <span className={`text-xs ${msg.sent ? 'text-white/80' : 'text-gray-600'}`}>
                {msg.time}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="p-5 border-t border-white/20 backdrop-blur-xl bg-white/20">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 md:gap-3">
            <button className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all shrink-0">
              <Paperclip size={20} />
            </button>

            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={(e: any) => e.key === 'Enter' && handleSendMessage()}
              placeholder="Введіть повідомлення..."
              className="flex-1 h-12 px-5 backdrop-blur-xl bg-white/50 border border-white/40 rounded-full focus:outline-none focus:border-violet-400/60 transition-all text-gray-800 placeholder-gray-600 shadow-inner"
            />

            <button className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all shrink-0">
              <Smile size={20} />
            </button>

            <button
              onClick={handleSendMessage}
              className="h-12 w-12 bg-linear-to-r from-violet-400 to-rose-400 text-white rounded-2xl hover:from-violet-500 hover:to-rose-500 transition-all shadow-xl flex items-center justify-center shrink-0"
            >
              <Send size={20} />
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}

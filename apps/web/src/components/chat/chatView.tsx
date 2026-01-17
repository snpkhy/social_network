'use client';

import { useState, useRef, useEffect } from "react";

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'other';
  timestamp: Date;
}

interface ChatProps {
  recipientName?: string;
  recipientAvatar?: string;
  initialMessages?: Message[];
}

export default function ChatView({ 
  recipientName = "Chat", 
  recipientAvatar,
  initialMessages = [] 
}: ChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    ...initialMessages,
    {
      id: '1',
      text: 'Hello! How are you?',
      sender: 'other',
      timestamp: new Date(Date.now() - 3600000),
    },
    {
      id: '2',
      text: 'Hey! I\'m doing great, thanks for asking!',
      sender: 'user',
      timestamp: new Date(Date.now() - 3300000),
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    const newMessage: Message = {
      id: Date.now().toString(),
      text: inputValue,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages([...messages, newMessage]);
    setInputValue("");
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
  };

  return (
    <div className="flex flex-col h-full max-h-[800px] w-full max-w-2xl mx-auto">
      <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/70 border border-[#51bbfe]/30 rounded-2xl shadow-2xl overflow-hidden transition-all duration-300">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#51bbfe]/20 bg-white/50 dark:bg-zinc-800/50">
          <div className="flex items-center gap-4">
            {recipientAvatar ? (
              <img 
                src={recipientAvatar} 
                alt={recipientName}
                className="w-10 h-10 rounded-full object-cover border-2 border-[#51bbfe]/40"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-gradient-to-r from-[#51bbfe] to-[#2a94d8] flex items-center justify-center text-white font-semibold">
                {recipientName.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <h2 className="text-lg font-semibold bg-gradient-to-r from-[#51bbfe] to-[#2a94d8] bg-clip-text text-transparent">
                {recipientName}
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">Online</p>
            </div>
          </div>
        </div>
        {/* Messages Container */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 bg-gradient-to-b from-white/40 to-zinc-50/40 dark:from-zinc-900/40 dark:to-zinc-950/40 min-h-[400px] max-h-[500px]">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                  message.sender === 'user'
                    ? 'bg-gradient-to-r from-[#51bbfe] to-[#2a94d8] text-white rounded-br-sm'
                    : 'bg-white/90 dark:bg-zinc-800/90 text-zinc-900 dark:text-white border border-[#51bbfe]/20 rounded-bl-sm'
                } shadow-md transition-all duration-200`}
              >
                <p className="text-sm leading-relaxed break-words">{message.text}</p>
                <p
                  className={`text-xs mt-1 ${
                    message.sender === 'user'
                      ? 'text-white/70'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {formatTime(message.timestamp)}
                </p>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <form onSubmit={handleSend} className="px-6 py-4 border-t border-[#51bbfe]/20 bg-white/50 dark:bg-zinc-800/50">
          <div className="flex gap-3">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 px-4 py-2.5 border border-[#51bbfe]/40 dark:border-[#51bbfe]/30 rounded-xl 
              focus:outline-none focus:ring-2 focus:ring-[#51bbfe] bg-white dark:bg-zinc-800/70 
              text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
            />
            <button
              type="submit"
              disabled={!inputValue.trim()}
              className="px-6 py-2.5 
              bg-gradient-to-r from-[#51bbfe] to-[#2a94d8] 
              text-white rounded-xl font-semibold 
              hover:scale-[1.02] active:scale-[0.98] 
              hover:from-[#3caaf7] hover:to-[#2387c8] 
              transition-all duration-200 shadow-lg shadow-[#51bbfe]/30 
              disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              Send
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
'use client'

import { useState, useEffect, useRef } from 'react';
import { X, Phone, Video, MoreVertical, Smile, Paperclip, Send } from 'lucide-react';
import { api } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';

interface Message {
  id: string;
  chatId: string;
  senderId: string;
  text?: string;
  mediaUrl?: string;
  createdAt: string;
  sender?: {
    id: string;
    username: string;
    avatarUrl?: string;
  };
}

export default function ChatView({ chat, currentUserId, onClose }: any) {
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const isInitialLoad = useRef(true);
  const socketRef = useSocket();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chat?.id) return;

    isInitialLoad.current = true;
    setLoadingMessages(true);
    api.getMessages(chat.id)
      .then((data: Message[]) => setMessages(data))
      .catch((err: any) => console.error('Failed to load messages', err))
      .finally(() => setLoadingMessages(false));
  }, [chat?.id]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !chat?.id) return;

    socket.emit('joinChat', chat.id);

    const handleNewMessage = (msg: Message) => {
      setMessages(prev => {
        if (prev.some(m => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    };

    socket.on('newMessage', handleNewMessage);

    return () => {
      socket.off('newMessage', handleNewMessage);
    };
  }, [chat?.id, socketRef]);

  useEffect(() => {
    if (!messagesEndRef.current || !messagesContainerRef.current) return;

    setTimeout(() => {
      if (isInitialLoad.current) {
        if (messagesContainerRef.current) {
          messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
        }
        isInitialLoad.current = false;
      } else {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }
    }, 0);
  }, [messages]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleSendMessage = () => {
    const text = message.trim();
    if (!text || !socketRef.current || !currentUserId) return;

    socketRef.current.emit('sendMessage', {
      chatId: chat.id,
      senderId: currentUserId,
      text,
    });

    setMessage('');
  };

  const otherMember = currentUserId
    ? chat.members?.find((m: any) => m.userId !== currentUserId)
    : chat.members?.[0];
  const displayName = otherMember?.user?.username ?? chat.id;
  const avatarInitials = displayName.slice(0, 2).toUpperCase();
  const avatarColors = [
    'bg-gradient-to-br from-violet-400 to-fuchsia-400',
    'bg-gradient-to-br from-blue-400 to-indigo-400',
    'bg-gradient-to-br from-pink-400 to-rose-400',
  ];
  const colorIndex = displayName.charCodeAt(0) % 3;

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="h-full backdrop-blur-[40px] bg-white/20 rounded-[35px] shadow-[0_8px_32px_0_rgba(31,38,135,0.07)] flex flex-col overflow-hidden border border-white/40">

      <div className="px-8 py-5 flex items-center justify-between border-b border-white/20 flex-shrink-0">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-medium text-lg shadow-md ${avatarColors[colorIndex]}`}>
              {avatarInitials}
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-slate-800 text-lg tracking-tight">{displayName}</h3>
          </div>
        </div>

        <div className="flex gap-3">
          <button className="p-2.5 bg-white/30 hover:bg-white/50 rounded-full transition-all backdrop-blur-md shadow-sm border border-white/30 text-slate-600 hover:text-slate-800">
            <Phone size={20} strokeWidth={1.5} />
          </button>
          <button className="p-2.5 bg-white/30 hover:bg-white/50 rounded-full transition-all backdrop-blur-md shadow-sm border border-white/30 text-slate-600 hover:text-slate-800">
            <Video size={20} strokeWidth={1.5} />
          </button>
          <button className="p-2.5 bg-white/30 hover:bg-white/50 rounded-full transition-all backdrop-blur-md shadow-sm border border-white/30 text-slate-600 hover:text-slate-800">
            <MoreVertical size={20} strokeWidth={1.5} />
          </button>
          <button
            onClick={onClose}
            className="p-2.5 bg-white/30 hover:bg-white/50 rounded-full transition-all backdrop-blur-md shadow-sm border border-white/30 ml-2 text-slate-600 hover:text-red-500/80"
          >
            <X size={20} strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto px-8 py-4 space-y-6 scrollbar-hide"
      >
        {loadingMessages ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-400"></div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-slate-400 text-sm">Немає повідомлень. Напишіть першим!</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isSent = msg.senderId === currentUserId;
            return (
              <div key={msg.id} className={`flex ${isSent ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[70%] px-6 py-4 shadow-sm ${isSent
                    ? 'bg-gradient-to-r from-[#8B5CF6] to-[#D946EF] text-white rounded-[24px] rounded-br-[4px]'
                    : 'bg-white/60 backdrop-blur-xl text-slate-800 rounded-[24px] rounded-bl-[4px] border border-white/40'
                    }`}
                >
                  {!isSent && (
                    <p className="text-[11px] font-semibold mb-1 text-purple-500">
                      {msg.sender?.username}
                    </p>
                  )}
                  <p className="text-[15px] leading-relaxed font-normal">{msg.text}</p>
                  <div className={`text-[10px] mt-1 text-right ${isSent ? 'text-white/70' : 'text-slate-500'}`}>
                    {formatTime(msg.createdAt)}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-6 pt-2 flex-shrink-0">
        <div className="flex items-center gap-3 backdrop-blur-[50px] bg-white/40 rounded-[24px] px-2 py-2 border border-white/50 shadow-inner">
          <button className="p-2 text-slate-500 hover:text-purple-500 transition-all rounded-full hover:bg-white/20">
            <Paperclip size={20} strokeWidth={1.5} />
          </button>
          <button className="p-2 text-slate-500 hover:text-purple-500 transition-all rounded-full hover:bg-white/20">
            <Smile size={20} strokeWidth={1.5} />
          </button>

          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
            placeholder="Введіть повідомлення..."
            className="flex-1 bg-transparent outline-none text-slate-700 placeholder-slate-500 text-[15px]"
          />

          <button
            onClick={handleSendMessage}
            className="p-3 bg-gradient-to-r from-[#8B5CF6] to-[#D946EF] text-white rounded-[20px] hover:shadow-lg hover:brightness-110 transition-all shadow-md transform hover:scale-105"
          >
            <Send size={18} strokeWidth={2} className="ml-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
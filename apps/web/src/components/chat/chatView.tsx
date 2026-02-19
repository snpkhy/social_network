'use client'

import { useState, useEffect, useRef } from 'react';
import { X, Phone, Video, MoreVertical, Smile, Paperclip, Send, ArrowLeft } from 'lucide-react';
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
        if (!messagesContainerRef.current) return;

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
    const displayName = otherMember?.user?.username ?? 'Чат';
    const avatarInitials = displayName.slice(0, 2).toUpperCase();

    const avatarColors = [
        'bg-gradient-to-br from-violet-400 to-rose-400',
        'bg-gradient-to-br from-blue-400 to-indigo-400',
        'bg-gradient-to-br from-pink-400 to-rose-400',
    ];
    const colorIndex = displayName.charCodeAt(0) % 3;

    const formatTime = (dateStr: string) => {
        const d = new Date(dateStr);
        return d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
    };

    return (
        <div className="flex-1 backdrop-blur-2xl bg-white/30 rounded-4xl shadow-2xl flex flex-col overflow-hidden border border-white/20">
            <div className="p-5 border-b border-white/20 flex items-center justify-between backdrop-blur-xl bg-white/20">
                <div className="flex items-center gap-4">
                    <button
                        type="button"
                        onClick={onClose}
                        className="md:hidden p-2 text-gray-600 hover:text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all"
                    >
                        <ArrowLeft size={20} />
                    </button>

                    <div className="relative">
                        <div className={`w-12 h-12 ${avatarColors[colorIndex]} rounded-xl flex items-center justify-center text-white font-semibold shadow-lg`}>
                            {avatarInitials}
                        </div>
                        {otherMember?.user?.online && (
                            <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-400 border-2 border-white rounded-full"></div>
                        )}
                    </div>

                    <div>
                        <h3 className="font-semibold text-gray-800">{displayName}</h3>
                        <p className="text-sm text-emerald-600">
                            {otherMember?.user?.online ? 'Онлайн' : 'Офлайн'}
                        </p>
                    </div>
                </div>

                <div className="flex gap-2">
                    <button type="button" className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all">
                        <Phone size={20} />
                    </button>
                    <button type="button" className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all">
                        <Video size={20} />
                    </button>
                    <button type="button" className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all">
                        <MoreVertical size={20} />
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2.5 text-rose-500 hover:bg-rose-100/50 rounded-xl transition-all ml-2"
                    >
                        <X size={20} />
                    </button>
                </div>
            </div>

            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-6 space-y-4">
                {loadingMessages ? (
                    <div className="flex items-center justify-center h-full">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-400"></div>
                    </div>
                ) : messages.length === 0 ? (
                    <div className="flex items-center justify-center h-full">
                        <p className="text-gray-500 text-sm">Немає повідомлень. Напишіть першим!</p>
                    </div>
                ) : (
                    messages.map((msg) => {
                        const isSent = msg.senderId === currentUserId;
                        return (
                            <div key={msg.id} className={`flex ${isSent ? 'justify-end' : 'justify-start'}`}>
                                <div
                                    className={`max-w-md px-5 py-3 rounded-2xl shadow-xl backdrop-blur-xl ${isSent
                                        ? 'bg-linear-to-r from-violet-400 to-rose-400 text-white rounded-br-md'
                                        : 'bg-white/50 border border-white/30 text-gray-800 rounded-bl-md'
                                        }`}
                                >
                                    {!isSent && (
                                        <p className="text-xs font-semibold mb-1 text-violet-600">
                                            {msg.sender?.username}
                                        </p>
                                    )}
                                    <p className="text-sm mb-1">{msg.text}</p>
                                    <span className={`text-xs ${isSent ? 'text-white/80' : 'text-gray-600'}`}>
                                        {formatTime(msg.createdAt)}
                                    </span>
                                </div>
                            </div>
                        );
                    })
                )}
                <div ref={messagesEndRef} />
            </div>

            <div className="p-5 border-t border-white/20 backdrop-blur-xl bg-white/20">
                <div className="flex items-center gap-2 md:gap-3">
                    <button type="button" className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all shrink-0">
                        <Paperclip size={20} />
                    </button>

                    <input
                        type="text"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                        placeholder="Введіть повідомлення..."
                        className="flex-1 h-12 px-5 backdrop-blur-xl bg-white/50 border border-white/40 rounded-full focus:outline-none focus:border-violet-400/60 transition-all text-gray-800 placeholder-gray-600 shadow-inner"
                    />

                    <button type="button" className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all shrink-0">
                        <Smile size={20} />
                    </button>

                    <button
                        type="button"
                        onClick={handleSendMessage}
                        className="h-12 w-12 bg-linear-to-r from-violet-400 to-rose-400 text-white rounded-2xl hover:from-violet-500 hover:to-rose-500 transition-all shadow-xl flex items-center justify-center shrink-0"
                    >
                        <Send size={20} />
                    </button>
                </div>
            </div>
        </div>
    );
}
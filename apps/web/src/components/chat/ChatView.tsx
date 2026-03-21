'use client'

import { useState, useEffect, useRef } from 'react';
import { X, Phone, Video, MoreVertical, Smile, Paperclip, Send, ArrowLeft } from 'lucide-react';
import { api } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '@/store/store';
import { setMessages, setLoading, addMessage } from '@/store/chatsSlice';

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
    const dispatch = useDispatch();
    const storedMessages = useSelector((state: RootState) => state.chats.messagesByChatId[chat?.id] || []);
    const isLoading = useSelector((state: RootState) => state.chats.loadingStates[chat?.id]);

    const isFirstTimeLoading = isLoading === undefined;
    const loadingMessages = isFirstTimeLoading || isLoading;

    const messages = storedMessages;

    const isInitialLoad = useRef(true);
    const socketRef = useSocket();
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messagesContainerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!chat?.id) return;

        isInitialLoad.current = true;

        if (storedMessages.length === 0 && isFirstTimeLoading) {
            dispatch(setLoading({ chatId: chat.id, isLoading: true }));
            api.getMessages(chat.id)
                .then((data: Message[]) => {
                    dispatch(setMessages({ chatId: chat.id, messages: data }));
                })
                .catch((err: any) => {
                    console.error('Failed to load messages', err);
                    dispatch(setLoading({ chatId: chat.id, isLoading: false }));
                });
        } else if (chat.messages && chat.messages.length === 0 && isFirstTimeLoading) {
            dispatch(setMessages({ chatId: chat.id, messages: [] }));
        }
    }, [chat?.id, dispatch, isFirstTimeLoading, storedMessages.length]);

    useEffect(() => {
        const socket = socketRef.current;
        if (!socket || !chat?.id) return;

        socket.emit('joinChat', chat.id);

        const handleNewMessage = (msg: Message) => {
            dispatch(addMessage({ chatId: chat.id, message: msg }));
        };

        socket.on('newMessage', handleNewMessage);

        return () => {
            socket.off('newMessage', handleNewMessage);
        };
    }, [chat?.id, dispatch]);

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

        const tempId = `temp-${Date.now()}`;
        const optimisticMessage: Message = {
            id: tempId,
            chatId: chat.id,
            senderId: currentUserId,
            text,
            createdAt: new Date().toISOString(),
            sender: {
                id: currentUserId,
                username: 'Ви',
            }
        };

        dispatch(addMessage({ chatId: chat.id, message: optimisticMessage }));

        socketRef.current.emit('sendMessage', {
            chatId: chat.id,
            senderId: currentUserId,
            text,
            tempId,
        });

        setMessage('');
    };

    const otherMember = chat.members?.find((m: any) => m.userId !== currentUserId) || chat.members?.[0];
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
        <div className="flex-1 h-full min-h-0 w-full min-w-0 backdrop-blur-2xl bg-white/30 rounded-[2rem] shadow-2xl flex flex-col overflow-hidden border border-white/20 transition-all duration-300 [isolation:isolate]">
            <div className="px-5 py-3 border-b border-white/20 flex items-center justify-between backdrop-blur-xl bg-white/20">
                <div className="flex items-center gap-4 min-w-0 pr-4">
                    <button
                        type="button"
                        onClick={onClose}
                        className="md:hidden p-2 text-gray-600 hover:text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all shrink-0"
                    >
                        <ArrowLeft size={20} />
                    </button>

                    <div className="relative shrink-0">
                        <div className={`w-10 h-10 ${avatarColors[colorIndex]} rounded-xl flex items-center justify-center text-white font-semibold shadow-lg`}>
                            {avatarInitials}
                        </div>
                        {otherMember?.user?.online && (
                            <div className="absolute bottom-0 right-0 flex items-center justify-center">
                                <span className="absolute w-3.5 h-3.5 bg-emerald-400 rounded-full animate-ping opacity-75"></span>
                                <span className="relative w-3.5 h-3.5 bg-emerald-500 border-2 border-white rounded-full"></span>
                            </div>
                        )}
                    </div>

                    <div className="min-w-0">
                        <h3 className="font-semibold text-gray-800 truncate">{displayName}</h3>
                        {otherMember?.user?.online && (
                            <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                </span>
                                <p className="text-xs text-emerald-600 font-medium truncate">
                                    В мережі
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex gap-1 sm:gap-2 shrink-0">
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

            <div ref={messagesContainerRef} className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4">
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
                                    className={`max-w-md min-w-0 px-5 py-3 rounded-2xl shadow-xl backdrop-blur-xl ${isSent
                                        ? 'bg-linear-to-r from-violet-400 to-rose-400 text-white rounded-br-md'
                                        : 'bg-white/50 border border-white/30 text-gray-800 rounded-bl-md'
                                        }`}
                                >
                                    {!isSent && (
                                        <p className="text-xs font-semibold mb-1 text-violet-600">
                                            {msg.sender?.username}
                                        </p>
                                    )}

                                    <p className="text-sm mb-1 break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
                                        {msg.text}
                                    </p>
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

            <div className="px-4 md:px-6 py-3 border-t border-white/20 backdrop-blur-xl bg-white/20">
                <div className="flex items-center gap-2">
                    <button type="button" className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all shrink-0">
                        <Paperclip size={20} />
                    </button>

                    <input
                        type="text"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                        placeholder="Введіть повідомлення..."
                        className="flex-1 min-w-0 py-2.5 px-4 backdrop-blur-xl bg-white/40 border border-white/30 rounded-xl focus:outline-none focus:border-violet-400/50 transition-all text-sm text-gray-800 placeholder-gray-500"
                    />

                    <button type="button" className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all shrink-0">
                        <Smile size={20} />
                    </button>

                    <button
                        type="button"
                        onClick={handleSendMessage}
                        className="p-2.5 bg-linear-to-r from-[#8B5CF6] to-[#D946EF] text-white rounded-xl hover:shadow-lg hover:brightness-110 transition-all shadow-md shrink-0 flex items-center justify-center"
                    >
                        <Send size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
}
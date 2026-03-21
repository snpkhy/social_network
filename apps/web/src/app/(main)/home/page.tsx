'use client'

import { useState, useEffect } from "react";
import Sidebar from "@/components/chat/SideBar";
import ChatView from "@/components/chat/ChatView";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { useSocket } from "@/hooks/useSocket";
import { X, Loader2 } from "lucide-react";

export default function MessengerApp() {
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [chats, setChats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  const [showNewChat, setShowNewChat] = useState(false);
  const [searchUsername, setSearchUsername] = useState('');
  const [foundUser, setFoundUser] = useState<any>(null);
  const [searchError, setSearchError] = useState('');
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);

  const socketRef = useSocket();

  useEffect(() => {
    api.getChats()
      .then(setChats)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !user?.id) return;

    socket.emit('userConnected', user.id);

    const bumpUnreadBadge = () => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('social:unread-refresh'));
      }
    };

    const handleGlobalNewMessage = (msg: any) => {
      setChats(prevChats => prevChats.map(chat => {
        if (chat.id === msg.chatId) {
          return {
            ...chat,
            messages: [msg]
          };
        }
        return chat;
      }));
      bumpUnreadBadge();
    };

    const handleUserOnline = (userId: string) => {
      setChats(prev => prev.map(chat => {
        const hasMember = chat.members?.some((m: any) => m.userId === userId);
        if (!hasMember) return chat;

        return {
          ...chat,
          members: chat.members.map((m: any) =>
            m.userId === userId ? { ...m, user: { ...m.user, online: true } } : m
          )
        };
      }));
    };

    const handleUserOffline = (userId: string) => {
      setChats(prev => prev.map(chat => {
        const hasMember = chat.members?.some((m: any) => m.userId === userId);
        if (!hasMember) return chat;

        return {
          ...chat,
          members: chat.members.map((m: any) =>
            m.userId === userId ? { ...m, user: { ...m.user, online: false } } : m
          )
        };
      }));
    };

    const handleNewChat = (newChat: any) => {
      setChats(prev => prev.some(c => c.id === newChat.id) ? prev : [newChat, ...prev]);
      bumpUnreadBadge();
    };

    socket.on('newMessage', handleGlobalNewMessage);
    socket.on('newChat', handleNewChat);
    socket.on('userOnline', handleUserOnline);
    socket.on('userOffline', handleUserOffline);

    return () => {
      socket.off('newMessage', handleGlobalNewMessage);
      socket.off('newChat', handleNewChat);
      socket.off('userOnline', handleUserOnline);
      socket.off('userOffline', handleUserOffline);
    };
  }, [user?.id]); // Removed socketRef from deps to prevent infinite re-renders

  const currentChat = chats.find(chat => String(chat.id) === selectedChat);

  const handleChatCreated = (newChat: any) => {
    setChats(prev => prev.some(c => c.id === newChat.id) ? prev : [newChat, ...prev]);
    setSelectedChat(String(newChat.id));
  };

  const handleSearch = async () => {
    if (!searchUsername.trim()) return;
    setSearching(true);
    setFoundUser(null);
    setSearchError('');
    try {
      const u = await api.searchUser(searchUsername.trim());
      setFoundUser(u);
    } catch {
      setSearchError('Користувача не знайдено');
    } finally {
      setSearching(false);
    }
  };

  const handleStartChat = async () => {
    if (!foundUser) return;
    setCreating(true);
    try {
      const chat = await api.createDirectChat(foundUser.id);
      console.log('Created chat data via API:', JSON.stringify(chat, null, 2));
      handleChatCreated(chat);
      closeModal();
    } catch {
      setSearchError('Не вдалося створити чат');
    } finally {
      setCreating(false);
    }
  };

  const closeModal = () => {
    setShowNewChat(false);
    setSearchUsername('');
    setFoundUser(null);
    setSearchError('');
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-purple-200 via-pink-100 to-blue-200 overflow-hidden relative">
      <div className="absolute top-0 left-0 w-125 h-125 bg-violet-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob"></div>
      <div className="absolute top-0 right-0 w-125 h-125 bg-rose-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob animation-delay-2000"></div>
      <div className="absolute bottom-0 left-1/2 w-125 h-125 bg-fuchsia-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob animation-delay-4000"></div>

      <div className="flex h-screen p-4 md:p-6 gap-4 md:gap-6 relative z-10">
        {currentChat ? (
          <>
            <div className="hidden md:block shrink-0">
              <Sidebar
                chats={chats}
                loading={loading}
                currentUserId={user?.id}
                selectedChat={selectedChat}
                onSelectChat={setSelectedChat}
                onNewChat={() => setShowNewChat(true)}
              />
            </div>
            <div className="flex-1 min-h-0 min-w-0 h-full w-full flex flex-col">
              <ChatView
                chat={currentChat}
                currentUserId={user?.id}
                onClose={() => setSelectedChat(null)}
              />
            </div>
          </>
        ) : (
          <>
            <div className="w-full md:w-auto">
              <Sidebar
                chats={chats}
                loading={loading}
                currentUserId={user?.id}
                selectedChat={selectedChat}
                onSelectChat={setSelectedChat}
                onNewChat={() => setShowNewChat(true)}
              />
            </div>
            <div className="hidden md:flex flex-1 min-h-0 min-w-0 backdrop-blur-2xl bg-white/30 rounded-4xl shadow-2xl items-center justify-center border border-white/20">
              <div className="text-center">
                <div className="w-24 h-24 mx-auto mb-6 bg-linear-to-br from-violet-400/20 to-rose-400/20 rounded-3xl flex items-center justify-center backdrop-blur-xl border border-white/30">
                  <svg className="w-12 h-12 text-violet-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold text-gray-800 mb-2">Оберіть чат</h3>
                <p className="text-gray-600">Виберіть розмову зі списку для початку спілкування</p>
              </div>
            </div>
          </>
        )}
      </div>

      {showNewChat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={closeModal} />
          <div className="relative w-full max-w-sm bg-white/90 backdrop-blur-xl rounded-[28px] p-6 shadow-2xl border border-white/60">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-slate-800 text-lg">Новий чат</h3>
              <button type="button" onClick={closeModal} className="text-slate-400 hover:text-slate-600 transition-colors p-1">
                <X size={20} />
              </button>
            </div>

            <div className="flex gap-2 mb-3">
              <input
                type="text"
                value={searchUsername}
                onChange={(e) => { setSearchUsername(e.target.value); setFoundUser(null); setSearchError(''); }}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="Введіть username..."
                className="flex-1 px-4 py-3 bg-white/60 border border-slate-200 rounded-2xl focus:outline-none focus:border-purple-400 text-sm text-slate-700 placeholder-slate-400"
                autoFocus
              />
              <button
                type="button"
                onClick={handleSearch}
                disabled={searching || !searchUsername.trim()}
                className="px-4 py-3 bg-linear-to-r from-[#8B5CF6] to-[#D946EF] text-white rounded-2xl text-sm font-medium hover:brightness-110 transition-all disabled:opacity-50 flex items-center gap-1"
              >
                {searching ? <Loader2 size={16} className="animate-spin" /> : 'Знайти'}
              </button>
            </div>

            {searchError && (
              <p className="text-red-400 text-sm mb-3 px-1">{searchError}</p>
            )}

            {foundUser && (
              <div className="flex items-center justify-between p-4 bg-white/60 rounded-2xl border border-slate-100 mt-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-linear-to-br from-violet-400 to-fuchsia-400 flex items-center justify-center text-white text-sm font-semibold">
                    {foundUser.username.slice(0, 2).toUpperCase()}
                  </div>
                  <span className="text-sm font-medium text-slate-700">{foundUser.username}</span>
                </div>
                <button
                  type="button"
                  onClick={handleStartChat}
                  disabled={creating}
                  className="px-4 py-2 bg-linear-to-r from-[#8B5CF6] to-[#D946EF] text-white rounded-xl text-sm font-medium hover:brightness-110 transition-all disabled:opacity-50 flex items-center gap-1"
                >
                  {creating ? <Loader2 size={14} className="animate-spin" /> : 'Написати'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes blob {
          0% { transform: translate(0px, 0px) scale(1); }
          33% { transform: translate(30px, -50px) scale(1.1); }
          66% { transform: translate(-20px, 20px) scale(0.9); }
          100% { transform: translate(0px, 0px) scale(1); }
        }
        .animate-blob { animation: blob 10s infinite; }
        .animation-delay-2000 { animation-delay: 2s; }
        .animation-delay-4000 { animation-delay: 4s; }
      `}</style>
    </div>
  );
}
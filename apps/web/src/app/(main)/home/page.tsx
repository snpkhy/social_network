'use client'

import { useState, useEffect } from "react";
import Sidebar from "@/components/chat/SideBar";
import ChatView from "@/components/chat/ChatView";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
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

  useEffect(() => {
    api.getChats()
      .then(setChats)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const currentChat = chats.find(chat => chat.id === selectedChat);

  const handleChatCreated = (newChat: any) => {
    setChats(prev => prev.some(c => c.id === newChat.id) ? prev : [newChat, ...prev]);
    setSelectedChat(newChat.id);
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
    <div className="h-screen bg-[#E0E5FF] overflow-hidden relative font-sans">
      {/* Background blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[900px] h-[900px] bg-purple-200/50 rounded-full mix-blend-multiply filter blur-[100px] animate-blob pointer-events-none"></div>
      <div className="absolute top-[-10%] right-[-10%] w-[900px] h-[900px] bg-blue-200/50 rounded-full mix-blend-multiply filter blur-[100px] animate-blob animation-delay-2000 pointer-events-none"></div>
      <div className="absolute bottom-[-20%] left-[20%] w-[900px] h-[900px] bg-pink-200/50 rounded-full mix-blend-multiply filter blur-[100px] animate-blob animation-delay-4000 pointer-events-none"></div>

      <div className="flex h-full p-8 gap-8 relative z-10 max-w-[1600px] mx-auto">
        <div className="flex-shrink-0 h-full">
          <Sidebar
            chats={chats}
            loading={loading}
            currentUserId={user?.id}
            selectedChat={selectedChat}
            onSelectChat={setSelectedChat}
            onNewChat={() => setShowNewChat(true)}
          />
        </div>

        <div className="flex-1 min-w-0 h-full">
          {currentChat ? (
            <ChatView
              chat={currentChat}
              currentUserId={user?.id}
              onClose={() => setSelectedChat(null)}
            />
          ) : (
            <div className="h-full w-full backdrop-blur-[40px] bg-white/20 rounded-[40px] shadow-[0_8px_32px_0_rgba(31,38,135,0.07)] flex items-center justify-center border border-white/40">
              <div className="text-center">
                <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-tr from-purple-400/20 to-pink-400/20 rounded-full flex items-center justify-center backdrop-blur-xl border border-white/50 shadow-inner">
                  <svg className="w-10 h-10 text-purple-500/70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <h3 className="text-xl font-medium text-slate-700 mb-2">Оберіть чат</h3>
                <p className="text-slate-500">Виберіть діалог або натисніть + для нового</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* New chat modal — rendered at page level, above everything */}
      {showNewChat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={closeModal} />
          <div className="relative w-full max-w-sm bg-white/90 backdrop-blur-xl rounded-[28px] p-6 shadow-2xl border border-white/60">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-slate-800 text-lg">Новий чат</h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600 transition-colors p-1">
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
                onClick={handleSearch}
                disabled={searching || !searchUsername.trim()}
                className="px-4 py-3 bg-gradient-to-r from-[#8B5CF6] to-[#D946EF] text-white rounded-2xl text-sm font-medium hover:brightness-110 transition-all disabled:opacity-50 flex items-center gap-1"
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
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-400 to-fuchsia-400 flex items-center justify-center text-white text-sm font-semibold">
                    {foundUser.username.slice(0, 2).toUpperCase()}
                  </div>
                  <span className="text-sm font-medium text-slate-700">{foundUser.username}</span>
                </div>
                <button
                  onClick={handleStartChat}
                  disabled={creating}
                  className="px-4 py-2 bg-gradient-to-r from-[#8B5CF6] to-[#D946EF] text-white rounded-xl text-sm font-medium hover:brightness-110 transition-all disabled:opacity-50 flex items-center gap-1"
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
'use client'

import { Search, Plus } from "lucide-react";
import ChatButton from "./ChatButton";

export default function Sidebar({ chats, loading, currentUserId, selectedChat, onSelectChat, onNewChat }: any) {
  return (
    <div className="w-80 h-full backdrop-blur-[40px] bg-white/20 rounded-[35px] shadow-[0_8px_32px_0_rgba(31,38,135,0.07)] flex flex-col overflow-hidden border border-white/40">
      <div className="p-6 pb-2">
        <div className="flex items-center gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-500" size={18} />
            <input
              type="text"
              placeholder="Пошук..."
              className="w-full pl-11 pr-4 py-3 backdrop-blur-xl bg-white/40 border border-white/50 rounded-2xl focus:outline-none focus:border-purple-300/50 focus:ring-2 focus:ring-purple-200/50 transition-all text-sm text-slate-700 placeholder-slate-500 shadow-inner"
            />
          </div>
          <button
            onClick={onNewChat}
            className="p-3 bg-gradient-to-r from-[#8B5CF6] to-[#D946EF] text-white rounded-2xl hover:shadow-lg hover:brightness-110 transition-all shadow-md flex-shrink-0"
            title="Новий чат"
          >
            <Plus size={20} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3 scrollbar-hide">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-400"></div>
          </div>
        ) : chats.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <p className="text-slate-400 text-sm text-center">Немає чатів.<br />Натисніть + щоб почати!</p>
          </div>
        ) : (
          chats.map((chat: any) => (
            <ChatButton
              key={chat.id}
              chat={chat}
              currentUserId={currentUserId}
              isActive={selectedChat === chat.id}
              onClick={() => onSelectChat(chat.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}
'use client';

import { useState } from 'react';
import { Search, Plus } from 'lucide-react';
import ChatButton from './ChatButton';
import BottomNavbar from '@/components/main/BottomNavbar';
import type { Chat } from '@/types/chat';

interface SidebarProps {
  chats: Chat[];
  loading: boolean;
  currentUserId: string | undefined;
  selectedChat: string | null;
  unreadTotal?: number;
  onSelectChat: (chatId: string) => void;
  onNewChat?: () => void;
}

export default function Sidebar({
  chats,
  loading,
  currentUserId,
  selectedChat,
  unreadTotal,
  onSelectChat,
  onNewChat,
}: SidebarProps) {
  const [search, setSearch] = useState('');

  const filteredChats = chats.filter((chat) => {
    const otherMember = currentUserId
      ? chat.members?.find((m) => m.userId !== currentUserId)
      : chat.members?.[0];
    const name = otherMember?.user?.username ?? '';
    return name.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="w-full md:w-80 lg:w-96 h-full backdrop-blur-2xl bg-white/30 rounded-[2rem] shadow-2xl flex flex-col overflow-hidden border border-white/20 transition-all duration-300 [isolation:isolate]">
      <div className="p-4 md:p-6 border-b border-white/20">
        <h2 className="text-2xl font-bold text-gray-800 mb-4">Повідомлення</h2>

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500" size={18} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Пошук..."
              className="w-full pl-10 pr-4 py-2.5 backdrop-blur-xl bg-white/40 border border-white/30 rounded-xl focus:outline-none focus:border-violet-400/50 transition-all text-sm text-gray-800 placeholder-gray-500"
            />
          </div>
          {onNewChat && (
            <button
              type="button"
              onClick={onNewChat}
              className="p-2.5 bg-linear-to-r from-[#8B5CF6] to-[#D946EF] text-white rounded-xl hover:shadow-lg hover:brightness-110 transition-all shadow-md shrink-0"
              title="Новий чат"
            >
              <Plus size={18} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-2 md:p-3 space-y-2 scrollbar-hide">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-400" />
          </div>
        ) : filteredChats.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <p className="text-gray-500 text-sm text-center whitespace-pre-line">
              {search ? 'Нічого не знайдено' : 'Немає чатів.\nНатисніть + щоб почати!'}
            </p>
          </div>
        ) : (
          filteredChats.map((chat) => (
            <ChatButton
              key={chat.id}
              chat={chat}
              currentUserId={currentUserId}
              isActive={selectedChat === chat.id}
              onClick={() => onSelectChat(String(chat.id))}
            />
          ))
        )}
      </div>

      <div className="p-3">
        <BottomNavbar
          activeTab="chats"
          {...(unreadTotal !== undefined ? { unreadTotal } : {})}
        />
      </div>
    </div>
  );
}

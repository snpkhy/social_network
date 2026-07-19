'use client';

import { useState } from 'react';
import { Search, Plus } from 'lucide-react';
import ChatButton from './ChatButton';
import BottomNavbar from '@/components/main/BottomNavbar';
import type { Chat } from '@/types/chat';
import { useSidebarCollapse } from '@/hooks/useSidebarCollapse';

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

  const {
    isCollapsed,
    isInstant,
    sidebarRef,
    expand,
    collapse,
    toggle,
  } = useSidebarCollapse();

  const filteredChats = chats.filter((chat) => {
    const otherMember = currentUserId
      ? chat.members?.find((m) => m.userId !== currentUserId)
      : chat.members?.[0];
    const name = otherMember?.user?.username ?? '';
    return name.toLowerCase().includes(search.toLowerCase());
  });

  const handleHandleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      collapse();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      expand();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle();
    }
  };

  return (
    <div
      ref={sidebarRef}
      style={{ touchAction: 'pan-y' }}
      className={`relative h-full backdrop-blur-2xl bg-white/30 rounded-[2rem] shadow-2xl flex flex-col overflow-hidden border border-white/20 select-none [isolation:isolate] ${
        isInstant
          ? 'transition-none'
          : 'transition-[width,min-width] duration-400 cubic-bezier(0.22,1,0.36,1)'
      } w-full ${isCollapsed ? 'md:w-20 md:min-w-[5rem]' : 'md:w-80 lg:w-96'}`}
    >
      {/* Interactive Purple Handle Pill — Desktop Only (hidden on mobile) */}
      <div
        tabIndex={0}
        role="button"
        aria-label={isCollapsed ? 'Розгорнути панель' : 'Згорнути панель'}
        className="hidden md:flex absolute right-1 top-1/2 -translate-y-1/2 z-30 p-1 cursor-ew-resize focus:outline-none group"
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
        onKeyDown={handleHandleKeyDown}
        title={isCollapsed ? 'Натисніть або потягніть (або стрілки ← →), щоб розгорнути' : 'Натисніть або потягніть (або стрілки ← →), щоб згорнути'}
      >
        <div className="w-1.5 h-9 rounded-full bg-violet-500/80 group-hover:bg-violet-600 active:scale-95 transition-all shadow-xs group-focus:ring-2 group-focus:ring-violet-400" />
      </div>

      {/* Header */}
      <div className={`border-b border-white/20 ${isCollapsed ? 'p-3 flex flex-col items-center gap-3' : 'p-4 md:p-6'}`}>
        {!isCollapsed ? (
          <div className="animate-sidebar-fade-in">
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
                  className="p-2.5 bg-linear-to-r from-[#8B5CF6] to-[#D946EF] text-white rounded-xl hover:shadow-lg hover:brightness-110 transition-all shadow-md shrink-0 cursor-pointer"
                  title="Новий чат"
                >
                  <Plus size={18} />
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Collapsed Header: Clicking search expands the sidebar */
          <div className="flex flex-col items-center w-full">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                expand();
              }}
              className="p-2.5 text-violet-600 bg-white/50 hover:bg-white/80 active:bg-white/90 rounded-xl transition-all shadow-xs border border-white/40 shrink-0 cursor-pointer flex items-center justify-center"
              title="Розгорнути панель пошуку"
            >
              <Search size={20} />
            </button>
          </div>
        )}
      </div>

      {/* Chat list */}
      <div className={`flex-1 min-h-0 overflow-y-auto space-y-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${isCollapsed ? 'p-2' : 'p-2 md:p-3'}`}>
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-400" />
          </div>
        ) : filteredChats.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <p className="text-gray-500 text-xs text-center whitespace-pre-line">
              {isCollapsed ? '—' : search ? 'Нічого не знайдено' : 'Немає чатів.\nНатисніть + щоб почати!'}
            </p>
          </div>
        ) : (
          filteredChats.map((chat) => (
            <ChatButton
              key={chat.id}
              chat={chat}
              currentUserId={currentUserId}
              isActive={selectedChat === chat.id}
              isCollapsed={isCollapsed}
              onClick={() => onSelectChat(String(chat.id))}
            />
          ))
        )}
      </div>

      {/* Bottom Navbar — hidden when collapsed */}
      {!isCollapsed && (
        <div className="p-3 animate-sidebar-fade-in">
          <BottomNavbar
            activeTab="chats"
            {...(unreadTotal !== undefined ? { unreadTotal } : {})}
          />
        </div>
      )}
    </div>
  );
}

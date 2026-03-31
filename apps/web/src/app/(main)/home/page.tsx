'use client'

import { useCallback, useEffect, useMemo, useState } from "react";
import Sidebar from "@/components/chat/SideBar";
import ChatView from "@/components/chat/ChatView";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { useSocket } from "@/hooks/useSocket";
import NewChatModal from "@/components/home/NewChatModal";
import type { Chat, Message } from "@/types/chat";

function normalizeChat(chat: Chat): Chat {
  return {
    ...chat,
    messages: chat.messages ?? [],
    unreadCount: chat.unreadCount ?? 0,
  };
}

function getChatActivityTimestamp(chat: Chat): number {
  const timestamp = chat.messages?.[0]?.createdAt ?? chat.createdAt;
  return timestamp ? new Date(timestamp).getTime() : 0;
}

function sortChats(chats: Chat[]): Chat[] {
  return [...chats].sort(
    (left, right) => getChatActivityTimestamp(right) - getChatActivityTimestamp(left),
  );
}

function mergeIncomingMessage(
  chats: Chat[],
  message: Message,
  currentUserId: string | undefined,
  selectedChatId: string | null,
): Chat[] {
  return sortChats(
    chats.map((chat) => {
      if (String(chat.id) !== String(message.chatId)) {
        return chat;
      }

      const isActiveChat = selectedChatId === String(chat.id);
      const isIncomingMessage = currentUserId
        ? message.senderId !== currentUserId
        : false;

      return {
        ...chat,
        messages: [message],
        unreadCount: isActiveChat
          ? 0
          : isIncomingMessage
            ? (chat.unreadCount ?? 0) + 1
            : (chat.unreadCount ?? 0),
      };
    }),
  );
}

function clearChatUnread(chats: Chat[], chatId: string): Chat[] {
  return chats.map((chat) =>
    String(chat.id) === String(chatId)
      ? { ...chat, unreadCount: 0 }
      : chat,
  );
}

export default function MessengerApp() {
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [chats, setChats] = useState<Chat[]>([]);
  const [loadedForUserId, setLoadedForUserId] = useState<string | null>(null);
  const { user, isAuthenticated, loading: authLoading } = useAuth();

  const [showNewChat, setShowNewChat] = useState(false);

  const socketRef = useSocket();

  const markChatAsRead = useCallback((chatId: string) => {
    setChats((prevChats) => clearChatUnread(prevChats, chatId));
    void api.markChatAsRead(chatId).catch((error: unknown) => {
      console.error('Failed to mark chat as read', error);
    });
  }, []);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !user?.id) return;

    let isMounted = true;
    api.getChats()
      .then((data: Chat[]) => {
        if (!isMounted) return;
        setChats(sortChats(data.map(normalizeChat)));
        setLoadedForUserId(user.id);
      })
      .catch((error: unknown) => {
        if (!isMounted) return;
        console.error('Failed to load chats', error);
        setLoadedForUserId(user.id);
      });

    return () => {
      isMounted = false;
    };
  }, [authLoading, isAuthenticated, user?.id]);

  const loading =
    authLoading || Boolean(isAuthenticated && user?.id && loadedForUserId !== user.id);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !user?.id) return;

    const handleGlobalNewMessage = (msg: Message) => {
      setChats((prevChats) =>
        mergeIncomingMessage(prevChats, msg, user.id, selectedChat),
      );

      if (
        msg.senderId !== user.id &&
        selectedChat === String(msg.chatId)
      ) {
        markChatAsRead(msg.chatId);
      }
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

    const handleNewChat = (newChat: Chat) => {
      const normalizedChat = normalizeChat(newChat);
      setChats((prevChats) =>
        prevChats.some((chat) => chat.id === normalizedChat.id)
          ? prevChats
          : sortChats([normalizedChat, ...prevChats]),
      );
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
  }, [markChatAsRead, selectedChat, socketRef, user?.id]);

  const unreadTotal = useMemo(
    () => chats.reduce((total, chat) => total + (chat.unreadCount ?? 0), 0),
    [chats],
  );

  const currentChat = chats.find(chat => String(chat.id) === selectedChat);

  const handleSelectChat = useCallback((chatId: string) => {
    setSelectedChat(chatId);
    markChatAsRead(chatId);
  }, [markChatAsRead]);

  const handleChatCreated = (newChat: Chat) => {
    const normalizedChat = normalizeChat(newChat);
    setChats((prevChats) =>
      prevChats.some((chat) => chat.id === normalizedChat.id)
        ? prevChats
        : sortChats([normalizedChat, ...prevChats]),
    );
    setSelectedChat(String(normalizedChat.id));
    markChatAsRead(String(normalizedChat.id));
    setShowNewChat(false);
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
                unreadTotal={unreadTotal}
                onSelectChat={handleSelectChat}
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
                unreadTotal={unreadTotal}
                onSelectChat={handleSelectChat}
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
        <NewChatModal 
          onClose={() => setShowNewChat(false)} 
          onChatCreated={handleChatCreated} 
        />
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

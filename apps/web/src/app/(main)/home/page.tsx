'use client'

import { useState } from "react";
import Sidebar from "@/components/chat/SideBar";
import ChatView from "@/components/chat/ChatView";

export default function HomePage() {
  const [selectedChat, setSelectedChat] = useState(null);

  const chats = [
    {
      id: 1,
      name: "Олександр Коваленко",
      avatar: "ОК",
      lastMessage: "Гаразд, зустрінемось завтра!",
      time: "14:32",
      unread: 2,
      online: true,
      messages: [
        { id: 1, text: "Привіт! Як справи?", time: "14:20", sent: false },
        { id: 2, text: "Привіт! Все чудово, дякую! А в тебе?", time: "14:25", sent: true },
        { id: 3, text: "Теж добре! Хотів запитати про завтрашню зустріч", time: "14:30", sent: false },
        { id: 4, text: "Гаразд, зустрінемось завтра!", time: "14:32", sent: true }
      ]
    },
    {
      id: 2,
      name: "Марія Шевченко",
      avatar: "МШ",
      lastMessage: "Дякую за допомогу 💜",
      time: "12:15",
      unread: 0,
      online: true,
      messages: [
        { id: 1, text: "Можеш допомогти з проектом?", time: "12:10", sent: false },
        { id: 2, text: "Звісно! Що потрібно?", time: "12:12", sent: true },
        { id: 3, text: "Дякую за допомогу 💜", time: "12:15", sent: false }
      ]
    },
    {
      id: 3,
      name: "Ігор Петренко",
      avatar: "ІП",
      lastMessage: "Відправив тобі файли",
      time: "Вчора",
      unread: 0,
      online: false,
      messages: [
        { id: 1, text: "Відправив тобі файли", time: "Вчора", sent: false }
      ]
    },
    {
      id: 4,
      name: "Катерина Мельник",
      avatar: "КМ",
      lastMessage: "Все добре, дякую!",
      time: "Вчора",
      unread: 5,
      online: false,
      messages: [
        { id: 1, text: "Як твої справи?", time: "Вчора", sent: false },
        { id: 2, text: "Все добре, дякую!", time: "Вчора", sent: false }
      ]
    }
  ];

  const currentChat = chats.find(chat => chat.id === selectedChat);

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-200 via-pink-100 to-blue-200 overflow-hidden relative">
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-violet-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob"></div>
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-rose-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob animation-delay-2000"></div>
      <div className="absolute bottom-0 left-1/2 w-[500px] h-[500px] bg-fuchsia-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob animation-delay-4000"></div>

      <div className="flex h-screen p-6 gap-6 relative z-10">
        <Sidebar
          chats={chats}
          selectedChat={selectedChat}
          onSelectChat={setSelectedChat}
        />

        {currentChat ? (
          <ChatView chat={currentChat} onClose={() => setSelectedChat(null)} />
        ) : (
          <div className="flex-1 backdrop-blur-2xl bg-white/30 rounded-[32px] shadow-2xl flex items-center justify-center border border-white/20">
            <div className="text-center">
              <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-violet-400/20 to-rose-400/20 rounded-3xl flex items-center justify-center backdrop-blur-xl border border-white/30">
                <svg className="w-12 h-12 text-violet-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-800 mb-2">Оберіть чат</h3>
              <p className="text-gray-600">Виберіть розмову зі списку для початку спілкування</p>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
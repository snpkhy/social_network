'use client'

import { useState } from "react";
import Sidebar from "@/components/chat/SideBar";
import ChatView from "@/components/chat/chatView";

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
    },
     {
      id: 5,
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
    },
     {
      id: 6,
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
    },
     {
      id: 7,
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
    },
     {
      id: 8,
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
    },
     {
      id: 9,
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
    },
     {
      id: 10,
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
    <div className="min-h-screen bg-linear-to-br from-purple-200 via-pink-100 to-blue-200 overflow-hidden relative">
      <div className="absolute top-0 left-0 w-125 h-125 bg-violet-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob"></div>
      <div className="absolute top-0 right-0 w-125 h-125 bg-rose-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob animation-delay-2000"></div>
      <div className="absolute bottom-0 left-1/2 w-125 h-125 bg-fuchsia-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob animation-delay-4000"></div>

      <div className="flex h-screen p-4 md:p-6 gap-4 md:gap-6 relative z-10">
        {/* На малих екранах: якщо чат відкритий - ховаємо сайдбар, якщо ні - показуємо на всю ширину */}
        {currentChat ? (
          <>
            {/* Сайдбар тільки на десктопі, коли відкритий чат */}
            <div className="hidden md:block">
              <Sidebar
                chats={chats}
                selectedChat={selectedChat}
                onSelectChat={setSelectedChat}
              />
            </div>
            {/* Чат на всю ширину на мобільних, з сайдбаром на десктопі */}
            <ChatView chat={currentChat} onClose={() => setSelectedChat(null)} />
          </>
        ) : (
          <>
            {/* Коли чат не відкритий: на мобільних показуємо сайдбар на всю ширину, на десктопі - з порожньою областю */}
            <div className="w-full md:w-auto">
              <Sidebar
                chats={chats}
                selectedChat={selectedChat}
                onSelectChat={setSelectedChat}
              />
            </div>
            <div className="hidden md:flex flex-1 backdrop-blur-2xl bg-white/30 rounded-4xl shadow-2xl items-center justify-center border border-white/20">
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

    </div>
  );
}
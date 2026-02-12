import { Search } from "lucide-react";
import ChatButton from "../chat/chatButton";

export default function Sidebar({ chats, selectedChat, onSelectChat }: any) {
  return (
    <div className="w-[76px] md:w-80 backdrop-blur-2xl bg-white/30 rounded-[32px] shadow-2xl flex flex-col overflow-hidden border border-white/20">
      {/* Верхня частина (заголовок + пошук) показується тільки на ширших екранах */}
      <div className="hidden md:block p-6 border-b border-white/20">
        <h2 className="text-2xl font-bold text-gray-800 mb-4">Повідомлення</h2>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500" size={18} />
          <input
            type="text"
            placeholder="Пошук..."
            className="w-full pl-10 pr-4 py-2.5 backdrop-blur-xl bg-white/40 border border-white/30 rounded-xl focus:outline-none focus:border-violet-400/50 transition-all text-sm text-gray-800 placeholder-gray-500"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 md:p-3 space-y-2">
        {chats.map((chat: any) => (
          <ChatButton
            key={chat.id}
            chat={chat}
            isActive={selectedChat === chat.id}
            onClick={() => onSelectChat(chat.id)}
          />
        ))}
      </div>
    </div>
  );
}
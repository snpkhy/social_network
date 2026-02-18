import { useState } from "react";
import { Search } from "lucide-react";
import ChatButton from "../chat/chatButton";
import ButtomNavbar from "../main/BottomNavbar";

export default function Sidebar({ chats, selectedChat, onSelectChat }: any) {
  const [activeTab, setActiveTab] = useState<"contacts" | "calls" | "chats" | "settings">("chats");

  return (
    <div className="w-full md:w-[76px] lg:w-80 h-full backdrop-blur-2xl bg-white/30 rounded-[32px] shadow-2xl flex flex-col overflow-hidden border border-white/20">
      {/* Верхня частина (заголовок + пошук): видима на малих (< md) і великих (lg+), прихована на середніх (md) коли вузький */}
      <div className="block md:hidden lg:block p-4 md:p-6 border-b border-white/20">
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

      <div className="flex-1 min-h-0 overflow-y-auto p-2 md:p-3 space-y-2">
        {chats.map((chat: any) => (
          <ChatButton
            key={chat.id}
            chat={chat}
            isActive={selectedChat === chat.id}
            onClick={() => onSelectChat(chat.id)}
          />
        ))}
      </div>

      {/* Нижня панель навігації як у Telegram, всередині сайдбару */}
      <div className="block mt-auto shrink-0 p-2 md:p-3">
        <ButtomNavbar activeTab={activeTab} onChangeTab={setActiveTab} />
      </div>
    </div>
  );
}

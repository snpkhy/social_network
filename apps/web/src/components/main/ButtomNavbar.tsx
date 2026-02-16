'use client'

import Link from "next/link";
import { Brain, Phone, Settings, User } from "lucide-react";

type Tab = "contacts" | "calls" | "chats" | "settings";

interface ButtomNavbarProps {
  activeTab?: Tab;
  onChangeTab?: (tab: Tab) => void;
}

export default function ButtomNavbar({ activeTab = "chats", onChangeTab }: ButtomNavbarProps) {
  return (
    <div className="backdrop-blur-xl bg-white/30 border-t border-white/20 px-6 py-2 w-full rounded-3xl flex items-center justify-between">
      <button
        className={`flex flex-col items-center justify-center gap-1 text-xs ${
          activeTab === "contacts" ? "text-violet-600" : "text-gray-500 hover:text-violet-500"
        } transition-colors`}
        onClick={() => onChangeTab?.("contacts")}
      >
        <div className="w-10 h-10 rounded-full bg-white/80 flex items-center justify-center shadow-md">
          <User size={19} />
        </div>
      </button>

      <button
        className={`flex flex-col items-center justify-center gap-1 text-xs ${
          activeTab === "calls" ? "text-violet-600" : "text-gray-500 hover:text-violet-500"
        } transition-colors`}
        onClick={() => onChangeTab?.("calls")}
      >
        <div className="w-10 h-10 rounded-full bg-white/80 flex items-center justify-center shadow-md">
          <Phone size={19} />
        </div>
      </button>

      <button
        className={`flex flex-col items-center justify-center gap-1 text-xs ${
          activeTab === "chats" ? "text-violet-600" : "text-gray-500 hover:text-violet-500"
        } transition-colors`}
        onClick={() => onChangeTab?.("chats")}
      >
        <div className="w-12 h-12 rounded-full bg-linear-to-br from-violet-400 to-rose-400 flex items-center justify-center shadow-lg border-2 border-white/60">
          <Brain size={21} className="text-white" />
        </div>
      </button>

      <Link
        href="/settings"
        className={`flex flex-col items-center justify-center gap-1 text-xs ${
          activeTab === "settings" ? "text-violet-600" : "text-gray-500 hover:text-violet-500"
        } transition-colors`}
        onClick={() => onChangeTab?.("settings")}
      >
        <div className="w-10 h-10 rounded-full bg-white/80 flex items-center justify-center shadow-md">
          <Settings size={19} />
        </div>
      </Link>

      <Link href="/home" className="relative shrink-0">
        <div className="w-9 h-9 rounded-full bg-linear-to-br from-violet-400 to-rose-400 overflow-hidden shadow-lg border-2 border-white">
          {/* Тут можна підставити реальний аватар користувача */}
        </div>
        <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-linear-to-r from-violet-400 to-rose-500 flex items-center justify-center border-2 border-white">
          <span className="text-[10px] font-bold text-white">15</span>
        </div>
      </Link>
    </div>
  );
}

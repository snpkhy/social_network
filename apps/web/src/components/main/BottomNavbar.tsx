'use client'

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Brain, Phone, Settings, User } from "lucide-react";

import { Tab } from "@/types/navigation";
import { useAuth } from "@/hooks/useAuth";
import { initialsFromUsername } from "@/lib/userDisplay";
import { resolveUploadUrl } from "@/lib/uploads";
import { api } from "@/lib/api";

interface ButtomNavbarProps {
  activeTab?: Tab;
  onChangeTab?: (tab: Tab) => void;
  unreadTotal?: number;
}

export default function ButtomNavbar({
  activeTab = "chats",
  onChangeTab,
  unreadTotal,
}: ButtomNavbarProps) {
  const { user } = useAuth();
  const pathname = usePathname();
  const avatar = user?.avatarUrl?.trim();
  const initials = initialsFromUsername(user?.username);
  const [fetchedUnreadTotal, setFetchedUnreadTotal] = useState(0);

  const loadUnread = useCallback(() => {
    if (!user?.id) return;
    api
      .getUnreadMessagesCount()
      .then(setFetchedUnreadTotal)
      .catch(() => setFetchedUnreadTotal(0));
  }, [user?.id]);

  useEffect(() => {
    if (unreadTotal !== undefined) return;
    loadUnread();
  }, [loadUnread, pathname, unreadTotal]);

  useEffect(() => {
    if (unreadTotal !== undefined || !user?.id) return;
    if (!user?.id) return;
    const interval = setInterval(loadUnread, 12000);
    const onVisible = () => {
      if (document.visibilityState === "visible") loadUnread();
    };
    const onSocketHint = () => loadUnread();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("social:unread-refresh", onSocketHint);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("social:unread-refresh", onSocketHint);
    };
  }, [user?.id, loadUnread, unreadTotal]);

  const resolvedUnreadTotal = unreadTotal ?? fetchedUnreadTotal;

  const badgeText =
    resolvedUnreadTotal > 99
      ? "99+"
      : resolvedUnreadTotal > 0
        ? String(resolvedUnreadTotal)
        : null;

  return (
    <div className="backdrop-blur-xl bg-white/30 border-t border-white/20 px-6 py-2 w-full rounded-3xl flex items-center justify-between">
      <button
        type="button"
        className={`flex flex-col items-center justify-center gap-1 text-xs ${activeTab === "contacts" ? "text-violet-600" : "text-gray-500 hover:text-violet-500"
          } transition-colors`}
        onClick={() => onChangeTab?.("contacts")}
      >
        <div className="w-10 h-10 rounded-full bg-white/80 flex items-center justify-center shadow-md">
          <User size={19} />
        </div>
      </button>

      <button
        type="button"
        className={`flex flex-col items-center justify-center gap-1 text-xs ${activeTab === "calls" ? "text-violet-600" : "text-gray-500 hover:text-violet-500"
          } transition-colors`}
        onClick={() => onChangeTab?.("calls")}
      >
        <div className="w-10 h-10 rounded-full bg-white/80 flex items-center justify-center shadow-md">
          <Phone size={19} />
        </div>
      </button>

      <button
        type="button"
        className={`flex flex-col items-center justify-center gap-1 text-xs ${activeTab === "chats" ? "text-violet-600" : "text-gray-500 hover:text-violet-500"
          } transition-colors`}
        onClick={() => onChangeTab?.("chats")}
      >
        <div className="w-12 h-12 rounded-full bg-linear-to-br from-violet-400 to-rose-400 flex items-center justify-center shadow-lg border-2 border-white/60">
          <Brain size={21} className="text-white" />
        </div>
      </button>

      <Link
        type="button"
        href="/settings"
        className={`flex flex-col items-center justify-center gap-1 text-xs ${activeTab === "settings" ? "text-violet-600" : "text-gray-500 hover:text-violet-500"
          } transition-colors`}
        onClick={() => onChangeTab?.("settings")}
      >
        <div className="w-10 h-10 rounded-full bg-white/80 flex items-center justify-center shadow-md">
          <Settings size={19} />
        </div>
      </Link>

      <Link href="/home" className="relative shrink-0" title="Профіль">
        <div className="w-9 h-9 rounded-full bg-linear-to-br from-violet-400 to-rose-400 overflow-hidden shadow-lg border-2 border-white flex items-center justify-center text-[10px] font-bold text-white">
          {avatar ? (
            <img src={resolveUploadUrl(avatar)} alt="" className="w-full h-full object-cover" />
          ) : (
            initials
          )}
        </div>
        {badgeText ? (
          <div className="absolute -top-1 -right-1 min-w-[1.25rem] h-5 px-0.5 rounded-full bg-linear-to-r from-violet-400 to-rose-500 flex items-center justify-center border-2 border-white">
            <span className="text-[10px] font-bold text-white tabular-nums leading-none">{badgeText}</span>
          </div>
        ) : null}
      </Link>
    </div>
  );
}

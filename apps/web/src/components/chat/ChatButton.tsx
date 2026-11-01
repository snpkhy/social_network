"use client";

import { getAvatarColorClass } from "@/lib/avatarColors";
import { initialsFromUsername } from "@/lib/userDisplay";
import { resolveUploadUrl } from "@/lib/uploads";
import StatusOrb from "@/components/online/StatusOrb";
import type { Chat, ChatMember } from "@/types/chat";

interface ChatButtonProps {
  chat: Chat;
  currentUserId: string | undefined;
  isActive: boolean;
  isCollapsed?: boolean;
  onClick: (e: React.MouseEvent | React.KeyboardEvent) => void;
}

export default function ChatButton({
  chat,
  currentUserId,
  isActive,
  isCollapsed = false,
  onClick,
}: ChatButtonProps) {
  const otherMember: ChatMember | undefined =
    chat.members?.find((m) => m.userId !== currentUserId) || chat.members?.[0];
  const displayName = otherMember?.user?.username ?? "Чат";
  const avatarInitials = initialsFromUsername(displayName);
  const colorClass = getAvatarColorClass(displayName);

  const lastMessage = chat.messages?.[0];
  let lastMessageText = "Немає повідомлень";
  if (lastMessage) {
    if (lastMessage.videoUrl) lastMessageText = "📹 Відеоповідомлення";
    else if (lastMessage.voiceUrl) lastMessageText = "🎤 Голосове повідомлення";
    else if (lastMessage.text) lastMessageText = lastMessage.text;
    else if (lastMessage.encryptedPayload) lastMessageText = "Зашифроване повідомлення";
  }
  const lastMessageTime = lastMessage
    ? new Date(lastMessage.createdAt).toLocaleTimeString("uk-UA", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  const isOnline = otherMember?.user?.online;
  const unreadCount = chat.unreadCount || 0;

  return (
    <div
      role="button"
      tabIndex={0}
      title={isCollapsed ? displayName : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          if (e.key === " ") {
            e.preventDefault();
          }
          onClick(e);
        }
      }}
      className={`backdrop-blur-xl bg-white/40 border border-white/30 rounded-2xl shadow-xl transition-all duration-300 cursor-pointer hover:bg-white/50 hover:border-purple-300/50 ${
        isCollapsed ? "p-2 flex justify-center items-center" : "p-2 md:p-3"
      } ${
        isActive ? "bg-white/60 border-purple-400/60 shadow-2xl ring-2 ring-violet-400/40" : ""
      }`}
    >
      <div className={`flex items-center gap-2 md:gap-3 ${isCollapsed ? "justify-center" : "justify-center md:justify-start"}`}>
        <div className="relative shrink-0">
          <div
            className={`w-12 h-12 ${colorClass} rounded-xl flex items-center justify-center text-white font-semibold shadow-lg overflow-hidden`}
          >
            {otherMember?.user?.avatarUrl?.trim() ? (
              <img
                src={resolveUploadUrl(otherMember.user.avatarUrl.trim())}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              avatarInitials
            )}
          </div>
          <StatusOrb online={!!isOnline} size="sm" anchored />

          {unreadCount > 0 && (
            <div className="absolute -top-1 -right-1 w-5 h-5 bg-linear-to-r from-violet-400 to-rose-500 rounded-full flex items-center justify-center border-2 border-white">
              <span className="text-xs text-white font-bold">
                {unreadCount}
              </span>
            </div>
          )}
        </div>

        {!isCollapsed && (
          <div className="flex md:hidden lg:flex flex-1 flex-col min-w-0">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-gray-800 truncate">
                {displayName}
              </p>
              <p className="text-xs text-gray-600 whitespace-nowrap">
                {lastMessageTime}
              </p>
            </div>
            <p className="text-sm text-gray-600 line-clamp-1">
              {lastMessageText}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

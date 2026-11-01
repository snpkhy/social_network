'use client';

import { X, Phone, Video, MoreVertical, ArrowLeft } from 'lucide-react';
import { getAvatarColorClass } from '@/lib/avatarColors';
import { initialsFromUsername } from '@/lib/userDisplay';
import { resolveUploadUrl } from '@/lib/uploads';
import { formatLastSeen } from '@/lib/lastSeen';
import type { ChatMember } from '@/types/chat';

interface ChatHeaderProps {
  displayName: string;
  otherMember: ChatMember | undefined;
  onClose: () => void;
  onStartAudioCall?: () => void;
  onStartVideoCall?: () => void;
  callDisabled?: boolean;
}

export default function ChatHeader({
  displayName,
  otherMember,
  onClose,
  onStartAudioCall,
  onStartVideoCall,
  callDisabled = false,
}: ChatHeaderProps) {
  const avatarInitials = initialsFromUsername(displayName);
  const colorClass = getAvatarColorClass(displayName);
  const isOnline = otherMember?.user?.online;
  const lastSeenLabel = !isOnline
    ? formatLastSeen(otherMember?.user?.lastSeen)
    : null;

  return (
    <div className="px-3 sm:px-4 py-2 border-b border-white/20 flex items-center justify-between gap-2 backdrop-blur-xl bg-white/20">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={onClose}
          className="md:hidden p-1.5 text-gray-600 hover:text-violet-500 hover:bg-violet-100/50 rounded-lg transition-all shrink-0"
          aria-label="Назад"
        >
          <ArrowLeft size={20} />
        </button>

        <div className="relative shrink-0">
          <div
            className={`w-9 h-9 ${colorClass} rounded-xl flex items-center justify-center text-white text-sm font-semibold shadow-lg overflow-hidden`}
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
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-gray-800 text-sm truncate leading-tight">
            {displayName}
          </h3>
          {isOnline ? (
            <p className="text-[11px] text-sky-500 font-medium truncate leading-tight">
              В мережі
            </p>
          ) : lastSeenLabel ? (
            <p className="text-[11px] text-gray-500 truncate leading-tight">
              {lastSeenLabel}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
        <button
          type="button"
          onClick={onStartAudioCall}
          disabled={callDisabled || !onStartAudioCall}
          className="p-2 text-violet-500 hover:bg-violet-100/50 rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Аудіодзвінок"
        >
          <Phone size={18} />
        </button>
        <button
          type="button"
          onClick={onStartVideoCall}
          disabled={callDisabled || !onStartVideoCall}
          className="p-2 text-violet-500 hover:bg-violet-100/50 rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Відеодзвінок"
        >
          <Video size={18} />
        </button>
        <button
          type="button"
          className="p-2 text-violet-500 hover:bg-violet-100/50 rounded-lg transition-all"
          aria-label="Більше"
        >
          <MoreVertical size={18} />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="hidden md:inline-flex p-2 text-rose-500 hover:bg-rose-100/50 rounded-lg transition-all ml-1"
          aria-label="Закрити чат"
        >
          <X size={18} />
        </button>
      </div>
    </div>
  );
}

'use client';

import { X, Phone, Video, MoreVertical, ArrowLeft } from 'lucide-react';
import { getAvatarColorClass } from '@/lib/avatarColors';
import { initialsFromUsername } from '@/lib/userDisplay';
import { formatLastSeen } from '@/lib/lastSeen';
import type { ChatMember } from '@/types/chat';

interface ChatHeaderProps {
  displayName: string;
  otherMember: ChatMember | undefined;
  onClose: () => void;
  onStartAudioCall?: () => void;
  callDisabled?: boolean;
}

export default function ChatHeader({
  displayName,
  otherMember,
  onClose,
  onStartAudioCall,
  callDisabled = false,
}: ChatHeaderProps) {
  const avatarInitials = initialsFromUsername(displayName);
  const colorClass = getAvatarColorClass(displayName);
  const isOnline = otherMember?.user?.online;
  const lastSeenLabel = !isOnline
    ? formatLastSeen(otherMember?.user?.lastSeen)
    : null;

  return (
    <div className="px-5 py-3 border-b border-white/20 flex items-center justify-between backdrop-blur-xl bg-white/20">
      <div className="flex items-center gap-4 min-w-0 pr-4">
        <button
          type="button"
          onClick={onClose}
          className="md:hidden p-2 text-gray-600 hover:text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all shrink-0"
        >
          <ArrowLeft size={20} />
        </button>

        <div className="relative shrink-0">
          <div className={`w-10 h-10 ${colorClass} rounded-xl flex items-center justify-center text-white font-semibold shadow-lg`}>
            {avatarInitials}
          </div>
        </div>

        <div className="min-w-0">
          <h3 className="font-semibold text-gray-800 truncate">{displayName}</h3>
          {isOnline ? (
            <p className="text-xs text-sky-500 font-medium truncate mt-0.5">В мережі</p>
          ) : lastSeenLabel ? (
            <p className="text-xs text-gray-500 mt-0.5 truncate">{lastSeenLabel}</p>
          ) : null}
        </div>
      </div>

      <div className="flex gap-1 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onStartAudioCall}
          disabled={callDisabled || !onStartAudioCall}
          className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Аудіодзвінок"
        >
          <Phone size={20} />
        </button>
        <button type="button" className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all">
          <Video size={20} />
        </button>
        <button type="button" className="p-2.5 text-violet-500 hover:bg-violet-100/50 rounded-xl transition-all">
          <MoreVertical size={20} />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="p-2.5 text-rose-500 hover:bg-rose-100/50 rounded-xl transition-all ml-2"
        >
          <X size={20} />
        </button>
      </div>
    </div>
  );
}

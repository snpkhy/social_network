'use client'

const AVATAR_COLORS = [
  'bg-gradient-to-br from-violet-400 to-fuchsia-400',
  'bg-gradient-to-br from-blue-400 to-indigo-400',
  'bg-gradient-to-br from-pink-400 to-rose-400',
];

export default function ChatButton({ chat, currentUserId, isActive, onClick }: any) {
  const otherMember = currentUserId
    ? chat.members?.find((m: any) => m.userId !== currentUserId)
    : chat.members?.[0];
  const displayName = otherMember?.user?.username ?? 'Чат';
  const avatarInitials = displayName.slice(0, 2).toUpperCase();
  const colorIndex = displayName.charCodeAt(0) % 3;

  const lastMessage = chat.messages?.[0];
  const lastMessageText = lastMessage?.text ?? 'Немає повідомлень';
  const lastMessageTime = lastMessage
    ? new Date(lastMessage.createdAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
    : '';

  return (
    <div
      onClick={onClick}
      className={`relative rounded-[24px] p-4 transition-all duration-300 cursor-pointer group ${isActive
        ? 'bg-gradient-to-r from-[#E5DEFF] to-[#FCE7F3] shadow-md border border-white/60'
        : 'bg-white/30 hover:bg-white/50 border border-white/20'
        }`}
    >
      <div className="flex items-center gap-3 relative z-10">
        <div className="relative flex-shrink-0">
          <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-medium text-sm shadow-md ${AVATAR_COLORS[colorIndex]}`}>
            {avatarInitials}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <h3 className={`text-sm font-semibold truncate ${isActive ? 'text-slate-800' : 'text-slate-700'}`}>
              {displayName}
            </h3>
            <span className="text-[11px] font-medium text-slate-500">
              {lastMessageTime}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <p className={`text-xs truncate max-w-[140px] ${isActive ? 'text-slate-600' : 'text-slate-500'}`}>
              {lastMessageText}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
'use client'

const AVATAR_COLORS = [
  'bg-gradient-to-br from-violet-400 to-fuchsia-400',
  'bg-gradient-to-br from-blue-400 to-indigo-400',
  'bg-gradient-to-br from-pink-400 to-rose-400',
];

export default function ChatButton({ chat, currentUserId, isActive, onClick }: any) {
  const otherMember = chat.members?.find((m: any) => m.userId !== currentUserId) || chat.members?.[0];
  const displayName = otherMember?.user?.username ?? 'Чат';
  const avatarInitials = displayName.slice(0, 2).toUpperCase();
  const colorIndex = displayName.charCodeAt(0) % 3;

  const lastMessage = chat.messages?.[0];
  const lastMessageText = lastMessage?.text ?? 'Немає повідомлень';
  const lastMessageTime = lastMessage
    ? new Date(lastMessage.createdAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
    : '';

  const isOnline = otherMember?.user?.online;
  const unreadCount = chat.unreadCount || 0;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          if (e.key === ' ') {
            e.preventDefault();
          }
          onClick(e);
        }
      }}
      className={`backdrop-blur-xl bg-white/40 border border-white/30 rounded-2xl shadow-xl p-2 md:p-3 transition-all duration-300 cursor-pointer hover:bg-white/50 hover:border-purple-300/50 ${isActive ? 'bg-white/60 border-purple-400/60 shadow-2xl' : ''
        }`}
    >
      <div className="flex items-center gap-2 md:gap-3 justify-center md:justify-start">
        <div className="relative shrink-0">
          <div className={`w-12 h-12 ${AVATAR_COLORS[colorIndex]} rounded-xl flex items-center justify-center text-white font-semibold shadow-lg`}>
            {avatarInitials}
          </div>
          {isOnline && (
            <div className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center">
              <span className="absolute w-3.5 h-3.5 bg-emerald-400 rounded-full animate-ping opacity-75"></span>
              <span className="relative w-3.5 h-3.5 bg-emerald-500 border-2 border-white rounded-full"></span>
            </div>
          )}
          {unreadCount > 0 && (
            <div className="absolute -top-1 -right-1 w-5 h-5 bg-linear-to-r from-violet-400 to-rose-500 rounded-full flex items-center justify-center border-2 border-white">
              <span className="text-xs text-white font-bold">{unreadCount}</span>
            </div>
          )}
        </div>

        <div className="flex md:hidden lg:flex flex-1 flex-col min-w-0">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-gray-800 truncate">{displayName}</p>
            <p className="text-xs text-gray-600 whitespace-nowrap">{lastMessageTime}</p>
          </div>
          <p className="text-sm text-gray-600 line-clamp-1">{lastMessageText}</p>
        </div>
      </div>
    </div>
  );
}
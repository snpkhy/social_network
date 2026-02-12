'use client'

export default function ChatButton({ chat, isActive, onClick }: any) {
  return (
    <div
      onClick={onClick}
      className={`backdrop-blur-xl bg-white/40 border border-white/30 rounded-2xl shadow-xl p-2 md:p-3 transition-all duration-300 cursor-pointer hover:bg-white/50 hover:border-purple-300/50 ${
        isActive ? 'bg-white/60 border-purple-400/60 shadow-2xl' : ''
      }`}
    >
      <div className="flex items-center gap-2 md:gap-3 justify-center md:justify-start">
        <div className="relative shrink-0">
          <div className="w-12 h-12 bg-linear-to-br from-violet-400 to-rose-400 rounded-xl flex items-center justify-center text-white font-semibold shadow-lg">
            {chat.avatar}
          </div>
          {chat.online && (
            <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-400 border-2 border-white rounded-full"></div>
          )}
          {chat.unread > 0 && (
            <div className="absolute -top-1 -right-1 w-5 h-5 bg-linear-to-r from-violet-400 to-rose-500 rounded-full flex items-center justify-center border-2 border-white">
              <span className="text-xs text-white font-bold">{chat.unread}</span>
            </div>
          )}
        </div>

        {/* Текст: видимий на малих (< md) коли сайдбар на всю ширину, прихований на середніх (md) коли вузький, видимий на великих (lg+) */}
        <div className="flex md:hidden lg:flex flex-1 flex-col min-w-0">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-gray-800 truncate">{chat.name}</p>
            <p className="text-xs text-gray-600 whitespace-nowrap">{chat.time}</p>
          </div>
          <p className="text-sm text-gray-600 line-clamp-1">{chat.lastMessage}</p>
        </div>
      </div>
    </div>
  );
}
export default function ChatButton() {
    return (
        <>
            <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/70 border border-[#51bbfe]/30 rounded-2xl shadow-2xl p-3 transition-all duration-300 max-w-md">
                <div className="flex items-center gap-3">
                    <img src="./favicon.ico" width={32} height={32} className="rounded-full object-cover border-2 border-[#51bbfe]/40" alt="Avatar" />
                    <div className="flex-1 flex flex-col">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-sm font-semibold text-zinc-900 dark:text-white">Title</p>
                            <p className="text-xs text-zinc-500 dark:text-zinc-500 whitespace-nowrap">14:88</p>
                        </div>
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-1">Message</p>
                    </div>
                </div>
            </div>
        </>
    )
}
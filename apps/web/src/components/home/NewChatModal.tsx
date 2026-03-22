import { useState } from "react";
import { X, Loader2 } from "lucide-react";
import { api } from "@/lib/api";

interface NewChatModalProps {
  onClose: () => void;
  onChatCreated: (chat: any) => void;
}

export default function NewChatModal({ onClose, onChatCreated }: NewChatModalProps) {
  const [searchUsername, setSearchUsername] = useState('');
  const [foundUser, setFoundUser] = useState<any>(null);
  const [searchError, setSearchError] = useState('');
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);

  const handleSearch = async () => {
    if (!searchUsername.trim()) return;
    setSearching(true);
    setFoundUser(null);
    setSearchError('');
    try {
      const u = await api.searchUser(searchUsername.trim());
      setFoundUser(u);
    } catch {
      setSearchError('Користувача не знайдено');
    } finally {
      setSearching(false);
    }
  };

  const handleStartChat = async () => {
    if (!foundUser) return;
    setCreating(true);
    try {
      const chat = await api.createDirectChat(foundUser.id);
      onChatCreated(chat);
      onClose();
    } catch {
      setSearchError('Не вдалося створити чат');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-white/90 backdrop-blur-xl rounded-[28px] p-6 shadow-2xl border border-white/60">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-semibold text-slate-800 text-lg">Новий чат</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors p-1">
            <X size={20} />
          </button>
        </div>

        <div className="flex gap-2 mb-3">
          <input
            type="text"
            value={searchUsername}
            onChange={(e) => { setSearchUsername(e.target.value); setFoundUser(null); setSearchError(''); }}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Введіть username..."
            className="flex-1 px-4 py-3 bg-white/60 border border-slate-200 rounded-2xl focus:outline-none focus:border-purple-400 text-sm text-slate-700 placeholder-slate-400"
            autoFocus
          />
          <button
            type="button"
            onClick={handleSearch}
            disabled={searching || !searchUsername.trim()}
            className="px-4 py-3 bg-linear-to-r from-[#8B5CF6] to-[#D946EF] text-white rounded-2xl text-sm font-medium hover:brightness-110 transition-all disabled:opacity-50 flex items-center gap-1"
          >
            {searching ? <Loader2 size={16} className="animate-spin" /> : 'Знайти'}
          </button>
        </div>

        {searchError && (
          <p className="text-red-400 text-sm mb-3 px-1">{searchError}</p>
        )}

        {foundUser && (
          <div className="flex items-center justify-between p-4 bg-white/60 rounded-2xl border border-slate-100 mt-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-linear-to-br from-violet-400 to-fuchsia-400 flex items-center justify-center text-white text-sm font-semibold">
                {foundUser.username.slice(0, 2).toUpperCase()}
              </div>
              <span className="text-sm font-medium text-slate-700">{foundUser.username}</span>
            </div>
            <button
              type="button"
              onClick={handleStartChat}
              disabled={creating}
              className="px-4 py-2 bg-linear-to-r from-[#8B5CF6] to-[#D946EF] text-white rounded-xl text-sm font-medium hover:brightness-110 transition-all disabled:opacity-50 flex items-center gap-1"
            >
              {creating ? <Loader2 size={14} className="animate-spin" /> : 'Написати'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

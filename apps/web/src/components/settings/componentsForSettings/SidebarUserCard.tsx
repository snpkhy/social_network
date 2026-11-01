import { initialsFromUsername } from "@/lib/userDisplay";
import { resolveUploadUrl } from "@/lib/uploads";
import StatusOrb from "@/components/online/StatusOrb";

interface SidebarUserCardProps {
  user?: {
    username?: string;
    avatarUrl?: string | null;
    online?: boolean;
  } | null;
  loading: boolean;
}

export default function SidebarUserCard({ user, loading }: SidebarUserCardProps) {
  const initials = initialsFromUsername(user?.username);
  const avatar = user?.avatarUrl?.trim();
  const statusLabel = user?.online ? 'В мережі' : 'Не в мережі';

  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0">
        <div className="w-14 h-14 rounded-2xl overflow-hidden bg-linear-to-br from-violet-400 to-rose-400 flex items-center justify-center text-white font-semibold shadow-lg">
          {avatar ? (
            <img src={resolveUploadUrl(avatar)} alt="" className="w-full h-full object-cover" />
          ) : (
            loading ? '…' : initials
          )}
        </div>
        <StatusOrb online={!!user?.online} size="md" anchored />
      </div>
      <div className="min-w-0">
        <div className="text-gray-900 font-semibold truncate">
          {loading ? '…' : (user?.username ?? 'Користувач')}
        </div>
        <div className="text-sm text-gray-500">{loading ? 'Завантаження…' : statusLabel}</div>
      </div>
    </div>
  );
}

import { Camera, Trash2 } from "lucide-react";

interface AvatarUploaderProps {
  avatarDisplayUrl: string | null;
  initials: string;
  username: string;
  onPick: () => void;
  onRemove: () => void;
  showRemoveButton: boolean;
  savedAvatarExists: boolean;
}

export default function AvatarUploader({
  avatarDisplayUrl,
  initials,
  username,
  onPick,
  onRemove,
  showRemoveButton,
  savedAvatarExists
}: AvatarUploaderProps) {
  return (
    <section className="mb-6">
      <h2 className="text-lg font-semibold text-violet-800 mb-3">Фото профілю</h2>
      <div className="rounded-[28px] bg-white/70 border border-white/70 p-4 sm:p-5 md:p-6 flex flex-row items-center gap-4 shadow-sm">
        <div className="shrink-0">
          {avatarDisplayUrl ? (
            <img
              src={avatarDisplayUrl}
              alt=""
              className="w-[4.5rem] h-[4.5rem] sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl object-cover shadow-md border border-white/80"
            />
          ) : (
            <div className="w-[4.5rem] h-[4.5rem] sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-linear-to-br from-violet-400 to-rose-400 flex items-center justify-center text-white text-xl sm:text-2xl font-semibold shadow-md">
              {initials}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1 flex flex-col gap-2">
          <div className="text-base sm:text-lg font-semibold text-gray-900 truncate">
            {username || "Профіль"}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onPick}
              title={savedAvatarExists ? "Змінити фото" : "Додати фото"}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm font-medium rounded-xl text-white bg-linear-to-r from-violet-500 to-fuchsia-500 shadow-sm shadow-violet-500/20 hover:brightness-[1.05] active:scale-[0.98] transition"
            >
              <Camera size={15} className="shrink-0 opacity-95" aria-hidden />
              <span>{savedAvatarExists ? "Змінити" : "Додати"}</span>
            </button>
            {showRemoveButton ? (
              <button
                type="button"
                onClick={onRemove}
                title="Прибрати фото"
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm font-medium rounded-xl border border-violet-200/70 bg-white/60 text-violet-700/90 hover:bg-rose-50/90 hover:border-rose-200/80 hover:text-rose-600 active:scale-[0.98] transition"
              >
                <Trash2 size={15} className="shrink-0 opacity-80" aria-hidden />
                <span>Прибрати</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

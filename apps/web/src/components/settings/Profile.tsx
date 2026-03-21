'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, Loader2, Trash2 } from "lucide-react";
import HeaderForSettings from "@/components/settings/componentsForSettings/HeaderForSettings";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { initialsFromUsername } from "@/lib/userDisplay";

const inputBase =
  "w-full px-4 py-3 rounded-2xl bg-white/60 border border-white/60 text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-violet-300/70 focus:border-transparent transition";

function formatApiError(err: unknown): string {
  const ax = err as { response?: { data?: { message?: string | string[] } } };
  const m = ax.response?.data?.message;
  if (Array.isArray(m)) return m.join(" ");
  if (typeof m === "string") return m;
  return "Не вдалося зберегти зміни";
}

function norm(s: string | undefined | null) {
  return (s ?? "").trim();
}

export default function Profile() {
  const { user, loading, refresh } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");

  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [avatarObjectUrl, setAvatarObjectUrl] = useState<string | null>(null);
  const [pendingAvatarRemove, setPendingAvatarRemove] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedHint, setSavedHint] = useState(false);

  const applyUserToForm = useCallback(() => {
    if (!user) return;
    setUsername(user.username ?? "");
    setPhone(user.phone ?? "");
    setBio(user.bio ?? "");
  }, [user]);

  useEffect(() => {
    applyUserToForm();
  }, [applyUserToForm]);

  const finalizeAvatarDraft = useCallback(() => {
    setPendingAvatarFile(null);
    setPendingAvatarRemove(false);
    setAvatarObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (avatarObjectUrl) URL.revokeObjectURL(avatarObjectUrl);
    };
  }, [avatarObjectUrl]);

  const savedAvatar = norm(user?.avatarUrl);

  const isAccountDirty = useMemo(() => {
    if (!user) return false;
    return (
      norm(username) !== norm(user.username) ||
      norm(phone) !== norm(user.phone) ||
      norm(bio) !== norm(user.bio)
    );
  }, [user, username, phone, bio]);

  const isAvatarDirty = useMemo(() => {
    if (pendingAvatarFile) return true;
    if (pendingAvatarRemove && savedAvatar.length > 0) return true;
    return false;
  }, [pendingAvatarFile, pendingAvatarRemove, savedAvatar]);

  const isDirty = isAccountDirty || isAvatarDirty;

  useEffect(() => {
    if (!isDirty) setError("");
  }, [isDirty]);

  const handlePickAvatar = () => {
    setError("");
    fileInputRef.current?.click();
  };

  const onAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!/^image\//.test(f.type)) {
      setError("Оберіть файл зображення (JPEG, PNG, GIF або WebP).");
      return;
    }
    setError("");
    setPendingAvatarRemove(false);
    setPendingAvatarFile(f);
    setAvatarObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(f);
    });
  };

  const handleRemoveAvatarClick = () => {
    setError("");
    if (pendingAvatarFile) {
      finalizeAvatarDraft();
      return;
    }
    if (savedAvatar) setPendingAvatarRemove(true);
  };

  const handleCancel = () => {
    setError("");
    finalizeAvatarDraft();
    applyUserToForm();
  };

  const handleSave = async () => {
    setError("");
    setSaving(true);
    try {
      if (pendingAvatarFile) {
        await api.uploadAvatar(pendingAvatarFile);
        finalizeAvatarDraft();
      } else if (pendingAvatarRemove && savedAvatar) {
        await api.updateMe({ avatarUrl: "" });
        setPendingAvatarRemove(false);
      }

      if (isAccountDirty) {
        await api.updateMe({
          username: username.trim(),
          phone: phone.trim(),
          bio,
        });
      }

      await refresh();
      setSavedHint(true);
      window.setTimeout(() => setSavedHint(false), 2500);
    } catch (e) {
      setError(formatApiError(e));
    } finally {
      setSaving(false);
    }
  };

  const initials = initialsFromUsername(username || user?.username);

  const avatarDisplayUrl = avatarObjectUrl ?? (!pendingAvatarRemove && savedAvatar ? savedAvatar : null);

  if (loading && !user) {
    return (
      <main className="flex-1 min-w-0 min-h-0 h-full w-full backdrop-blur-2xl bg-white/30 rounded-2xl md:rounded-[2rem] shadow-2xl border border-white/20 p-4 sm:p-5 md:p-8 overflow-hidden flex flex-col items-center justify-center [isolation:isolate]">
        <Loader2 className="w-10 h-10 text-violet-500 animate-spin" />
        <p className="mt-3 text-sm text-gray-600">Завантаження профілю…</p>
      </main>
    );
  }

  return (
    <main className="flex-1 min-w-0 min-h-0 h-full w-full backdrop-blur-2xl bg-white/30 rounded-2xl md:rounded-[2rem] shadow-2xl border border-white/20 p-4 sm:p-5 md:p-8 overflow-hidden flex flex-col [isolation:isolate]">
      <HeaderForSettings />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        className="hidden"
        onChange={onAvatarFileChange}
      />

      <div className="flex-1 min-h-0 overflow-y-auto pr-2 scrollbar-hide">
        {error ? (
          <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        ) : null}
        {savedHint ? (
          <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-800">
            Зміни збережено
          </div>
        ) : null}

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
                {username || user?.username || "Профіль"}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePickAvatar}
                  title={savedAvatar || avatarObjectUrl ? "Змінити фото" : "Додати фото"}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm font-medium rounded-xl text-white bg-linear-to-r from-violet-500 to-fuchsia-500 shadow-sm shadow-violet-500/20 hover:brightness-[1.05] active:scale-[0.98] transition"
                >
                  <Camera size={15} className="shrink-0 opacity-95" aria-hidden />
                  <span>{savedAvatar || avatarObjectUrl ? "Змінити" : "Додати"}</span>
                </button>
                {(savedAvatar || avatarObjectUrl) && !pendingAvatarRemove ? (
                  <button
                    type="button"
                    onClick={handleRemoveAvatarClick}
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

        <section>
          <h2 className="text-lg font-semibold text-violet-800 mb-3">Обліковий запис</h2>
          <div className="rounded-[28px] bg-white/70 border border-white/70 p-5 md:p-6 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="text-xs uppercase tracking-[0.2em] text-violet-600">Нікнейм</label>
                <input
                  className={inputBase}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs uppercase tracking-[0.2em] text-violet-600">Телефон</label>
                <input
                  className={inputBase}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                  placeholder="+380501234567"
                />
              </div>
            </div>
            <div className="mt-4">
              <label className="text-xs uppercase tracking-[0.2em] text-violet-600">Про себе</label>
              <textarea
                className={`${inputBase} min-h-30 resize-none`}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Коротко про себе…"
              />
            </div>
          </div>
        </section>

        {isDirty ? (
          <div className="mt-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pb-2">
            <button
              type="button"
              onClick={handleCancel}
              disabled={saving}
              className="px-5 py-2.5 rounded-full bg-white/80 text-gray-600 font-semibold border border-white shadow-sm hover:bg-white transition disabled:opacity-50"
            >
              Скасувати
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-linear-to-r from-violet-400 to-rose-400 text-white font-semibold shadow-md hover:opacity-90 transition disabled:opacity-60"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              Зберегти зміни
            </button>
          </div>
        ) : null}
      </div>
    </main>
  );
}

'use client';

import { ArrowLeft, Settings } from "lucide-react";
import { useSettingsChrome } from "@/components/settings/SettingsChromeContext";
import { useAuth } from "@/hooks/useAuth";
import { initialsFromUsername } from "@repo/client-core";
import { resolveUploadUrl } from "@/lib/uploads";

export default function HeaderForSettings() {
    const { onMobileBack, mobileSectionTitle } = useSettingsChrome();
    const { user } = useAuth();
    const title = mobileSectionTitle ?? "Налаштування";

    const initials = initialsFromUsername(user?.username);
    const avatar = user?.avatarUrl?.trim();

    return (
        <div className="flex items-center justify-between gap-3 mb-4 md:mb-6">
            <div className="flex items-center gap-2 md:gap-3 min-w-0 flex-1">
                {onMobileBack ? (
                    <button
                        type="button"
                        onClick={onMobileBack}
                        className="md:hidden shrink-0 p-2 -ml-2 rounded-xl text-gray-700 hover:bg-white/50 transition-colors"
                        aria-label="Назад до меню"
                    >
                        <ArrowLeft className="w-6 h-6" />
                    </button>
                ) : null}
                <div className="hidden md:flex w-10 h-10 rounded-2xl bg-white/70 items-center justify-center shadow-sm shrink-0">
                    <Settings className="w-5 h-5 text-violet-600" />
                </div>
                <h1 className="text-xl md:text-3xl font-bold text-gray-900 truncate">{title}</h1>
            </div>
            <div className="hidden sm:flex w-11 h-11 rounded-full overflow-hidden bg-linear-to-br from-violet-400 to-rose-400 items-center justify-center text-white text-sm font-semibold shadow-md shrink-0">
                {avatar ? (
                    <img src={resolveUploadUrl(avatar)} alt="" className="w-full h-full object-cover" />
                ) : (
                    initials
                )}
            </div>
        </div>
    );
}

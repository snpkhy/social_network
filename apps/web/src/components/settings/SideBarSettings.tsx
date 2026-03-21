'use client';

import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '@/store/store';
import { setActiveSection } from '@/store/settingsSlice';

import {
    Settings2,
    ChevronRight,
    Globe,
    Lock,
    Palette,
    Phone,
    Shield,
    User,
} from "lucide-react";
import ButtomNavbar from "@/components/main/BottomNavbar";
import { useAuth } from "@/hooks/useAuth";
import { initialsFromUsername } from "@/lib/userDisplay";

type Props = {
    onItemSelect?: () => void;
};

export default function SideBarSettings({ onItemSelect }: Props) {
    const activeSection = useSelector((state: RootState) => state.settings.activeSection);
    const dispatch = useDispatch();
    const { user, loading } = useAuth();

    const initials = initialsFromUsername(user?.username);
    const avatar = user?.avatarUrl?.trim();
    const statusLabel = user?.online ? 'В мережі' : 'Не в мережі';

    const menuItems = [
        { key: 'profile' as const, label: 'Профіль', icon: User },
        { key: 'privacy' as const, label: 'Конфіденційність', icon: Lock },
        { key: 'general' as const, label: 'Загальні параметри', icon: Settings2 },
        { key: 'appearance' as const, label: 'Зовнішній вигляд', icon: Palette },
        { key: 'security' as const, label: 'Безпека', icon: Shield },
        { key: 'devices' as const, label: 'Пристрої', icon: Phone },
    ];

    return (
        <aside className="w-full md:w-80 lg:w-96 h-full min-h-0 shrink-0 backdrop-blur-2xl bg-white/30 rounded-[2rem] shadow-2xl flex flex-col overflow-hidden border border-white/20 transition-all duration-300 [isolation:isolate]">
            <div className="p-5 border-b border-white/20">
                <div className="flex items-center gap-4">
                    <div className="relative shrink-0">
                        <div className="w-14 h-14 rounded-2xl overflow-hidden bg-linear-to-br from-violet-400 to-rose-400 flex items-center justify-center text-white font-semibold shadow-lg">
                            {avatar ? (
                                <img src={avatar} alt="" className="w-full h-full object-cover" />
                            ) : (
                                loading ? '…' : initials
                            )}
                        </div>
                        {user?.online ? (
                            <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-400 rounded-full border-2 border-white" />
                        ) : null}
                    </div>
                    <div className="min-w-0">
                        <div className="text-gray-900 font-semibold truncate">
                            {loading ? '…' : (user?.username ?? 'Користувач')}
                        </div>
                        <div className="text-sm text-gray-500">{loading ? 'Завантаження…' : statusLabel}</div>
                    </div>
                </div>
            </div>

            <div className="flex-1 min-h-0 px-4 py-5 space-y-6 overflow-hidden overflow-y-auto scrollbar-hide">
                <div>
                    <div className="text-xs uppercase tracking-[0.2em] text-gray-500 mb-3">Налаштування</div>
                    <div className="space-y-2">
                        {menuItems.map(({ key, label, icon: Icon }) => (
                            <button
                                key={key}
                                type="button"
                                onClick={() => {
                                    dispatch(setActiveSection(key));
                                    onItemSelect?.();
                                }}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all ${activeSection === key
                                    ? 'bg-white/80 text-violet-700 font-semibold shadow-sm border border-white'
                                    : 'text-gray-600 hover:bg-white/50'
                                    }`}
                            >
                                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${activeSection === key ? 'bg-violet-100 text-violet-600' : 'bg-white/70 text-gray-500'
                                    }`}>
                                    <Icon size={18} />
                                </div>
                                {label}
                                <ChevronRight className={`ml-auto ${activeSection === key ? 'text-violet-400' : 'text-transparent'}`} size={18} />
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <div className="text-xs uppercase tracking-[0.2em] text-gray-500 mb-3">Загальне</div>
                    <div className="space-y-2">
                        <button
                            type="button"
                            onClick={() => {
                                dispatch(setActiveSection('language'));
                                onItemSelect?.();
                            }}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all ${activeSection === 'language'
                                ? 'bg-white/80 text-violet-700 font-semibold shadow-sm border border-white'
                                : 'text-gray-600 hover:bg-white/50'
                                }`}
                        >
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${activeSection === 'language' ? 'bg-violet-100 text-violet-600' : 'bg-white/70 text-gray-500'
                                }`}>
                                <Globe size={18} />
                            </div>
                            Мова
                            <ChevronRight className={`ml-auto ${activeSection === 'language' ? 'text-violet-400' : 'text-transparent'}`} size={18} />
                        </button>
                    </div>
                </div>
            </div>

            <div className="block mt-auto shrink-0 p-3">
                <ButtomNavbar activeTab="settings" />
            </div>
        </aside>
    );
}

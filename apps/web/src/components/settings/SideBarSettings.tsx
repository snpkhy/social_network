'use client';

import {
    Bell,
    ChevronRight,
    FileText,
    Globe,
    Lock,
    Palette,
    Phone,
    Shield,
    User,
} from "lucide-react";
import ButtomNavbar from "@/components/main/BottomNavbar";

interface SideBarSettingsProps {
    activeSection: string;
    onSelectSection: (section: string) => void;
}

export default function SideBarSettings({ activeSection, onSelectSection }: SideBarSettingsProps) {
    return (
        <aside className="w-full md:w-80 lg:w-96 h-full backdrop-blur-2xl bg-white/30 rounded-[32px] shadow-2xl flex flex-col overflow-hidden border border-white/20 transition-all duration-300">
            <div className="p-5 border-b border-white/20">
                <div className="flex items-center gap-4">
                    <div className="relative">
                        <div className="w-14 h-14 rounded-2xl bg-linear-to-br from-violet-400 to-rose-400 flex items-center justify-center text-white font-semibold shadow-lg">
                            НВ
                        </div>
                        <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-400 rounded-full border-2 border-white" />
                    </div>
                    <div>
                        <div className="text-gray-900 font-semibold">Наталія Вовк</div>
                        <div className="text-sm text-gray-500">В мережі</div>
                    </div>
                </div>
            </div>

            <div className="flex-1 min-h-0 px-4 py-5 space-y-6 overflow-hidden overflow-y-auto scrollbar-hide">
                <div>
                    <div className="text-xs uppercase tracking-[0.2em] text-gray-500 mb-3">Налаштування</div>
                    <div className="space-y-2">
                        <button
                            type="button"
                            onClick={() => onSelectSection('profile')}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all ${activeSection === 'profile'
                                ? 'bg-white/80 text-violet-700 font-semibold shadow-sm border border-white'
                                : 'text-gray-600 hover:bg-white/50'
                                }`}
                        >
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${activeSection === 'profile' ? 'bg-violet-100 text-violet-600' : 'bg-white/70 text-gray-500'
                                }`}>
                                <User size={18} />
                            </div>
                            Профіль
                            <ChevronRight className={`ml-auto ${activeSection === 'profile' ? 'text-violet-400' : 'text-transparent'}`} size={18} />
                        </button>

                        <button
                            type="button"
                            onClick={() => onSelectSection('privacy')}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all ${activeSection === 'privacy'
                                ? 'bg-white/80 text-violet-700 font-semibold shadow-sm border border-white'
                                : 'text-gray-600 hover:bg-white/50'
                                }`}
                        >
                            <div className="w-9 h-9 rounded-xl bg-white/70 text-gray-500 flex items-center justify-center">
                                <Lock size={18} />
                            </div>
                            Конфіденційність
                        </button>

                        <button type="button" className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-gray-600 hover:bg-white/50 transition">
                            <div className="w-9 h-9 rounded-xl bg-white/70 text-gray-500 flex items-center justify-center">
                                <Bell size={18} />
                            </div>
                            Сповіщення
                        </button>

                        <button type="button" className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-gray-600 hover:bg-white/50 transition">
                            <div className="w-9 h-9 rounded-xl bg-white/70 text-gray-500 flex items-center justify-center">
                                <Palette size={18} />
                            </div>
                            Зовнішній вигляд
                        </button>

                        <button type="button" className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-gray-600 hover:bg-white/50 transition">
                            <div className="w-9 h-9 rounded-xl bg-white/70 text-gray-500 flex items-center justify-center">
                                <Shield size={18} />
                            </div>
                            Безпека
                        </button>

                        <button type="button" className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-gray-600 hover:bg-white/50 transition">
                            <div className="w-9 h-9 rounded-xl bg-white/70 text-gray-500 flex items-center justify-center">
                                <Phone size={18} />
                            </div>
                            Пристрої
                        </button>
                    </div>
                </div>

                <div>
                    <div className="text-xs uppercase tracking-[0.2em] text-gray-500 mb-3">Загальне</div>
                    <div className="space-y-2">
                        <button type="button" className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-gray-600 hover:bg-white/50 transition">
                            <div className="w-9 h-9 rounded-xl bg-white/70 text-gray-500 flex items-center justify-center">
                                <Globe size={18} />
                            </div>
                            Мова
                        </button>
                        <button type="button" className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-gray-600 hover:bg-white/50 transition">
                            <div className="w-9 h-9 rounded-xl bg-white/70 text-gray-500 flex items-center justify-center">
                                <FileText size={18} />
                            </div>
                            Сховище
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

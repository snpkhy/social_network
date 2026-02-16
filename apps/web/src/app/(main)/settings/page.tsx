'use client'

import ButtomNavbar from "@/components/main/ButtomNavbar";
import {
  Bell,
  Camera,
  Check,
  ChevronRight,
  FileText,
  Globe,
  Lock,
  Palette,
  Phone,
  Shield,
  Trash2,
  User,
} from "lucide-react";

const inputBase =
  "w-full px-4 py-3 rounded-2xl bg-white/60 border border-white/60 text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-violet-300/70 focus:border-transparent transition";

export default function SettingsPage() {
  return (
    // Повноекранний layout без прокрутки, як у main
    <div className="h-screen bg-linear-to-br from-purple-200 via-pink-100 to-blue-200 overflow-hidden relative">
      <div className="absolute top-0 left-0 w-125 h-125 bg-violet-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob" />
      <div className="absolute top-0 right-0 w-125 h-125 bg-rose-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob animation-delay-2000" />
      <div className="absolute bottom-0 left-1/2 w-125 h-125 bg-fuchsia-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob animation-delay-4000" />

      <div className="relative z-10 h-full">
        {/* Контейнер розміром з main: дві колонки, фіксована висота */} 
        <div className="flex h-full p-4 md:p-6 gap-4 md:gap-6">
          <aside className="w-full md:w-[76px] lg:w-80 h-full backdrop-blur-2xl bg-white/30 rounded-[32px] shadow-2xl flex flex-col overflow-hidden border border-white/20">
            {/* Сайдбар як у main, але з пунктами налаштувань */} 
            <div className="block md:hidden lg:block p-5 border-b border-white/20">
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

            {/* Без скролу в списку — вміст підганяється під висоту */} 
            <div className="flex-1 min-h-0 px-4 py-5 space-y-6 overflow-hidden">
              <div>
                <div className="text-xs uppercase tracking-[0.2em] text-gray-500 mb-3">Налаштування</div>
                <div className="space-y-2">
                  <button className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/80 text-violet-700 font-semibold shadow-sm border border-white">
                    <div className="w-9 h-9 rounded-xl bg-violet-100 text-violet-600 flex items-center justify-center">
                      <User size={18} />
                    </div>
                    Профіль
                    <ChevronRight className="ml-auto text-violet-400" size={18} />
                  </button>

                  <button className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-gray-600 hover:bg-white/50 transition">
                    <div className="w-9 h-9 rounded-xl bg-white/70 text-gray-500 flex items-center justify-center">
                      <Lock size={18} />
                    </div>
                    Конфіденційність
                  </button>

                  <button className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-gray-600 hover:bg-white/50 transition">
                    <div className="w-9 h-9 rounded-xl bg-white/70 text-gray-500 flex items-center justify-center">
                      <Bell size={18} />
                    </div>
                    Сповіщення
                  </button>

                  <button className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-gray-600 hover:bg-white/50 transition">
                    <div className="w-9 h-9 rounded-xl bg-white/70 text-gray-500 flex items-center justify-center">
                      <Palette size={18} />
                    </div>
                    Зовнішній вигляд
                  </button>

                  <button className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-gray-600 hover:bg-white/50 transition">
                    <div className="w-9 h-9 rounded-xl bg-white/70 text-gray-500 flex items-center justify-center">
                      <Shield size={18} />
                    </div>
                    Безпека
                  </button>

                  <button className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-gray-600 hover:bg-white/50 transition">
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
                  <button className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-gray-600 hover:bg-white/50 transition">
                    <div className="w-9 h-9 rounded-xl bg-white/70 text-gray-500 flex items-center justify-center">
                      <Globe size={18} />
                    </div>
                    Мова
                  </button>
                  <button className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-gray-600 hover:bg-white/50 transition">
                    <div className="w-9 h-9 rounded-xl bg-white/70 text-gray-500 flex items-center justify-center">
                      <FileText size={18} />
                    </div>
                    Сховище
                  </button>
                </div>
              </div>
            </div>

            {/* Нижня навігація з ButtomNavbar */} 
            <div className="block mt-auto shrink-0 p-2 md:p-3">
              <ButtomNavbar activeTab="settings" />
            </div>
          </aside>

          {/* Основна область також без прокрутки, як на макеті */} 
          <main className="flex-1 h-full backdrop-blur-2xl bg-white/30 rounded-[32px] shadow-2xl border border-white/20 p-5 md:p-8 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/70 flex items-center justify-center shadow-sm">
                  <SettingsGlyph />
                </div>
                <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Налаштування</h1>
              </div>
              <div className="w-11 h-11 rounded-full bg-linear-to-br from-violet-400 to-rose-400 flex items-center justify-center text-white font-semibold shadow-md">
                НВ
              </div>
            </div>

            <section className="mb-6">
              <h2 className="text-lg font-semibold text-violet-800 mb-3">Фото профілю</h2>
              <div className="rounded-[28px] bg-white/70 border border-white/70 p-5 md:p-6 flex flex-col md:flex-row md:items-center gap-5 shadow-sm">
                <div className="w-20 h-20 rounded-3xl bg-linear-to-br from-violet-400 to-rose-400 flex items-center justify-center text-white text-2xl font-semibold shadow-md">
                  НВ
                </div>
                <div className="flex-1">
                  <div className="text-lg font-semibold text-gray-900">Наталія Вовк</div>
                  <div className="text-sm text-gray-600">Оновіть своє фото для кращого розпізнавання</div>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-linear-to-r from-violet-400 to-rose-400 text-white font-semibold shadow-md hover:opacity-90 transition">
                      <Camera size={16} />
                      Завантажити фото
                    </button>
                    <button className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/80 text-violet-600 font-semibold border border-white shadow-sm hover:bg-white transition">
                      <Trash2 size={16} />
                      Видалити
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section className="mb-6">
              <h2 className="text-lg font-semibold text-violet-800 mb-3">Особисті дані</h2>
              <div className="rounded-[28px] bg-white/70 border border-white/70 p-5 md:p-6 shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs uppercase tracking-[0.2em] text-violet-600">Ім'я</label>
                    <input className={inputBase} defaultValue="Наталія" />
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-[0.2em] text-violet-600">Прізвище</label>
                    <input className={inputBase} defaultValue="Вовк" />
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-[0.2em] text-violet-600">Нікнейм</label>
                    <input className={inputBase} defaultValue="@nataliia_v" />
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-[0.2em] text-violet-600">Телефон</label>
                    <input className={inputBase} defaultValue="+380 50 123 45 67" />
                  </div>
                </div>
                <div className="mt-4">
                  <label className="text-xs uppercase tracking-[0.2em] text-violet-600">Email</label>
                  <input className={inputBase} defaultValue="nataliia@example.com" />
                </div>
                <div className="mt-4">
                  <label className="text-xs uppercase tracking-[0.2em] text-violet-600">Про себе</label>
                  <textarea
                    className={`${inputBase} min-h-[120px] resize-none`}
                    defaultValue="Привіт! Я завжди на зв'язку 💜"
                  />
                </div>
                <div className="mt-6 flex items-center justify-end gap-3">
                  <button className="px-5 py-2.5 rounded-full bg-white/80 text-gray-600 font-semibold border border-white shadow-sm hover:bg-white transition">
                    Скасувати
                  </button>
                  <button className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-linear-to-r from-violet-400 to-rose-400 text-white font-semibold shadow-md hover:opacity-90 transition">
                    <Check size={16} />
                    Зберегти зміни
                  </button>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-violet-800 mb-3">Статус</h2>
              <div className="rounded-[28px] bg-white/70 border border-white/70 p-5 md:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="text-gray-900 font-semibold">В мережі</div>
                  <div className="text-sm text-gray-600">Ваш статус видно контактам</div>
                </div>
                <div className="flex items-center gap-2 bg-white/80 border border-white rounded-full px-4 py-2 text-emerald-600 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  Активний
                </div>
              </div>
            </section>
          </main>
        </div>
      </div>
    </div>
  );
}

function SettingsGlyph() {
  return (
    <svg
      className="w-5 h-5 text-violet-600"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.34.41.52.93.51 1.46v.09a1.65 1.65 0 0 0 1.51 1h.09a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  );
}

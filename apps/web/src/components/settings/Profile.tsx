'use client'

import { Camera, Check, Settings, Trash2 } from "lucide-react";

const inputBase =
  "w-full px-4 py-3 rounded-2xl bg-white/60 border border-white/60 text-gray-800 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-violet-300/70 focus:border-transparent transition";

export default function Profile() {
  return (
    <main className="flex-1 min-w-0 h-full backdrop-blur-2xl bg-white/30 rounded-4xl shadow-2xl border border-white/20 p-5 md:p-8 overflow-hidden flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-white/70 flex items-center justify-center shadow-sm">
            <Settings className="w-5 h-5 text-violet-600" />
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Налаштування</h1>
        </div>
        <div className="w-11 h-11 rounded-full bg-linear-to-br from-violet-400 to-rose-400 flex items-center justify-center text-white font-semibold shadow-md">
          НВ
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-2 scrollbar-hide">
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
                <button
                  type="button"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-linear-to-r from-violet-400 to-rose-400 text-white font-semibold shadow-md hover:opacity-90 transition"
                >
                  <Camera size={16} />
                  Завантажити фото
                </button>
                <button
                  type="button"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/80 text-violet-600 font-semibold border border-white shadow-sm hover:bg-white transition"
                >
                  <Trash2 size={16} />
                  Видалити
                </button>
              </div>
            </div>
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-violet-800 mb-3">Особисті дані</h2>
          <div className="rounded-[28px] bg-white/70 border border-white/70 p-5 md:p-6 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs uppercase tracking-[0.2em] text-violet-600">Ім&apos;я</label>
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
              <button
                type="button"
                className="px-5 py-2.5 rounded-full bg-white/80 text-gray-600 font-semibold border border-white shadow-sm hover:bg-white transition"
              >
                Скасувати
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-linear-to-r from-violet-400 to-rose-400 text-white font-semibold shadow-md hover:opacity-90 transition"
              >
                <Check size={16} />
                Зберегти зміни
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

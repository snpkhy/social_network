'use client'

import HeaderForSettings from "@/components/settings/componentsForSettings/HeaderForSettings";

export default function GeneralSettings() {
  return (
    <main className="flex-1 min-w-0 h-full backdrop-blur-2xl bg-white/30 rounded-4xl shadow-2xl border border-white/20 p-5 md:p-8 overflow-hidden flex flex-col">
      <HeaderForSettings />
    </main>
  );
}

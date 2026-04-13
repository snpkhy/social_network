import type { ReactNode } from 'react';

interface SettingsContentLayoutProps {
  children: ReactNode;
}

export default function SettingsContentLayout({ children }: SettingsContentLayoutProps) {
  return (
    <section className="flex-1 min-w-0 min-h-0 h-full w-full backdrop-blur-2xl bg-white/30 rounded-2xl md:rounded-[2rem] shadow-2xl border border-white/20 p-4 sm:p-5 md:p-8 overflow-hidden flex flex-col [isolation:isolate] [&_*::-webkit-scrollbar]:hidden [&_*]:[-ms-overflow-style:none] [&_*]:[scrollbar-width:none]">
      {children}
    </section>
  );
}

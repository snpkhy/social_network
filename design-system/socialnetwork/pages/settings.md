# Settings — differences from MASTER.md

`app/(main)/settings`: same background and padding as home.

- **Layout:** phone (< 768 px) shows either the section menu or one section. Desktop shows the menu as a sidebar `md:w-80 lg:w-96` and the section as `flex-1` content `rounded-2xl md:rounded-[2rem] p-4 sm:p-5 md:p-8` (`SettingsContentLayout.tsx`). Two levels only: menu → section.
- **Menu row:** `px-4 py-3 rounded-2xl`; active `bg-white/80 text-violet-700 font-semibold border-white`; icon tile 36 px `rounded-xl`, active `bg-violet-100 text-violet-600`. Section label `text-xs uppercase tracking-[0.2em] text-gray-500`.
- **Section header:** `text-xl md:text-3xl font-bold`.
- **Card:** `rounded-[28px] bg-white/70 border-white/70 p-5 md:p-6 divide-y divide-gray-200/50`; title `text-lg font-semibold text-violet-800`.
- **Inputs:** `rounded-2xl bg-white/60 focus:ring-violet-300/70` (`Profile.tsx`).
- **Toggle:** `h-7 w-12`, on `bg-violet-500`, off `bg-gray-300`, knob `h-6 w-6`. **Select:** pill `rounded-full bg-white/80 text-violet-600`.
- **Known gaps in today's web:** the Appearance section renders only its header; the "Ключ доступу" (passkey) toggle does nothing. The app copies them as they are until the web changes.
- **Planned additions** (plan S8, M6): change PIN, reset keys, active sessions — they follow the card / row styles above.

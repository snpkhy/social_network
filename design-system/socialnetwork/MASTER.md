# Design System — Social Network

> How today's Next.js web app actually looks, written down so the Expo app (iOS, Android, web) can copy it 1:1 (plan `docs/plans/mobile-app.md`, Q2). This describes the code, not an ideal: where the code is inconsistent, the table says so.
>
> Page files in `pages/` add only what differs from this file. All paths below are under `apps/web/src/`.

**There is no token layer.** `app/globals.css` has no `@theme` block and no custom CSS variables. The web uses Tailwind v4 default palette classes, plus some hard-coded hex values and arbitrary values. The Expo app (M1) turns the values below into its NativeWind theme. Tailwind v4 stores the default colours as oklch; the hex values given for them here are the familiar Tailwind equivalents.

Light theme only. There is no dark mode, and the emoji pickers force `Theme.LIGHT`.

## 1. Colour

### Brand gradients

| Use | Classes / value | Where |
|---|---|---|
| Primary action (send, new chat, CTA) | `from-[#8B5CF6] to-[#D946EF]` (violet-500 → fuchsia-500) | `SideBar.tsx`, `MessageInput.tsx`, `NewChatModal.tsx` |
| Own message bubble | `bg-linear-to-tr from-violet-500 to-rose-400`, white text | `MessageBubble.tsx` |
| Own voice note | `bg-linear-to-r from-violet-400 to-rose-400` | `VoiceMessageBubble.tsx` |
| Accent (avatars, badges, centre tab) | `from-violet-400 to-rose-400`; unread badge `from-violet-400 to-rose-500` | `BottomNavbar.tsx`, `ChatButton.tsx` |
| Auth buttons and stepper | `from-purple-600 to-violet-600`, hover `-700`, `shadow-purple-500/50` | `components/auth/*` |
| Mic button / recording | `from-violet-400 to-indigo-500` / `from-violet-500 to-fuchsia-500` | `MessageInput.tsx` |
| Video note progress ring | `#8B5CF6 → #D946EF`; recorder ring `#F43F5E → #D946EF` | video note components |

### Backgrounds

| Screen | Value |
|---|---|
| Main app (home, settings) | `bg-linear-to-br from-purple-200 via-pink-100 to-blue-200` + 3 blobs `w-125 h-125` (500 px) violet-400 / rose-400 / fuchsia-400, `mix-blend-multiply blur-3xl opacity-60` (`home/page.tsx`, `settings/page.tsx`) |
| Auth | `from-purple-50 to-violet-100` + blobs `w-72 h-72` purple-300 / violet-300 / pink-300, `blur-xl opacity-70` (`AuthLayout.tsx`) |
| Call | WebGL "liquid glass": base `rgb(.87,.84,.90)`, blobs `(.76,.58,.96)` and `(.94,.62,.78)` (`LiquidGlassBackground.tsx`) |

### Surfaces ("glass")

| Surface | Classes |
|---|---|
| Panel (sidebar, chat, settings) | `backdrop-blur-2xl bg-white/30 border border-white/20 shadow-2xl rounded-[2rem]` (some `rounded-4xl`) |
| Item / input | `backdrop-blur-xl bg-white/40 border border-white/30` |
| Other message bubble | `bg-white/80 backdrop-blur-xl border-white/40 text-gray-800` |
| Context / emoji menu | `linear-gradient(135deg, rgba(255,255,255,.85), rgba(248,250,255,.8))`, `blur(24px)`; emoji panel .92 / .88 |
| Modal card | `bg-white rounded-3xl`; glass variant `bg-white/90 rounded-[28px]` |
| Settings card | `rounded-[28px] bg-white/70 border-white/70` |

### Status and feedback

| Meaning | Value |
|---|---|
| Online | `bg-sky-400 ring-2 ring-white shadow-[0_0_6px_rgba(56,189,248,0.55)]`; header text "В мережі" `text-sky-500` (`StatusOrb.tsx`, `ChatHeader.tsx`) |
| Error (toast, modal) | gradient `#e0508a → #e8253a`, title `#9b1030`; form errors `border-red-500` + `text-red-600` |
| Success | gradient `#6eddb8 → #1fb87a`, title `#0d6644`; copy toast `#a78bfa → #8b5cf6` |
| Danger actions | `text-rose-500 hover:bg-rose-100/50`; call end / reject `rose-500 → 600`; accept `emerald-500 → 600` |
| Edit mode in the input | `bg-amber-50/60 border-amber-300/60` |
| Scrollbar | 2 px, `rgba(139,92,246,.15)`, hover .3 / .35 |

### Avatars

`avatarColors.ts` in `@repo/client-core`: three gradients — violet-400→fuchsia-400, blue-400→indigo-400, pink-400→rose-400 — picked by `name.charCodeAt(0) % 3`. Chat avatars are squircles (`rounded-xl`); the navbar, calls and reactions use circles.

## 2. Typography

- **Font:** Tailwind's default `ui-sans-serif, system-ui, sans-serif`. Geist and Geist Mono are loaded in `app/layout.tsx` as `--font-geist-sans` / `--font-geist-mono` but **never applied** (no `font-sans` mapping). The app must match what users see — the system font — unless the team decides to switch both apps to Geist.
- Base headings (`globals.css`): h1 2.5rem / 700 / 1.2, h2 1.875rem / 700 / 1.3, h3 1.5rem / 600 / 1.4.
- Common sizes: panel titles `text-2xl font-bold`; settings header `text-xl md:text-3xl font-bold`; chat name `text-sm font-semibold`; preview `text-sm line-clamp-1`; time `text-xs` (list) / `text-[10px]` (bubble); message text `text-[15px] leading-snug`; reply preview name `text-[11px]`, text `text-[12px]`; menu rows `text-[13px]`; section labels `text-xs uppercase tracking-[0.2em] text-gray-500`.
- Emoji-only messages: 1–3 emoji `text-5xl`, 4–6 `text-4xl`, more `text-2xl` (`emoji.ts` in `@repo/client-core`).

## 3. Shape, depth, layering

| | Values |
|---|---|
| Radii | `rounded-full` (most common), `lg`, `xl`, `2xl`; arbitrary `[28px]` (settings cards, modals), `[2rem]` / `4xl` (panels), `[22px]` (menu), `[20px]` (bubbles), `[14px]` (menu row, modal button), `[12px]` (reaction chip) |
| Shadows | Tailwind presets `xs`–`2xl`; modal `0 24px 64px rgba(0,0,0,.12)`, toast `0 8px 32px rgba(0,0,0,.12)`, menu `0 8px 40px rgba(0,0,0,.12)`, call `0 25px 60px -15px rgba(120,70,160,.22)`, highlighted message `0 0 20px rgba(139,92,246,.2)` |
| z-index | local `10/20/30`; popovers and small modals `50`; call `1000`; video recorder `1100`; modal / photo viewer / emoji popover `9999`; toasts `10000` |

## 4. Layout

Breakpoints: `sm` (640), `md` (768), `lg` (1024). JavaScript uses 768 px as the phone / desktop line (`useSidebarCollapse.ts`, `settings/page.tsx`). There is no max width: the app fills the viewport.

### Home (`app/(main)/home/page.tsx`)

- Root `flex h-screen p-4 md:p-6 gap-4 md:gap-6`.
- **Phone (< 768):** without a selected chat the sidebar is `w-full`; with one, the sidebar is hidden and the chat fills the screen, with an `ArrowLeft` back button (`md:hidden`, `ChatHeader.tsx`).
- **Desktop:** sidebar + `flex-1` chat. Sidebar `md:w-80 lg:w-96` (320 / 384 px), collapsed `md:w-20` (80 px, avatars only, bottom navbar hidden), width transition 400 ms. Between `md` and `lg` chat-item text is hidden (`flex md:hidden lg:flex`).
- Empty state: glass panel with a 96 px tile `rounded-3xl from-violet-400/20 to-rose-400/20` and "Оберіть чат".
- Collapse handle: pill `w-1.5 h-9 bg-violet-500/80`, `role="button"`, ← / → / Enter toggle; swipe 20 px, drag starts within 16 px of the edge; state in `localStorage["chat:sidebar-collapsed"]`; off below 768 px.
- Sidebar header `p-4 md:p-6`, title "Повідомлення"; list `p-2 md:p-3 space-y-2`.
- Bottom navbar `bg-white/30 rounded-3xl px-6 py-2`: four 40 px circles `bg-white/80` (User, Phone, centre Brain 48 px gradient, Settings) + 36 px avatar with an unread badge capped at "99+".

### Settings (`app/(main)/settings`) — see `pages/settings.md`

### Auth (`app/auth/*`)

Centred column `max-w-lg`; card `bg-white/20 backdrop-blur-xl rounded-2xl shadow-2xl p-8 border-white/30`; "Step X of Y" under the card.

## 5. Components

| Component | Spec |
|---|---|
| Primary button | Chat: brand gradient, `rounded-xl` (36 px square `rounded-lg` in the input bar), `hover:brightness-110 shadow-md`. Auth: `py-3 rounded-lg` purple-600 → violet-600; disabled `bg-gray-300/60 text-gray-500` |
| Secondary button | `border border-white/50 bg-white/30 hover:bg-white/50 rounded-lg`; settings `rounded-full bg-white/80`; modal `border-gray-200 rounded-xl` |
| Icon button | `p-2 text-violet-500 hover:bg-violet-100/50 rounded-lg`, icon 18 |
| Search input | `pl-10 py-2.5 bg-white/40 border-white/30 rounded-xl focus:border-violet-400/50` |
| Message input | `h-9 px-3.5 rounded-lg`; bar `px-3 sm:px-4 py-2 gap-1.5 bg-white/20`; paperclip / emoji / send 36 px |
| Auth input | `px-4 py-3 bg-white/40 border-white/50 rounded-lg focus:ring-2 focus:ring-purple-500` |
| Phone input | country button `px-3 py-3 bg-white/40 rounded-lg` (flag, dial code, chevron 14); dropdown `w-72 bg-white/95 rounded-xl`; mask `XX XXX XX XX` |
| Password | Eye / EyeOff 20 px at `right-3`; rules box `bg-white/20 rounded-lg p-4`, Check green-600 / X gray-400 |
| OTP | 6 cells `w-12 h-14 text-2xl font-bold rounded-lg` |
| Stepper | 40 px circles; active purple-600 → violet-600 `scale-110`; track `h-1 bg-white/30`, progress 500 ms |
| Chat list item | `rounded-2xl p-2 md:p-3`; avatar 48 px `rounded-xl`; active `bg-white/60 border-purple-400/60 ring-2 ring-violet-400/40`; unread badge `w-5 h-5` gradient `border-2 border-white` |
| Online orb | 8 / 10 / 12 px; only rendered when online; `breathe` animation |
| Message bubble | `max-w-[min(82vw,420px)] sm:max-w-md px-3.5 py-2 rounded-[20px]`; tail corner 4 px (`rounded-br` own, `rounded-bl` other) plus a 4 px top corner when not first in a group; group gap `mt-1`, between groups `mt-3`; edited suffix " · ред." |
| Reply preview | `rounded-xl px-2.5 py-1.5 border-l-[3px]`; own `bg-white/14 border-white/80`, other `bg-slate-100/80 border-violet-500`; composer bar `bg-violet-50/60` with a `w-1 h-8` violet stripe |
| Reactions | chip `rounded-[12px] p-0.5 pl-2 text-xs`; mine `bg-violet-500/80 text-white`, other `bg-white/80`; emoji 15 px; up to 3 avatars 20 px; count only above 3 |
| Read ticks | **none** in today's web |
| Voice note | `w-56 md:w-64 rounded-[20px]`; play 36 / 40 px circle; waveform `gap-[2px] h-5` |
| Video note | `w-44 h-44 sm:w-56 sm:h-56 rounded-full`; progress ring stroke 2.5 |
| Pinned bar | `px-3 sm:px-4 py-2 bg-violet-50/70`; segmented `w-1 h-8` indicator (max 4); Pin 12; "Прикріплене повідомлення" `text-[11px]` |
| Context menu | `react-contexify`, `animation="scale"`; card `rounded-[22px] min-w-[240px] p-1`; row `px-3 py-2 rounded-[14px] text-[13px]`, icon 16 slate-600, danger rose; quick reactions 40 px, `text-[26px]` |
| Modal | overlay `bg-black/45 backdrop-blur-md`; card `rounded-3xl pt-10 pb-8 px-8 max-w-100`; icon 72 px; title 1.2rem bold. Glass variant `max-w-sm bg-white/90 rounded-[28px] p-6`, overlay black/30–40 |
| Toast | `fixed top-6 right-6`, `w-[min(360px,100vw-3rem)] bg-white rounded-2xl`; 42 px gradient icon; 3 px progress bar; max 3, gap 12 px, 4000 ms |
| Call screen | draggable WebGL glass `rounded-2xl p-8`; width 480 / 580 px (video 580 / 680, minimised 320 / 360); incoming overlay `bg-black/60`; avatar 80 px in a 3 px conic ring; buttons 52–60 px; toggles `bg-purple-950/10`, active `bg-purple-950` |

## 6. Motion

| Name | Spec |
|---|---|
| fadeIn | opacity + translateY 10 px, 0.3 s ease-out (auth steps) |
| blob | translate / scale loop, 7 s (home overrides to 10 s), delays 2 s / 4 s |
| breathe | opacity .85 ↔ 1, 3.5 s (online orb) |
| sidebar-fade-in | opacity + translateX −6 px, 350 ms `cubic-bezier(0.22,1,0.36,1)` |
| Modal in | overlay 0.2 s; card scale .88 + translateY 24 px, 0.3 s `cubic-bezier(.34,1.56,.64,1)` |
| Toast | slide 110 %, in 0.35 s `(.34,1.56,.64,1)`, out 0.3 s `(.4,0,1,1)`, progress linear 4000 ms |
| Call | conic spin 4 s linear, pulse 1.4 s, wave 1.2 s |
| Recording | dot blink 1.2 s, mode pop 220 ms |
| Swipe-to-reply snap | 0.45 s `cubic-bezier(.18,.89,.32,1.28)` |

No `prefers-reduced-motion` handling today.

**Classes that do nothing** (don't copy them): `animate-in fade-in zoom-in-95 slide-in-from-*` (no tw-animate plugin), `animate-fade-in` / `animate-scale-in` in `PinConfirmModal.tsx`, the bare `cubic-bezier(...)` class in `SideBar.tsx`.

## 7. Icons, copy, accessibility

- **Icons:** lucide only. Sizes in use, most common first: 16, 18, 20, 14, 22, 24; default stroke, `strokeWidth` 2.5 only on the toast icon and the quick-reaction chevron. Auth sets size with `w-5 h-5` / `w-8 h-8` classes.
- **Copy:** the app, settings, calls and toasts are Ukrainian, with times in `uk-UA`. **Auth screens are English** ("Welcome back", "Continue", "Step 1 of 2", "Go to Feed"), except "Пошук країни...". The app copies the strings as they are; translating auth is a separate decision.
- **Accessibility:** Ukrainian `aria-label`s on icon buttons; `role="button"` + `tabIndex` + Enter / Space on chat items and the sidebar handle; modals `role="dialog" aria-modal`, Escape closes, focus moves to the button; toasts `aria-live="assertive" role="alert"`. Focus styles are mostly `focus:outline-none` with a border change; rings only on auth and settings inputs and the handle. No `focus-visible` styles.
- **Expo app rule (M1):** every pressable gets a semantic `role` (`button`, `link`, …) — on web a `Pressable` is otherwise a plain `div`.

## 8. Porting to the Expo app

NativeWind differences measured in spike P4 (plan §8 Log, M1 row): `flex` → `flex-row`; `hidden md:block` → `hidden md:flex`; text styles don't inherit, so every `<Text>` sets its own colour and size; gradients via `expo-linear-gradient`; no `space-y-*` (use `gap-*`), `backdrop-blur-*` or `mix-blend-*` on phones (use a solid translucent fallback); `truncate` / `line-clamp-*` → `numberOfLines`; alpha palette colours need hex values on Android.

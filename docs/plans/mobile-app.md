# Plan: one Expo app for iOS, Android and web

Status: **draft** — Q1 (§7) blocks A6, S5 and M5; contracts in §4 await approval. Created 2026-10-28.
Team: 2–3 developers, relay model (whoever picks up a task reads this plan first).
Design: **no separate design** — the app copies the current web UI, both its phone and desktop layouts (see §1).
Related context: [`apps/mobile/AGENTS.md`](../../apps/mobile/AGENTS.md), [`apps/web/src/lib/CLAUDE.md`](../../apps/web/src/lib/CLAUDE.md), [`apps/api/src/auth/CLAUDE.md`](../../apps/api/src/auth/CLAUDE.md).

---

## 1. Goal (agreed version)

- **One React Native app (Expo SDK 58) in `apps/mobile` for iOS, Android and web.** Every screen is written once.
- **Feature parity with today's `apps/web`:** phone auth, chat list with presence and unread counts, end-to-end encrypted text messages, replies, reactions, edit/delete, pins, photos/files, voice notes, round video notes, audio/video calls. Plus what web does not have: push notifications on phones.
- **Rollout is staged, not big-bang:** phones ship to the stores first; the web build of the same app runs on staging from day one; the Next.js app (`apps/web`) stays in production until the Expo web build passes a side-by-side comparison (W3), then the production web switches to it (W4). If the Expo web build turns out worse, Next.js stays — the phone apps and the shared logic are kept either way.
- **Design = the current web UI, both layouts.** The web is responsive (`md` breakpoint = 768px): under 768px the sidebar hides and the chat list and the chat open one after another; from 768px the sidebar and the chat sit side by side. Both layouts are built from the first screen. There are no Figma files. `design-system/socialnetwork/MASTER.md` is a generated template that does not describe this product ("Sleep Tracker", dark OLED, Inter) — do not use it as the reference (task D1 replaces it). The real style: light glassmorphism (`bg-white/30…80` + `backdrop-blur`), violet accents (`violet-500/600`), `violet-400 → rose-400` gradients, Geist font, Lucide icons.
- **Same API and the same E2EE format as today's web.** A message encrypted in one client must decrypt in every other client.

## 2. What already exists (reuse)

| Needed | Exists? | Where |
|---|---|---|
| Phone + desktop layouts to copy | yes | `apps/web/src/components/**` (Tailwind `sm:`/`md:`/`lg:` classes), `app/(main)/home/page.tsx` (`hidden md:block`), `hooks/useSidebarCollapse.ts` (768px switch) |
| Bearer token on REST | yes | `apps/api/src/auth/jwt.strategy.ts` (cookie **or** `Authorization: Bearer`) |
| Token on the Socket.IO handshake | yes | `apps/api/src/auth/socket-auth.service.ts` (`handshake.auth.token` or `Authorization`) |
| Tokens in the login/register response body | **no** | `auth.controller.ts` returns only `{ message, user }`; `refresh` reads only the cookie → A1 |
| SMS verification before register | API yes, flow **no** | Twilio Verify in `auth/`, but `register` does not check it and web never calls it → A3 |
| Redux state | yes, platform-agnostic | `apps/web/src/store/{chats,pinned,selection,settings,sidebar}Slice.ts` |
| Chat hooks | yes, platform-agnostic | `apps/web/src/hooks/{useChatMessages,useMessageHistory,useMessageSubscriptions,usePinnedMessages,useSocket}.ts` |
| Utilities | yes, platform-agnostic | `apps/web/src/lib/{messageUtils,lastSeen,duration,emoji,userDisplay,avatarColors}.ts`, `lib/phone/countries.ts`, `lib/validators/auth.ts` |
| Types | yes | `apps/web/src/types/chat.ts`; DTOs in `packages/types` (class-validator classes — the app imports them with `import type` only) |
| API client | needs adapters | `apps/web/src/lib/api.ts` (cookies, `FormData` with `Blob`) |
| E2EE | needs adapters | `apps/web/src/lib/e2ee.ts` (`localStorage`, `window.crypto`), `lib/audioCrypto.ts` (`Blob`, object URLs) — uses only `generateKey`, `importKey`/`exportKey` (`jwk`, `spki`, `raw`), `encrypt`/`decrypt` (RSA-OAEP, AES-GCM), `digest` |
| Media decrypt/upload | needs adapters | `hooks/useDecryptedMedia.ts`, `hooks/useMessageMutations.ts` (object URLs) |
| Chat list + presence logic | inside a page | `apps/web/src/app/(main)/home/page.tsx` (541 lines, 6 socket subscriptions) → extract in S6 |
| Call signaling | mixed with UI | `apps/web/src/components/call/CallProvider.tsx` (502 lines); `react-native-webrtc` mirrors the browser WebRTC API → S7 |
| Voice/video recording | browser-only | `hooks/useVoiceRecorder.ts`, `hooks/useVideoRecorder.ts` (`MediaRecorder`) → native rewrite (M7, M8); the browser code stays as the `.web.ts` variant |
| Gestures, emoji picker | browser-only | `useSwipeToReply`, `useEmojiPicker` → native variants |
| Auth redirect for protected routes | Next.js only | `apps/web/src/proxy.ts` (cookie presence check) → expo-router auth guard (M1) |
| Country detection for the phone input | Next.js route | `apps/web/src/app/api/location/country` → moves to the API (A8) |
| App | skeleton | `apps/mobile` — blank Expo template, single `App.tsx` |

## 3. Architecture decisions

1. **One Expo app (SDK 58) for iOS, Android and web**, routing with expo-router. The web build (`expo export -p web`) runs in CI from the first app task (C1), so web support never rots. Platform differences live in platform files (`*.native.ts(x)` / `*.web.ts(x)`), not in `Platform.OS` checks scattered through components.
2. **Development builds on phones.** Expo Go is enough only until the first native module (crypto, WebRTC); from then on Android is built locally with Gradle and iOS with EAS Build in the cloud (no Mac).
3. **UI copied from web with NativeWind, both layouts from the start.** Tailwind classes from web components are copied almost 1:1, including the responsive prefixes (`md:`, `hidden md:block`), so the desktop layout comes with the same code (and tablets get it too). Mapping of what does not carry over:

   | Web today | In the app |
   |---|---|
   | Tailwind classes, `sm:`/`md:`/`lg:` | NativeWind, same classes and breakpoints — verified in spike P4 |
   | `backdrop-blur-*` glass cards | `expo-blur`; on Android a solid translucent fallback; on web CSS `backdrop-filter` |
   | `from-violet-400 to-rose-400` gradients | `expo-linear-gradient` |
   | blurred background blobs | SVG radial gradients or Skia |
   | `LiquidGlassBackground` (three.js, call screen) | web: keep three.js in a `.web.tsx` file; phones: Skia shader or a plain gradient |
   | `lucide-react` | `lucide-react-native` (same icon set) |
   | Geist (`next/font`) | same font files via `expo-font` |
   | `hover:` states | phones: `Pressable` pressed states; web: hover kept (W1) |
   | right-click menu (`react-contexify`) | phones: long-press menu + haptics; web: right-click as well (W1) |
   | `emoji-picker-react` | a cross-platform emoji picker, or `emoji-picker-react` in a `.web.tsx` file |
   | sidebar / 768px switch | below `md`: native stack (chat list → chat); from `md`: sidebar + chat side by side |

4. **Share logic, not just components.** Platform-agnostic code moves into a workspace package (working name `@repo/client-core`, Phase 2). **The Next.js app switches to the package first**, so production keeps running on the same code the Expo app will use, and the web tests guard the move. Adapters per platform:

   | Adapter | Web (Next.js now, Expo web later) | iOS / Android |
   |---|---|---|
   | HTTP auth | httpOnly cookies, as today | Bearer tokens in `expo-secure-store` |
   | E2EE key store | `localStorage`, same key `social-network:e2ee:identity:v1:<userId>` | `expo-secure-store` (never AsyncStorage) |
   | Crypto | `window.crypto.subtle` | RN crypto library chosen in spike P3 |
   | Uploads | `FormData` with `Blob` | `FormData` with `{ uri, name, type }` |
   | Media playback | object URLs | files in the cache directory |
   | Recording | `MediaRecorder` | `expo-audio`, `expo-camera` |
   | WebRTC | browser API | `react-native-webrtc` |

5. **The Expo web build is served from the same origin as today's web when it switches** (W4). E2EE identities live in `localStorage`, which is per origin: a new origin would make every web user a "new device" and lose their history.
6. **API URL from env, never hard-coded.** Android emulator → `http://10.0.2.2:8000`; real devices → a staging URL with HTTPS (iOS blocks plain HTTP by default); web → as today.

## 4. Contracts (APPROVE BEFORE STARTING THE TASK)

All proposals — change them here before implementing, then mark the section as approved.

### 4.1. Auth for native clients (A1) — *proposal*

- `POST /auth/login`, `POST /auth/register` with header `X-Client: mobile` → body also contains `{ accessToken, refreshToken, accessTokenExpiresAt }`. Cookies are still set; web clients (Next.js and Expo web) keep using only cookies.
- `POST /auth/refresh` accepts `{ refreshToken }` in the body. **Tokens are returned in the body only when the refresh token came in the body** — a cookie-authenticated request never gets tokens in the body (otherwise an XSS on web could exfiltrate them).
- `POST /auth/logout` with `{ refreshToken }` revokes that session (needs A2).
- Socket.IO: `io(API_URL, { auth: { token: accessToken } })` on phones — already supported; on `connect_error` with 401 → refresh → reconnect. Web keeps the cookie handshake.

### 4.2. Server-side sessions (A2) — *proposal*

New Prisma model `Session` (`id`, `userId`, `tokenHash`, `platform`, `deviceName`, `createdAt`, `lastUsedAt`, `revokedAt`). Refresh rotates the token; reuse of a rotated token revokes the whole session. Fixes the known gap "refresh tokens are stateless, logout only clears cookies".

### 4.3. Phone verification on register (A3) — *proposal*

`POST /auth/phone-verify` returns a short-lived signed `verificationToken`; `POST /auth/register` requires it and checks that it matches the phone. The verification step calls the API instead of accepting any 6 digits.

### 4.4. Message history pagination (A4) — *proposal*

`GET /messages/:chatId?before=<cursor>&limit=50` → `{ items, nextCursor }`, newest page first. Today's web `useMessageHistory` switches to it in the same PR.

### 4.5. Push tokens (A5) — *proposal*

`POST /devices/push-token { token, platform }`, `DELETE /devices/push-token`. Notification payloads never contain plaintext (E2EE): "New message from <name>", "Incoming call from <name>".

### 4.6. E2EE with several devices — *blocked by Q1*

## 5. Relay: tasks, dependencies, batches

Estimates are rough and get refined when a task is picked up. Every app task (M*) is done when it works on Android, iOS **and** web, in both the phone and the desktop layout where the screen has one.

### Handoff protocol

1. Before starting: `git pull`, read §7 (open questions) and the task table; pick a task whose dependencies are ✅. Tasks marked **[independent]** can be taken out of order.
2. One task (or a small batch) = one branch `<type>/<short-description>` = one PR. Mention the task ID in the PR body ("Plan: mobile-app A1").
3. In the same PR: mark the task ✅ here and add a line to §8 Log — done / next / blocked / questions. 2–4 lines.
4. Stopping mid-task: push a draft PR in a compiling state with a clear "stopped at" note.

### Phase 0 — Decisions, spikes, accounts

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| P1 | Decide Q1 (E2EE multi-device), then write the design into §4.6 | this plan | — | — | 4–6 |
| P2 ✅ | Decide Q2 → one Expo app for iOS, Android and web (2026-10-28) | this plan | — | — | — |
| P3 | **[independent]** Spike: WebCrypto in React Native (e.g. `react-native-quick-crypto`). Pass when a payload encrypted in the browser decrypts on the emulator and back, with RSA-OAEP-3072 envelopes and AES-GCM-256 payloads | throwaway branch in `apps/mobile` | `apps/web/src/lib/e2ee.ts` | — | 4–6 |
| P4 | **[independent]** Spike: NativeWind with Tailwind v4 on Expo 58 — port the web auth card **and** one responsive layout (`hidden md:block` sidebar + content); compare screenshots at 375px and 1280px against Next.js on the Android emulator and in the browser; check that `expo export -p web` builds | throwaway branch in `apps/mobile` | `apps/web/src/components/auth/*`, `app/(main)/home/page.tsx` | — | 4–6 |
| P5 | Spike: does the RSA private key fit `expo-secure-store` limits; fallback = store a wrapping key in SecureStore and the wrapped private key in a file | throwaway | — | P3 | 1–2 |
| P6 | **[independent]** Accounts: Expo (EAS), Apple Developer Program ($99/yr), Google Play Console ($25 once), Firebase project (FCM) + APNs key; at least one real iPhone for testing | — | — | — | — |

### Phase 1 — API

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| A0 | **[independent]** Regenerate the committed Prisma client (stale: generated by Prisma 7.3.0, installed 7.10.1, missing `@@unique([chatId, messageId, forUserId])` on `PinnedMessage`). First settle the conflicting rules: root `CLAUDE.md` says the client is committed, `.claude/skills/commit/SKILL.md` says never commit `apps/api/src/generated/` | `apps/api/src/generated/prisma`, one of the two docs | `pnpm exec prisma generate` | — | 0.5 |
| A1 | Tokens in body for native clients + refresh via body (§4.1) | `apps/api/src/auth/{auth.controller,auth.service,auth-cookie.service}.ts` | current cookie flow | §4.1 approved | 3–4 |
| A2 | Server-side sessions with rotation and revocation (§4.2) + migration | `apps/api/prisma/schema.prisma`, `apps/api/src/auth/*` | `ChatKeyEnvelope` model/migration | A0, A1 | 6–8 |
| A3 | Register requires a verified phone (§4.3); today's web register flow calls `phone-start` / `phone-verify` | `apps/api/src/auth/*`, `apps/web/src/app/auth/register`, `apps/web/src/components/auth/*` | `phone-verification.service.ts` | §4.3 approved | 4–6 |
| A4 | Cursor pagination of message history (§4.4); today's web loads older pages on scroll | `apps/api/src/messages/*`, `apps/web/src/hooks/useMessageHistory.ts` | — | §4.4 approved | 4–6 |
| A5 | Push tokens + sending through Expo Push on `newMessage` / `call:incoming` (§4.5) | new `apps/api/src/notifications/`, `realtime/` | `RealtimeService.emit*` | §4.5 approved, P6 | 6–8 |
| A6 | E2EE multi-device, server side | `apps/api/src/{users,chats}/*`, `prisma/` | — | P1 | TBD |
| A7 | TURN server (coturn) + ICE servers delivered to clients via env/endpoint | `docker/`, `apps/api/src/calls/*` | — | — | 4–6 |
| A8 | Move country detection to the API (`GET /location/country`); today's web switches to it | `apps/api`, `apps/web/src/app/api/location/country`, `apps/web/src/lib/phone/detectCountry.ts` | the Next.js route handler | — | 1–2 |

### Phase 2 — Shared core package (today's web keeps working after every task)

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| S1 | Create `@repo/client-core`: `package.json` with `exports` (not tsconfig path aliases), tsconfig, ESLint, Vitest; check that both Next.js and Metro (native + web) resolve it | `packages/client-core/*` | `packages/types` — but **not** its path-alias resolution | P4 | 2–3 |
| S2 | Move `types/chat.ts` and the pure utilities (+ their tests); today's web imports them from the package | see §2 | — | S1 | 2–3 |
| S3 | Move the Redux slices + a store factory | `apps/web/src/store/*` | — | S1 | 2–3 |
| S4 | API client factory: auth adapter (cookies / Bearer + token store with refresh) and upload adapter (§3.4) | `apps/web/src/lib/api.ts` | — | S1, A1 | 4–6 |
| S5 | E2EE core with adapters (key store, crypto provider); media crypto on `Uint8Array`. The web adapter keeps the current `localStorage` key format | `apps/web/src/lib/{e2ee,audioCrypto}.ts` | — | S1, P3, P5, P1 | 6–8 |
| S6 | Extract chat list / presence / key-sync logic from `home/page.tsx` into hooks (`useChatList`, `usePresence`) and move them with the chat hooks into the package | `apps/web/src/app/(main)/home/page.tsx`, `apps/web/src/hooks/*` | — | S2–S5 | 6–8 |
| S7 | Call signaling state machine out of `CallProvider.tsx` into the package (browser WebRTC / `react-native-webrtc` adapters) | `apps/web/src/components/call/CallProvider.tsx` | — | S1 | 6–8 |

### Phase 3 — App MVP: text chats (phone and desktop layouts, all three platforms)

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| M1 | App shell: expo-router, NativeWind theme from web (colors, radii, breakpoints, Geist, Lucide), Redux provider, API URL from env, auth guard for protected routes | `apps/mobile/*` | `apps/web/src/app/layout.tsx`, `apps/web/src/proxy.ts` | P4, S1 | 4–6 |
| C1 | CI for the app: type-check, lint, unit tests and `expo export -p web` on every PR that touches `apps/mobile` or `packages/client-core` | `.github/workflows/ci.yml`, `scripts/ci-changes.sh`, root `CLAUDE.md` CI table | the existing `mobile` job | M1 | 2–3 |
| M2 | EAS / dev build setup: app name, icons, bundle ids, `eas.json` profiles | `apps/mobile/app.json`, `eas.json` | — | M1, P6 | 3–4 |
| M3 | Auth screens: phone → code → password → profile | `apps/mobile/app/(auth)/*` | `apps/web/src/app/auth/*`, `components/auth/*` | M1, A1, A3, A8, S4 | 6–8 |
| M4 | Main layout + chat list: sidebar from `md`, stack below it; search, new direct chat, presence, unread counts | `apps/mobile/app/(main)/*` | `apps/web/src/app/(main)/home/page.tsx`, `components/home/*`, `useSidebarCollapse.ts` | M3, S6 | 8–10 |
| M5 | Chat screen: E2EE text, paginated history, optimistic send, replies, edit/delete, reactions, pins, long-press menu, swipe-to-reply | `apps/mobile/app/(main)/chat/*` | `apps/web/src/components/chat/*` | M4, S5, A4, **A6** | 10–14 |
| M6 | Settings screens | `apps/mobile/app/(main)/settings/*` | `apps/web/src/app/(main)/settings/page.tsx`, `components/settings/*` | M4 | 4–6 |

### Phase 4 — Media

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| M7 | Voice notes: record, encrypt, upload, play (`expo-audio` on phones, `MediaRecorder` in the `.web.ts` variant) | `apps/mobile` | `useVoiceRecorder.ts`, `VoiceMessageBubble.tsx` | M5, S5 | 6–8 |
| M8 | Round video notes: record, encrypt, upload, play (`expo-camera`, `expo-video`; browser code in `.web.ts`) | `apps/mobile` | `useVideoRecorder.ts`, `VideoRecorderOverlay.tsx` | M5, S5 | 8–10 |
| M9 | Photos and files: pick, upload, view | `apps/mobile` | `sendMediaFile`, `MessageBubble.tsx` | M5 | 4–6 |

### Phase 5 — Push and calls

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| M10 | Push notifications on phones: permission, token registration, open the chat from a notification | `apps/mobile` | — | A5, M5 | 4–6 |
| M11 | Audio/video calls: `react-native-webrtc` on phones, browser WebRTC on web; screens copied from web | `apps/mobile` | `CallProvider.tsx`, `VideoCallModal.tsx`, `LiquidGlassBackground.tsx` (web) | S7, A7, M2 | 10–14 |
| M12 | Incoming calls while the phone app is in the background: CallKit (iOS) / ConnectionService (Android) + VoIP push | `apps/mobile` | — | M11, A5 | 10–16 |

### Phase 6 — Web switch (after M1–M11 reach parity)

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| W1 | Desktop interactions in `.web.tsx` variants: hover states, right-click context menu, keyboard (Enter to send, Esc), text selection, drag-and-drop upload, resizable sidebar | `apps/mobile` | `react-contexify` usage, `useSidebarCollapse.ts`, `useEmojiPicker.ts` | M5 | 6–8 |
| W2 | Deploy the Expo web build to staging; Playwright e2e against it (port `tests/auth.e2e.spec.ts`, `tests/settings.e2e.spec.ts`) | `docker/`, `tests/`, `playwright.config.ts` | `docker/web.Dockerfile` | M6, C1, Q5 | 4–6 |
| W3 | Side-by-side comparison with Next.js at 375, 768, 1024 and 1440px for every screen and flow; long-chat scroll performance; fix the gaps → **decision gate**: switch or keep Next.js | — | — | W1, W2 | 4–8 |
| W4 | Switch production web: serve the Expo web build on the **same origin** (keeps E2EE keys in `localStorage`), redirect old routes (`/auth/login`, `/auth/register`, `/home`, `/settings`), replace `docker/web.Dockerfile`, update CI jobs and docs | `docker/`, `.github/workflows/ci.yml`, `scripts/ci-changes.sh`, `CLAUDE.md` files | — | W3 = switch | 4–6 |
| W5 | Remove `apps/web` and its CI/Docker leftovers after a stable period | `apps/web`, configs | — | W4 | 2–3 |

### Phase 7 — Store release

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| R1 | Store listings, privacy policy, screenshots | — | — | P6 | — |
| R2 | TestFlight and Google Play internal testing via EAS Submit | `apps/mobile/eas.json` | — | M2, M5 | 2–4 |

### Docs (alongside)

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| D1 | **[independent]** Replace the generated `MASTER.md` with the real web style (tokens, components, both layouts); drop `pages/feed.md` | `design-system/socialnetwork/*` | web components | — | 2–3 |
| D2 | Keep `CLAUDE.md` files current as tasks land (`apps/mobile`, `packages`, `auth`, `messages`, new `notifications`, CI table) | — | — | every task | — |

## 6. Risks

1. **E2EE breaks with two devices (blocker).** The server keeps one public key per user; every device overwrites it on login (`apps/web/src/lib/e2ee.ts:68-79`) and re-keys a chat when it cannot unwrap the current key (`e2ee.ts:212-224`). Web and phone of the same user would keep locking each other out. No chat work in the app (M5+) before Q1 is implemented (A6).
2. **Crypto compatibility across platforms.** Algorithms and key formats must match exactly — spike P3 before S5. Changing formats is a breaking change for every existing chat (`lib/CLAUDE.md`).
3. **Expo web on desktop is weaker than a web-first app** out of the box: hover, context menus, text selection, keyboard and long-list performance need work (W1, W3). The W3 gate decides; the exit is keeping Next.js.
4. **Losing web users' E2EE keys on the switch** if the Expo web build moves to another origin or the `localStorage` key format changes → same origin and same key format (decision §3.5, tasks S5, W4).
5. **Every screen is tested on three platforms and two layouts** — slower per task than a phone-only app; C1 keeps at least the web build green automatically.
6. **iOS without a Mac:** no simulator on Windows → EAS cloud builds + a real iPhone + Apple Developer account (P6).
7. **Calls on mobile networks need TURN** (A7); background incoming calls (M12) are the largest native effort — can move to v2 (Q3).
8. **Glass effects on Android are expensive** — keep a solid translucent fallback. The dev-server emulator has no GPU (`swiftshader`), so it is slower than real devices.
9. **Shared package resolution:** Next.js and Metro (native and web) must all resolve `@repo/client-core` through `package.json` `exports`. `@repo/types` resolves through tsconfig aliases and carries class-validator decorators — the app imports its DTOs with `import type` only.
10. **Android emulator acceleration on the Windows dev server uses the AEHD driver, whose support ends 2026-12-31** → switch to WHPX (Windows Hypervisor Platform, needs a reboot) before then.

## 7. Decisions and open questions

Decided:

1. React Native (Expo) app for iOS and Android → **yes** (2026-10-28).
2. Design = the current web UI, no separate design → **yes** (2026-10-28).
3. Development: Android emulator on the dev server (`Pixel_7_API_36`, Android 16) running Expo Go → **set up** (2026-10-28); iOS through EAS + a real device.
4. **Q2 → one Expo app for iOS, Android and web**; screens built with both the phone and the desktop layout from the start; the Next.js app stays in production until the W3 comparison, then switches (W4) or stays if Expo web is worse → **yes** (2026-10-28). Reasons: 2–3 active developers; web components are ~9.8k of ~15k lines, so a second UI would double the biggest part; Next.js is used as an SPA (8 files import `next/*`, one route handler, no SSR or server actions).

Open:

1. **Q1. E2EE with several devices** — *to decide, blocks A6, S5, M5.*
   - **(a) One key pair per user + encrypted key backup** (recommended). The private key is encrypted with a key derived from a user PIN (slow KDF) and stored on the server; a new device enters the PIN and restores the same identity → full history on every device. Small model change. Weak spot: security depends on the PIN → slow KDF + server-side attempt limit.
   - **(b) One key pair per device** (Signal-style). New `Device` model, chat keys wrapped per device. Stronger, but a bigger change in the API and all clients; a new device sees old history only after an online device re-wraps the keys for it.
2. ~~Q2~~ → decided, see Decided #4.
3. **Q3. Calls in v1 or v2?** M11–M12 are the most expensive tasks. — *to decide*
4. **Q4. Minimum iOS / Android versions; dark mode?** Today's web has no dark mode; phone users expect one. — *to decide*
5. **Q5. Staging environment** with a domain and HTTPS for real devices and the Expo web build — where and who? — *to decide, blocks W2*
6. **Q6. Contracts §4.1–4.5** — *to approve*
7. **Q7. Rename `apps/mobile`** (it now builds the web too), e.g. to `apps/app`? Cheapest before M1. — *to decide*

## 8. Log

Newest first. Date — who — task: done / next / blocked.

- 2026-10-28 — Vitalii + Claude — P2 ✅: Q2 decided — one Expo app for iOS, Android and web, both layouts from the start, staged web switch (Phase 6). Next: Q1, then P3 / P4. Blocked: Q1.
- 2026-10-28 — Vitalii + Claude — plan created. Done: project review; local environment (Node 22, pnpm 12, PostgreSQL 16, API + web running); Android SDK + emulator with the Expo skeleton running in Expo Go. Next: answer Q1 and Q2, start P3 / P4. Blocked: Q1.

# Plan: mobile app (React Native / Expo)

Status: **draft** — open questions in §7 block Phase 1+. Created 2026-10-28.
Team: 2–3 developers, relay model (whoever picks up a task reads this plan first).
Design: **no separate mobile design** — the mobile app copies the web UI at phone width (see §1).
Related context: [`apps/mobile/AGENTS.md`](../../apps/mobile/AGENTS.md), [`apps/web/src/lib/CLAUDE.md`](../../apps/web/src/lib/CLAUDE.md), [`apps/api/src/auth/CLAUDE.md`](../../apps/api/src/auth/CLAUDE.md).

---

## 1. Goal (agreed version)

- **Native iOS and Android apps** built with React Native (Expo SDK 58) in `apps/mobile`, **next to** the existing web app. Whether the same Expo code base later also serves the web is open question Q2.
- **Feature parity with `apps/web`:** phone auth, chat list with presence and unread counts, end-to-end encrypted text messages, replies, reactions, edit/delete, pins, photos/files, voice notes, round video notes, audio/video calls. Plus what web does not have: push notifications.
- **Design = the web app at phone width.** The web is responsive (`md` breakpoint = 768px: the sidebar hides, chat list and chat open one after another). There are no Figma files. `design-system/socialnetwork/MASTER.md` is a generated template that does not describe this product ("Sleep Tracker", dark OLED, Inter) — do not use it as the reference (task D1 replaces it). The real style: light glassmorphism (`bg-white/30…80` + `backdrop-blur`), violet accents (`violet-500/600`), `violet-400 → rose-400` gradients, Geist font, Lucide icons.
- **Same API and the same E2EE format as web.** A message encrypted on web must decrypt on mobile and back.

## 2. What already exists (reuse)

| Needed for mobile | Exists? | Where |
|---|---|---|
| Bearer token on REST | yes | `apps/api/src/auth/jwt.strategy.ts` (cookie **or** `Authorization: Bearer`) |
| Token on the Socket.IO handshake | yes | `apps/api/src/auth/socket-auth.service.ts` (`handshake.auth.token` or `Authorization`) |
| Tokens in the login/register response body | **no** | `auth.controller.ts` returns only `{ message, user }`; `refresh` reads only the cookie → A1 |
| SMS verification before register | API yes, flow **no** | Twilio Verify in `auth/`, but `register` does not check it and web never calls it → A3 |
| Redux state | yes, platform-agnostic | `apps/web/src/store/{chats,pinned,selection,settings}Slice.ts` |
| Chat hooks | yes, platform-agnostic | `apps/web/src/hooks/{useChatMessages,useMessageHistory,useMessageSubscriptions,usePinnedMessages,useSocket}.ts` |
| Utilities | yes, platform-agnostic | `apps/web/src/lib/{messageUtils,lastSeen,duration,emoji,userDisplay,avatarColors}.ts`, `lib/phone/countries.ts`, `lib/validators/auth.ts` |
| Types | yes | `apps/web/src/types/chat.ts`; DTOs in `packages/types` (class-validator classes — mobile imports them with `import type` only) |
| API client | needs adapters | `apps/web/src/lib/api.ts` (cookies, `FormData` with `Blob`) |
| E2EE | needs adapters | `apps/web/src/lib/e2ee.ts` (`localStorage`, `window.crypto`), `lib/audioCrypto.ts` (`Blob`, object URLs) — uses only `generateKey`, `importKey`/`exportKey` (`jwk`, `spki`, `raw`), `encrypt`/`decrypt` (RSA-OAEP, AES-GCM), `digest` |
| Media decrypt/upload | needs adapters | `hooks/useDecryptedMedia.ts`, `hooks/useMessageMutations.ts` (object URLs) |
| Chat list + presence logic | inside a page | `apps/web/src/app/(main)/home/page.tsx` (541 lines, 6 socket subscriptions) → extract in S6 |
| Call signaling | mixed with UI | `apps/web/src/components/call/CallProvider.tsx` (502 lines); `react-native-webrtc` mirrors the browser WebRTC API → S7 |
| Voice/video recording | web-only | `hooks/useVoiceRecorder.ts`, `hooks/useVideoRecorder.ts` (`MediaRecorder`) → rewrite (M7, M8) |
| Gestures, emoji picker, sidebar | web-only | `useSwipeToReply`, `useEmojiPicker`, `useSidebarCollapse` → rewrite |
| Mobile app | skeleton | `apps/mobile` — blank Expo template, single `App.tsx` |

## 3. Architecture decisions

1. **Expo (SDK 58) + development builds.** Expo Go is enough only until the first native module (crypto, WebRTC); from then on use dev builds: Android built locally with Gradle, iOS with EAS Build in the cloud (no Mac).
2. **UI copied from web with NativeWind.** Tailwind classes from web components are copied almost 1:1. Mapping of what does not carry over:

   | Web | Mobile |
   |---|---|
   | Tailwind classes | NativeWind (same classes) — compatibility with Tailwind v4 + Expo 58 is checked in spike P4 |
   | `backdrop-blur-*` glass cards | `expo-blur`, with a solid translucent fallback on Android |
   | `from-violet-400 to-rose-400` gradients | `expo-linear-gradient` |
   | blurred background blobs | SVG radial gradients or Skia |
   | `LiquidGlassBackground` (three.js, call screen) | Skia shader or a plain gradient |
   | `lucide-react` | `lucide-react-native` (same icon set) |
   | Geist (`next/font`) | same font files via `expo-font` |
   | `hover:` states | `Pressable` pressed states |
   | right-click menu (`react-contexify`) | long-press menu + haptics |
   | `emoji-picker-react` | a React Native emoji picker |
   | sidebar / 768px switch | native stack navigation: chat list → chat |

3. **Share logic, not components.** Platform-agnostic code moves into a workspace package (working name `@repo/client-core`, Phase 2). **Web switches to the package first**, so there is one implementation and web tests guard the move. Platform-specific parts are adapters: key storage (`localStorage` / `expo-secure-store`), crypto (`window.crypto` / RN crypto library), HTTP auth (cookies / Bearer), uploads (`Blob` / `{ uri, name, type }`), media output (object URL / file URI), recording, WebRTC.
4. **Mobile auth = Bearer tokens in `expo-secure-store`.** Private E2EE keys never go to AsyncStorage (rule from `apps/mobile/AGENTS.md`).
5. **API URL from env, never hard-coded.** Android emulator → `http://10.0.2.2:8000`; real devices → a staging URL with HTTPS (iOS blocks plain HTTP by default).

## 4. Contracts (APPROVE BEFORE STARTING THE TASK)

All proposals — change them here before implementing, then mark the section as approved.

### 4.1. Auth for mobile clients (A1) — *proposal*

- `POST /auth/login`, `POST /auth/register` with header `X-Client: mobile` → body also contains `{ accessToken, refreshToken, accessTokenExpiresAt }`. Cookies are still set for web.
- `POST /auth/refresh` accepts `{ refreshToken }` in the body. **Tokens are returned in the body only when the refresh token came in the body** — a cookie-authenticated request never gets tokens in the body (otherwise an XSS on web could exfiltrate them).
- `POST /auth/logout` with `{ refreshToken }` revokes that session (needs A2).
- Socket.IO: `io(API_URL, { auth: { token: accessToken } })` — already supported; on `connect_error` with 401 → refresh → reconnect.

### 4.2. Server-side sessions (A2) — *proposal*

New Prisma model `Session` (`id`, `userId`, `tokenHash`, `platform`, `deviceName`, `createdAt`, `lastUsedAt`, `revokedAt`). Refresh rotates the token; reuse of a rotated token revokes the whole session. Fixes the known gap "refresh tokens are stateless, logout only clears cookies".

### 4.3. Phone verification on register (A3) — *proposal*

`POST /auth/phone-verify` returns a short-lived signed `verificationToken`; `POST /auth/register` requires it and checks that it matches the phone. Web's verification step calls the API instead of accepting any 6 digits.

### 4.4. Message history pagination (A4) — *proposal*

`GET /messages/:chatId?before=<cursor>&limit=50` → `{ items, nextCursor }`, newest page first. Web `useMessageHistory` switches to it in the same PR.

### 4.5. Push tokens (A5) — *proposal*

`POST /devices/push-token { token, platform }`, `DELETE /devices/push-token`. Notification payloads never contain plaintext (E2EE): "New message from <name>", "Incoming call from <name>".

### 4.6. E2EE with several devices — *blocked by Q1*

## 5. Relay: tasks, dependencies, batches

Estimates are rough and get refined when a task is picked up.

### Handoff protocol

1. Before starting: `git pull`, read §7 (open questions) and the task table; pick a task whose dependencies are ✅. Tasks marked **[independent]** can be taken out of order.
2. One task (or a small batch) = one branch `<type>/<short-description>` = one PR. Mention the task ID in the PR body ("Plan: mobile-app A1").
3. In the same PR: mark the task ✅ here and add a line to §8 Log — done / next / blocked / questions. 2–4 lines.
4. Stopping mid-task: push a draft PR in a compiling state with a clear "stopped at" note.

### Phase 0 — Decisions, spikes, accounts

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| P1 | Decide Q1 (E2EE multi-device), then write the design into §4.6 | this plan | — | — | 4–6 |
| P2 | Decide Q2 (one Expo app vs two UIs) | this plan | — | — | 1–2 |
| P3 | **[independent]** Spike: WebCrypto in React Native (e.g. `react-native-quick-crypto`). Pass when a payload encrypted on web decrypts on the emulator and back, with RSA-OAEP-3072 envelopes and AES-GCM-256 payloads | throwaway branch in `apps/mobile` | `apps/web/src/lib/e2ee.ts` | — | 4–6 |
| P4 | **[independent]** Spike: NativeWind with Tailwind v4 on Expo 58; port the web auth card and compare screenshots at 375px; check `expo export -p web` (relevant for Q2) | throwaway branch in `apps/mobile` | `apps/web/src/components/auth/*` | — | 3–4 |
| P5 | Spike: does the RSA private key fit `expo-secure-store` limits; fallback = store a wrapping key in SecureStore and the wrapped private key in a file | throwaway | — | P3 | 1–2 |
| P6 | **[independent]** Accounts: Expo (EAS), Apple Developer Program ($99/yr), Google Play Console ($25 once), Firebase project (FCM) + APNs key; at least one real iPhone for testing | — | — | — | — |

### Phase 1 — API for mobile clients

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| A0 | **[independent]** Regenerate the committed Prisma client (it is stale: generated by Prisma 7.3.0, installed 7.10.1, missing `@@unique([chatId, messageId, forUserId])` on `PinnedMessage`) | `apps/api/src/generated/prisma` | `pnpm exec prisma generate` | — | 0.5 |
| A1 | Tokens in body for mobile + refresh via body (§4.1) | `apps/api/src/auth/{auth.controller,auth.service,auth-cookie.service}.ts` | current cookie flow | §4.1 approved | 3–4 |
| A2 | Server-side sessions with rotation and revocation (§4.2) + migration | `apps/api/prisma/schema.prisma`, `apps/api/src/auth/*` | `ChatKeyEnvelope` model/migration | A0, A1 | 6–8 |
| A3 | Register requires a verified phone (§4.3); web register flow calls `phone-start` / `phone-verify` | `apps/api/src/auth/*`, `apps/web/src/app/auth/register`, `apps/web/src/components/auth/*` | `phone-verification.service.ts` | §4.3 approved | 4–6 |
| A4 | Cursor pagination of message history (§4.4), web loads older pages on scroll | `apps/api/src/messages/*`, `apps/web/src/hooks/useMessageHistory.ts` | — | §4.4 approved | 4–6 |
| A5 | Push tokens + sending through Expo Push on `newMessage` / `call:incoming` (§4.5) | new `apps/api/src/notifications/`, `realtime/` | `RealtimeService.emit*` | §4.5 approved, P6 | 6–8 |
| A6 | E2EE multi-device, server side | `apps/api/src/{users,chats}/*`, `prisma/` | — | P1 | TBD |
| A7 | TURN server (coturn) + ICE servers delivered to clients via env/endpoint | `docker/`, `apps/api/src/calls/*` | — | — | 4–6 |
| A8 | Move country detection (`apps/web/src/app/api/location/country`) to the API | `apps/api`, `apps/web/src/lib/phone/detectCountry.ts` | — | Q2 = one Expo app | 1–2 |

### Phase 2 — Shared core package (web keeps working after every task)

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| S1 | Create `@repo/client-core`: `package.json` with `exports` (not tsconfig path aliases), tsconfig, ESLint, Vitest; check that both Next.js and Metro resolve it | `packages/client-core/*` | `packages/types` — but **not** its path-alias resolution | P4 | 2–3 |
| S2 | Move `types/chat.ts` and the pure utilities (+ their tests); web imports them from the package | see §2 | — | S1 | 2–3 |
| S3 | Move the Redux slices + a store factory | `apps/web/src/store/*` | — | S1 | 2–3 |
| S4 | API client factory: auth adapter (cookies / Bearer + token store with refresh) and upload adapter | `apps/web/src/lib/api.ts` | — | S1, A1 | 4–6 |
| S5 | E2EE core with adapters (key store, crypto provider); media crypto on `Uint8Array` | `apps/web/src/lib/{e2ee,audioCrypto}.ts` | — | S1, P3, P5, P1 | 6–8 |
| S6 | Extract chat list / presence / key-sync logic from `home/page.tsx` into hooks (`useChatList`, `usePresence`) and move them with the chat hooks into the package | `apps/web/src/app/(main)/home/page.tsx`, `apps/web/src/hooks/*` | — | S2–S5 | 6–8 |
| S7 | Call signaling state machine out of `CallProvider.tsx` into the package (browser WebRTC / `react-native-webrtc` adapters) | `apps/web/src/components/call/CallProvider.tsx` | — | S1 | 6–8 |

### Phase 3 — Mobile MVP: text chats

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| M1 | App shell: expo-router, NativeWind theme from web (colors, radii, Geist, Lucide), Redux provider, API URL from env | `apps/mobile/*` | `apps/web/src/app/layout.tsx` | P4, S1 | 4–6 |
| M2 | EAS / dev build setup: app name, icons, bundle ids, `eas.json` profiles | `apps/mobile/app.json`, `eas.json` | — | M1, P6 | 3–4 |
| M3 | Auth screens: phone → code → password → profile | `apps/mobile/app/(auth)/*` | `apps/web/src/app/auth/*`, `components/auth/*` | M1, A1, A3, S4 | 6–8 |
| M4 | Chat list: search, new direct chat, presence, unread counts | `apps/mobile/app/(main)/*` | `home/page.tsx` at phone width | M3, S6 | 6–8 |
| M5 | Chat screen: E2EE text, paginated history, optimistic send, replies, edit/delete, reactions, pins, long-press menu, swipe-to-reply | `apps/mobile/app/(main)/chat/*` | `apps/web/src/components/chat/*` | M4, S5, A4, **A6** | 10–14 |

### Phase 4 — Media

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| M6 | Photos and files: pick, upload, view | `apps/mobile` | `sendMediaFile`, `MessageBubble.tsx` | M5 | 4–6 |
| M7 | Voice notes: record, encrypt, upload, play (`expo-audio`) | `apps/mobile` | `useVoiceRecorder.ts`, `VoiceMessageBubble.tsx` | M5, S5 | 6–8 |
| M8 | Round video notes: record, encrypt, upload, play (`expo-camera`, `expo-video`) | `apps/mobile` | `useVideoRecorder.ts`, `VideoRecorderOverlay.tsx` | M5, S5 | 8–10 |

### Phase 5 — Push and calls

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| M9 | Push notifications: permission, token registration, open the chat from a notification | `apps/mobile` | — | A5, M5 | 4–6 |
| M10 | Audio/video calls with `react-native-webrtc` (dev build), screens copied from web | `apps/mobile` | `CallProvider.tsx`, `VideoCallModal.tsx` | S7, A7, M2 | 10–14 |
| M11 | Incoming calls while the app is in the background: CallKit (iOS) / ConnectionService (Android) + VoIP push | `apps/mobile` | — | M10, A5 | 10–16 |

### Phase 6 — Release

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| R1 | Store listings, privacy policy, screenshots | — | — | P6 | — |
| R2 | TestFlight and Google Play internal testing via EAS Submit | `apps/mobile/eas.json` | — | M2, M5 | 2–4 |

### Docs (alongside)

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| D1 | **[independent]** Replace the generated `MASTER.md` with the real web style (tokens, components); drop `pages/feed.md` | `design-system/socialnetwork/*` | web components | — | 2–3 |
| D2 | Keep `CLAUDE.md` files current as tasks land (`apps/mobile`, `packages`, `auth`, `messages`, new `notifications`) | — | — | every task | — |

## 6. Risks

1. **E2EE breaks with two devices (blocker).** The server keeps one public key per user; every device overwrites it on login (`apps/web/src/lib/e2ee.ts:68-79`) and re-keys a chat when it cannot unwrap the current key (`e2ee.ts:212-224`). Web and phone of the same user would keep locking each other out. No chat work on mobile (M5+) before Q1 is implemented (A6).
2. **Crypto compatibility RN ↔ web.** Algorithms and key formats must match exactly — spike P3 before S5. Changing formats is a breaking change for every existing chat (`lib/CLAUDE.md`).
3. **iOS without a Mac:** no simulator on Windows → EAS cloud builds + a real iPhone + Apple Developer account (P6).
4. **Calls on mobile networks need TURN** (A7); background incoming calls (M11) are the largest native effort — can move to v2 (Q3).
5. **Glass effects on Android are expensive** — keep a solid translucent fallback. The dev-server emulator has no GPU (`swiftshader`), so it is slower than real devices.
6. **Shared package resolution:** Metro and Next.js must both resolve `@repo/client-core` through `package.json` `exports`. `@repo/types` resolves through tsconfig aliases and carries class-validator decorators — mobile imports its DTOs with `import type` only.
7. **Two UIs drift apart** if Q2 = two UIs: every feature and design change is done twice.
8. **Android emulator acceleration on the Windows dev server uses the AEHD driver, whose support ends 2026-12-31** → switch to WHPX (Windows Hypervisor Platform, needs a reboot) before then.

## 7. Decisions and open questions

Decided:

1. Mobile = native iOS/Android apps with React Native (Expo), next to web → **yes** (2026-10-28).
2. Design = the web UI at phone width, no separate mobile design → **yes** (2026-10-28).
3. Development: Android emulator on the dev server (`Pixel_7_API_36`, Android 16) running Expo Go → **set up** (2026-10-28); iOS through EAS + real device.

Open:

1. **Q1. E2EE with several devices** — *to decide, blocks A6, S5, M5.*
   - **(a) One key pair per user + encrypted key backup** (recommended). The private key is encrypted with a key derived from a user PIN (slow KDF) and stored on the server; a new device enters the PIN and restores the same identity → full history on every device. Small model change. Weak spot: security depends on the PIN → slow KDF + server-side attempt limit.
   - **(b) One key pair per device** (Signal-style). New `Device` model, chat keys wrapped per device. Stronger, but bigger change in API, web and mobile; a new device sees old history only after an online device re-wraps the keys for it.
2. **Q2. One Expo app for iOS, Android and web vs Next.js web + a separate mobile UI** — *to decide, affects M1, P4, A8.*
   - **One Expo app** (recommended, staged with an exit): keep the Expo app web-compatible from day one (`expo export -p web` in CI); after mobile parity add the desktop layout (sidebar + chat side by side, hover, right-click, shortcuts), deploy Expo web to staging, compare with the current web, then either switch and remove `apps/web` or keep Next.js. Facts behind it: 2–3 active developers; web components are ~9.8k of ~15k lines, so a second UI doubles the biggest part; Next.js is used as an SPA (8 files import `next/*`, one route handler, no SSR or server actions).
   - **Two UIs + shared core:** no web rewrite, but features and design changes are built twice.
3. **Q3. Calls in v1 or v2?** M10–M11 are the most expensive tasks. — *to decide*
4. **Q4. Minimum iOS / Android versions; dark mode?** Web has no dark mode; mobile users expect one. — *to decide*
5. **Q5. Staging environment** with a domain and HTTPS for testing on real devices — where and who? — *to decide*
6. **Q6. Contracts §4.1–4.5** — *to approve*

## 8. Log

Newest first. Date — who — task: done / next / blocked.

- 2026-10-28 — Vitalii + Claude — plan created. Done: project review; local environment (Node 22, pnpm 12, PostgreSQL 16, API + web running); Android SDK + emulator with the Expo skeleton running in Expo Go. Next: answer Q1 and Q2, start P3 / P4. Blocked: Q1.

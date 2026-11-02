# Plan: one Expo app for iOS, Android and web

Status: **active** — contracts in §4 approved 2026-10-30; scope is the MVP (background incoming calls M12 move to v2). Created 2026-10-28.
Team: 2–3 developers, relay model (whoever picks up a task reads this plan first).
Design: **no separate design** — the app copies the current web UI, both its phone and desktop layouts (see §1).
Related context: [`apps/client/AGENTS.md`](../../apps/client/AGENTS.md), [`apps/web/src/lib/CLAUDE.md`](../../apps/web/src/lib/CLAUDE.md), [`apps/api/src/auth/CLAUDE.md`](../../apps/api/src/auth/CLAUDE.md).

---

## 1. Goal (agreed version)

- **One React Native app (Expo SDK 58) in `apps/client` for iOS, Android and web.** Every screen is written once.
- **Feature parity with today's `apps/web`:** phone auth, chat list with presence and unread counts, end-to-end encrypted text messages, replies, reactions, edit/delete, pins, photos/files, voice notes, round video notes, audio/video calls. Plus what web does not have: push notifications on phones.
- **Rollout is staged, not big-bang:** phones ship to the stores first; the web build of the same app runs on staging from day one; the Next.js app (`apps/web`) stays in production until the Expo web build passes a side-by-side comparison (W3), then the production web switches to it (W4). If the Expo web build turns out worse, Next.js stays — the phone apps and the shared logic are kept either way.
- **Design = the current web UI, both layouts.** The web is responsive (`md` breakpoint = 768px): under 768px the sidebar hides and the chat list and the chat open one after another; from 768px the sidebar and the chat sit side by side. Both layouts are built from the first screen. There are no Figma files. `design-system/socialnetwork/MASTER.md` is a generated template that does not describe this product ("Sleep Tracker", dark OLED, Inter) — do not use it as the reference (task D1 replaces it). The real style: light glassmorphism (`bg-white/30…80` + `backdrop-blur`), violet accents (`violet-500/600`), `violet-400 → rose-400` gradients, Geist font, Lucide icons.
- **Same API and the same E2EE format as today's web.** A message encrypted in one client must decrypt in every other client.

## 2. What already exists (reuse)

| Needed | Exists? | Where |
|---|---|---|
| Phone + desktop layouts to copy | yes | `apps/web/src/components/**` (Tailwind `sm:`/`md:`/`lg:` classes), `app/(main)/home/page.tsx` (`hidden md:block`), `hooks/useSidebarCollapse.ts` (768px switch) |
| Bearer token on REST | yes, but the cookie wins | `apps/api/src/auth/jwt.strategy.ts` (cookie first, then `Authorization: Bearer`) → order flipped in A1 |
| Token on the Socket.IO handshake | yes, but the cookie wins | `apps/api/src/auth/socket-auth.service.ts` (cookie, then `Authorization`, then `handshake.auth.token`) → A1 |
| Tokens in the login/register response body | **no** | `auth.controller.ts` returns only `{ message, user }`; `refresh` reads only the cookie → A1 |
| SMS verification before register | API yes, flow **no** | Twilio Verify in `auth/`, but `register` does not check it and web never calls it → A3 |
| Swappable SMS provider | DI token yes, dev provider **no** | `PHONE_VERIFICATION_SERVICE` in `auth.module.ts` → only `TwilioVerifyService`, which always calls Twilio; `.env.example` and CI use dummy Twilio values → A3 |
| Chat key envelopes of older key versions | **no** | `ChatsService.getChatInclude` returns only the newest envelope (`take: 1`), so `resolveChatKey` cannot open messages of an older `keyVersion` after a page reload or on a new device — already a bug today → A6a |
| Upload URLs that work from a phone | yes | the 4 `*-storage.service.ts` store `/uploads/...` paths relative to the API; web resolves them in `apps/web/src/lib/uploads.ts` (`resolveUploadUrl`) → A9 |
| Recordings playable on iOS | new notes yes where the browser records MP4; old and Firefox notes **no** | `lib/recordingFormat.ts` picks AAC / H.264 + AAC in MP4 first, WebM / Ogg only as a fallback (Firefox); players show "can't play on this device" (S9). iOS `AVFoundation` (`expo-audio`, `expo-video`) cannot play the WebM ones |
| Redux state | yes, platform-agnostic | `apps/web/src/store/{chats,pinned,selection,settings,sidebar}Slice.ts` |
| Chat hooks | yes, platform-agnostic | `apps/web/src/hooks/{useChatMessages,useMessageHistory,useMessageSubscriptions,usePinnedMessages,useSocket}.ts` |
| Utilities | yes, platform-agnostic | `apps/web/src/lib/{messageUtils,lastSeen,duration,emoji,userDisplay,avatarColors}.ts`, `lib/phone/countries.ts`, `lib/validators/auth.ts` |
| Types | yes | `apps/web/src/types/chat.ts`; DTOs in `packages/types` (class-validator classes — the app imports them with `import type` only) |
| API client | needs adapters | `apps/web/src/lib/api.ts` (cookies, `FormData` with `Blob`) |
| E2EE | needs adapters | `apps/web/src/lib/e2ee.ts` (`localStorage`, `window.crypto`), `lib/audioCrypto.ts` (`Blob`, object URLs) — uses only `generateKey`, `importKey`/`exportKey` (`jwk`, `spki`, `raw`), `encrypt`/`decrypt` (RSA-OAEP, AES-GCM), `digest` |
| Guard against overwriting a user's public key | **no** | `PUT /users/me/encryption-key` → `UsersService.updateEncryptionKey` overwrites unconditionally → A6c |
| Backup of the identity key | **no** | new, §4.6 |
| Media decrypt/upload | needs adapters | `hooks/useDecryptedMedia.ts`, `hooks/useMessageMutations.ts` (object URLs) |
| Chat list + presence logic | inside a page | `apps/web/src/app/(main)/home/page.tsx` (541 lines, 6 socket subscriptions) → extract in S6 |
| Call signaling | mixed with UI | `apps/web/src/components/call/CallProvider.tsx` (502 lines); `react-native-webrtc` mirrors the browser WebRTC API → S7 |
| Voice/video recording | browser-only | `hooks/useVoiceRecorder.ts`, `hooks/useVideoRecorder.ts` (`MediaRecorder`) → native rewrite (M7, M8); the browser code stays as the `.web.ts` variant |
| Gestures, emoji picker | browser-only | `useSwipeToReply`, `useEmojiPicker` → native variants |
| Auth redirect for protected routes | Next.js only | `apps/web/src/proxy.ts` (cookie presence check) → expo-router auth guard (M1) |
| Country detection for the phone input | yes | API `GET /location/country` (`apps/api/src/location`), web `lib/phone/detectCountry.ts` |
| App | skeleton | `apps/client` — blank Expo template, single `App.tsx` |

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
   | E2EE key store | `localStorage`, same key `social-network:e2ee:identity:v1:<userId>` | wrapping key in `expo-secure-store`, wrapped identity in a file (P5); never AsyncStorage |
   | Crypto | `window.crypto.subtle` | RN crypto library chosen in spike P3 |
   | Uploads | `FormData` with `Blob` | `FormData` with `{ uri, name, type }` |
   | Media playback | object URLs | files in the cache directory |
   | Recording | `MediaRecorder` | `expo-audio`, `expo-camera` |
   | WebRTC | browser API | `react-native-webrtc` |

5. **The Expo web build is served from the same origin as today's web when it switches** (W4). E2EE identities live in `localStorage`, which is per origin: a new origin would make every web user a "new device" and lose their history.
6. **E2EE: one identity key pair per user, restored on new devices from a PIN-encrypted server backup**; the server refuses to overwrite an existing public key (§4.6).
7. **API URL from env, never hard-coded — and never stored.** Android emulator → `http://10.0.2.2:8000`; real devices → a staging URL with HTTPS (iOS blocks plain HTTP by default); web → as today. The database stores upload paths relative to the API (`/uploads/...`); every client resolves them against its own API URL (A9).
8. **Media formats every platform can play.** Voice notes are AAC in MP4 (`audio/mp4`), round videos H.264 + AAC in MP4. Phones record these natively; web prefers them in `MediaRecorder` where supported (Safari, Chrome 126+) and falls back to WebM elsewhere (S9). Media is end-to-end encrypted, so the server can never transcode: a WebM note (old ones, or Firefox) shows "can't play on this device" on iOS.
9. **Chat encryption wire formats are frozen.** Text: AES-GCM, base64 IV, additional data `social-network:e2ee:<chatId>:<keyVersion>:v1` (`e2ee.ts`). Voice/video: AES-GCM, hex IV, no additional data (`audioCrypto.ts`). S5 moves both into the package **without unifying them** — changing either breaks every existing message or note.

## 4. Contracts (approved 2026-10-30)

All sections are approved. A change found during implementation is made here first, in the same PR, and named in the PR body.

### 4.1. Auth for native clients (A1) — *approved 2026-10-30*

- `POST /auth/login`, `POST /auth/register` with header `X-Client: mobile` → body contains `{ accessToken, refreshToken, accessTokenExpiresAt }` and **no cookies are set**. The native networking stacks (iOS `NSHTTPCookieStorage`, Android OkHttp) keep `Set-Cookie` in a system cookie jar and send it back on every request, so a cookie would shadow the token kept in SecureStore and, after rotation (A2), a stale cookie would trip reuse detection and revoke the session. Web clients (Next.js and Expo web) keep using only cookies.
- Token precedence on the server: explicit token first, cookie second. `JwtStrategy`: `Authorization: Bearer` → `auth_token` cookie. `SocketAuthService`: `handshake.auth.token` → `Authorization` → cookie. Web never sends an explicit token, so it is unaffected.
- `POST /auth/refresh` accepts `{ refreshToken }` in the body. When the body has one, the server uses only it, ignores the cookie and sets no cookies. **Tokens are returned in the body only when the refresh token came in the body** — a cookie-authenticated request never gets tokens in the body (otherwise an XSS on web could exfiltrate them).
- `POST /auth/logout` with `{ refreshToken }` revokes that session (needs A2).
- Socket.IO: `io(API_URL, { auth: { token: accessToken } })` on phones — already supported; on `connect_error` with 401 → refresh → reconnect. Web keeps the cookie handshake.

### 4.2. Server-side sessions (A2) — *approved 2026-10-30*

New Prisma model `Session` (`id`, `userId`, `tokenHash`, `platform`, `deviceName`, `createdAt`, `lastUsedAt`, `revokedAt`). Refresh rotates the token; reuse of a rotated token revokes the whole session. Fixes the known gap "refresh tokens are stateless, logout only clears cookies".

Details settled in A2 (2026-11-01, PR body names them):

- Both tokens carry the session id as `sid` and a `typ` claim (`access` / `refresh`); refresh tokens also a random `jti`. `tokenHash` is the SHA-256 of the current refresh token; the swap is a compare-and-swap, so of two parallel refreshes with one token only one wins and the other counts as reuse. Clients must single-flight refresh: web serializes it across tabs with a Web Lock, native token stores (S4) must do the same.
- `platform` is `web` or `mobile` (from `X-Client`), `deviceName` the User-Agent (display only).
- `GET /auth/sessions` → the user's active sessions `[{ id, platform, deviceName, createdAt, lastUsedAt, current }]`; `DELETE /auth/sessions/:id` revokes one of the user's own sessions (404 for a foreign, revoked or unknown id); both need the caller's own session to be active. Revoking a session disconnects its sockets; its access token still works on other REST routes until its `exp` (≤ 15 min).
- Refresh tokens issued before the deploy (no `sid`, lifetime over one day) are accepted once and moved onto a new session; presenting the same token again revokes that session, and logout with one blocks its later exchange. Nobody is logged out by the deploy, provided the previous deploy already had a separate `JWT_REFRESH_SECRET`.

### 4.3. Phone verification on register (A3) — *approved 2026-10-30*

`POST /auth/phone-verify { phone, code, purpose }` returns a signed `verificationToken` with claims `{ phone, purpose, jti }` (`purpose` = `register` or `key_backup_reset`), valid 10 minutes, **single use** (`jti` stored when used). `POST /auth/register` requires a `register` token whose phone matches; `POST /users/me/key-backup/reset` requires a `key_backup_reset` token whose phone equals the logged-in user's phone (§4.6). The verification step calls the API instead of accepting any 6 digits.

Development and CI: a `DevPhoneVerificationService` bound to the existing `PHONE_VERIFICATION_SERVICE` token accepts a fixed code and sends no SMS. It is selected only by `PHONE_VERIFICATION_PROVIDER=dev` (set in `.env.example` and in the CI jobs that start the API — CI does not set `NODE_ENV`), and the API refuses to start with it when `NODE_ENV=production`. Without it, every developer, the API e2e tests and Playwright would need a paid Twilio account to register (`.env.example` and CI have dummy Twilio values).

### 4.4. Message history pagination (A4) — *approved 2026-10-30*

- `GET /messages/:chatId?before=<cursor>&limit=50` → `{ items, nextCursor }`, newest page first. The cursor is the pair `(createdAt, id)` (opaque string to clients), ordered by `createdAt desc, id desc`, with index `@@index([chatId, createdAt, id])` — a plain timestamp skips or repeats messages created in the same millisecond.
- `GET /messages/:chatId?around=<messageId>&limit=50` → the page around one message, with cursors both ways. Today web has the whole chat in memory, so tapping the pinned bar or a reply preview always finds the message; with pages it must load the window around the target first.
- Today's web `useMessageHistory`, `PinnedMessageBar` and reply jumps switch to it in the same PR.

### 4.5. Push tokens (A5) — *approved 2026-10-30*

- `POST /devices/push-token { token, platform }`, `DELETE /devices/push-token`. Each token belongs to a `Session` (§4.2, `sessionId`, cascade on delete) and is deleted when the session is revoked or logs out — otherwise a shared or remotely logged-out phone keeps receiving another account's notifications.
- Notification payloads never contain plaintext (E2EE): "New message from <name>", "Incoming call from <name>".
- Messages and ordinary call notifications go through Expo Push. **Background incoming calls (M12) cannot**: Expo Push does not send iOS PushKit VoIP pushes (`apns-push-type: voip`), which CallKit needs. M12 adds direct APNs HTTP/2 with a VoIP key (iOS) and high-priority FCM data messages (Android).

### 4.6. E2EE with several devices: one identity + PIN-encrypted backup (A6, S5, S8) — *approved 2026-10-30*

**Idea.** Every user keeps exactly one RSA-OAEP-3072 identity key pair, as today. The private key is also stored on the server inside a backup that can only be opened with **both** the user's PIN and a server secret. A new device enters the PIN, gets the same private key and reads every chat and the whole history. Chat keys keep today's model — one `ChatKeyEnvelope` per chat, user and key version — with two fixes below (every version reachable, envelopes tied to the recipient's key).

**What changes compared with today**

- A device without the identity no longer generates a new key pair when the server already has one — it restores from the backup. Today `ensureUserEncryptionIdentity` (`e2ee.ts:61-79`) generates and uploads a new key.
- `PUT /users/me/encryption-key` stops overwriting: it accepts a key only when the user has none (first device, or after a reset), and checks that `fingerprint = SHA-256(publicKey)`. Today `UsersService.updateEncryptionKey` overwrites unconditionally. This stops "devices lock each other out" on the server, not only in well-behaved clients.
- Creating the first key always includes setting a PIN, and the public key and the first backup reach the server **in one request** (flow 1). If the public key went first and the user closed the app on the PIN screen, the server would hold a key it refuses to replace and no backup — the account would be stuck until an SMS reset.
- Existing users are asked for a PIN on the device that holds their key.

**Chat key envelopes**

- **Every version is reachable.** `GET /chats/:chatId/key-envelopes` → all of the caller's envelopes for that chat, `[{ keyVersion, wrappedKey, recipientKeyFingerprint }]`; the client caches unwrapped keys per `(chatId, keyVersion)`. `getChatInclude` keeps returning only the newest one in chat lists. Today (`take: 1`) a message whose `keyVersion` is older than the chat's active version cannot be decrypted after a reload or on another device, so restored history and the legacy key in flow 2 would never work.
- **Envelopes are tied to the recipient's key.** `ChatKeyEnvelope` gets `recipientKeyFingerprint` (the recipient's `encryptionKeyFingerprint` when it was wrapped). `POST /chats/:id/encryption/sync` sends, per envelope, the fingerprint the client wrapped for; the API rejects the sync with `409 chat_rekey_required` if it is not that member's current fingerprint (the member changed keys meanwhile — the client reloads the public keys and retries).
- **The client learns that a re-key is needed without failing a send.** A client only sees its own envelopes, so it cannot compare other members' fingerprints itself. Chat responses carry `rekeyRequired: boolean`, computed by the API: true when some member has no envelope for the active version, or that envelope's `recipientKeyFingerprint` is `null` or differs from the member's current fingerprint. Before encrypting, `ensureChatKey` creates the next version when the flag is set. Without this, after one member resets keys (flow 5) the other member keeps encrypting with the old chat key from the cache — today `key_mismatch` fires only on the side that reset.
- **The API enforces it on every encrypted write**, as a backstop for a stale flag: a text message (socket `sendMessage`, REST), an edit (`PATCH /messages/:id`), a voice or a video note under a version where some member has no envelope, or an envelope with a non-null fingerprint that differs from the member's current one, is rejected with `409 chat_rekey_required`. The socket gateway does not swallow this into its generic error: it emits `messageSendFailed { chatId, tempId, code }` to the sender (`code`: `chat_rekey_required` or `send_failed`); on `chat_rekey_required` the client re-keys and resends once. Photos and files (`keyVersion: 0`) are not checked.
- Details settled in A6a: the per-envelope fingerprint in the sync request is optional only for web tabs from the previous deploy — an envelope sent without one is stored as `null` (so it sets `rekeyRequired`), one sent with a stale one is refused with 409. `chatKeyUpdated` also carries `rekeyRequired` for the new version. The sync's `activeKeyVersion` update is conditional on the version it read, so two members re-keying at once get 400 instead of a unique-index error, and the client reloads the chat and retries once. There is no REST endpoint for sending a text message today; the check lives in `MessagesService.createMessage`, so one added later is covered; bulk edits are checked too.
- Migration: `recipientKeyFingerprint` is added as **nullable, with no backfill**. The server cannot tell which public key an old envelope was wrapped for (there is no key-change timestamp on `User`), and a user who opened a new browser has already replaced their key — copying today's fingerprint would mark exactly those broken envelopes as valid. `null` = unknown: chats show `rekeyRequired` and re-key once on the next send from an updated client; the API does not reject `null`, so tabs still running the old web keep sending until they reload.

**Crypto (format version 1)**

All concatenations (‖) are of raw bytes (`Uint8Array`), never of base64 or hex strings; text parts are UTF-8. Every HKDF uses SHA-256, `salt` = 32 zero bytes (RFC 5869 §2.2 default, passed explicitly because WebCrypto requires it) and outputs 32 bytes. Web and phone implementations share test vectors (S5).

| Value | How | Stored |
|---|---|---|
| `pin` | chosen by the user: at least 6 digits; a longer passphrase is allowed and recommended; UTF-8, NFKC-normalised | nowhere |
| `salt` | 16 random bytes, new for every backup (created by the client before `POST /challenge`) | server, public |
| `stretched` | PBKDF2-HMAC-SHA256(`pin`, `salt`, 600 000 iterations) → 32 bytes; WebCrypto on web, the P3 crypto library on phones | nowhere |
| `authKey` | HKDF(`stretched`, info `sn/key-backup/v1/auth`) | sent only to restore |
| `wrapKey` | HKDF(`stretched`, info `sn/key-backup/v1/wrap`) | nowhere |
| `serverShare` | HMAC-SHA256(`KEY_BACKUP_SECRET_V<secretVersion>`, `share/v1/` ‖ `userId` ‖ `salt`) — 9 bytes of text + 36 bytes of UUID text + 16 bytes; computed on demand. Bound to the backup's `salt`, so it changes with every PIN change and reset: a share that leaked earlier (old device, past session) stops helping once a new backup is written | nowhere; given to a client only after a correct PIN or a proof that it holds the identity key |
| `authVerifier` | HMAC-SHA256(`KEY_BACKUP_SECRET_V<secretVersion>`, `verifier/v1/` ‖ `authKey`) — 12 bytes of text + 32 bytes | server |
| `backupKey` | HKDF(`wrapKey` ‖ `serverShare` — 64 bytes, info `sn/key-backup/v1/key`) → AES-GCM-256 | nowhere |
| `ciphertext` | AES-GCM(`backupKey`, 12-byte `iv`, JSON `{ algorithm, privateKeyJwk, publicKeySpki, fingerprint }`, additional data = `userId`) | server |

Why the server secret: a PIN is short. The `KEY_BACKUP_SECRET_V*` secrets live in env, not in the database, so a database dump alone is not enough to test PINs offline against `authVerifier` or `ciphertext` — every guess has to go through the API and its attempt limit.

**Prisma model `UserKeyBackup`** (one per user): `userId` (unique, cascade on user delete), `formatVersion`, `kdf` (`PBKDF2-SHA256`), `kdfIterations`, `salt`, `authVerifier`, `secretVersion`, `iv`, `ciphertext`, `publicKeyFingerprint` (equals `User.encryptionKeyFingerprint`), `failedAttempts`, `lockedUntil`, `createdAt`, `updatedAt`.
**Prisma model `KeyBackupChallenge`**: `id`, `userId` (cascade), `nonceHash`, `salt` (of the backup being created), `pendingPublicKey` (SPKI, only on the first device), `expiresAt` (+5 minutes). Single use: consumed with one conditional `DELETE … WHERE id = ? AND "userId" = ? AND "expiresAt" > now() RETURNING *`; expired rows are cleaned up periodically. PostgreSQL, not Redis: Redis is not part of the stack (`ioredis` is installed but unused), and a table holds across restarts and instances like the attempt counter.
Server secrets: one env var per version — `KEY_BACKUP_SECRET_V1`, `KEY_BACKUP_SECRET_V2`, … (each ≥ 32 random bytes), all loaded at startup. New backups use the highest version; an existing backup uses the version in its `secretVersion`. The API refuses to start when a `secretVersion` used by a stored backup has no variable. A version's variable is removed only after no backup uses it (backups move to the new version when their PIN is changed or reset).

**Endpoints** (`/users/me/key-backup`, all behind `JwtAuthGuard`)

| Route | Does |
|---|---|
| `GET /` | `{ exists, kdf, kdfIterations, salt, publicKeyFingerprint, failedAttempts, lockedUntil }` — public parameters only |
| `POST /challenge` | Proof of possession for creating or replacing a backup: `{ salt }` (the new backup's salt; rejected if it equals the current backup's) → the server computes `serverShare` for that salt, encrypts `nonce ‖ serverShare` (32 + 32 bytes) with the user's public key (RSA-OAEP, SHA-256) and keeps the salt in the challenge → `{ challengeId, encryptedChallenge }`. Valid 5 minutes, single use. Only the holder of the private key can read it. **First device** (the user has no public key): the body carries `{ publicKey, algorithm, fingerprint }`; the server checks `fingerprint = SHA-256(publicKey)`, encrypts the challenge to that key and keeps it as `pendingPublicKey` — nothing is written to `User` yet |
| `PUT /` | Create or replace the backup: `{ challengeId, nonce, kdf, kdfIterations, salt, authKey, iv, ciphertext, publicKeyFingerprint }`. Needs a valid challenge, and `salt` must equal the challenge's salt; the fingerprint must match the user's current key (or the challenge's `pendingPublicKey`). On the first device it sets the user's public key and creates the backup **in one transaction**, and fails if a key appeared in the meantime. Stores `authVerifier`, never `authKey` |
| `POST /restore` | `{ authKey }` → on success `{ serverShare, iv, ciphertext }` and the attempt counter resets; on failure the counter grows (limits below). `authVerifier` is compared with `crypto.timingSafeEqual` |
| `POST /reset` | Forgot the PIN and no device holds the key: `{ verificationToken }` from SMS verification (A3) — must have `purpose = key_backup_reset`, the logged-in user's phone and an unused `jti`, otherwise a stolen session could verify the attacker's own phone and reset the victim's keys → deletes the backup and clears the user's public key, so the device can create a new identity (flow 1). Old history becomes unreadable |

`PUT /users/me/encryption-key` stays for old web clients during the rollout only: it accepts a key when the user has none; new clients never call it.

**Attempt limits** — counted in the database (not the in-memory throttler), so they hold across restarts and API instances: 5 wrong PINs in a row → locked for 1 hour; 10 wrong PINs in a row → the backup stays locked until a reset. Each attempt is reserved before the PIN is checked, by one conditional `UPDATE … SET "failedAttempts" = "failedAttempts" + 1 WHERE <not locked> RETURNING …` (which also sets `lockedUntil` when it reaches 5 or 10); a correct PIN then resets the counter. Parallel requests therefore cannot get past the limit. The PIN screen shows how many attempts are left. The usual IP throttling applies to `/restore` on top.

**Client flows**

1. **First device** (the server has no public key): generate the identity in memory → **create a PIN** (mandatory) → new salt → `POST /challenge` with the public key and the salt → derive keys → `PUT /` (public key and backup land together) → only then store the identity locally.
2. **New device** (the server has a key; the device has none or a different one): `GET /` → PIN screen → `POST /restore` → decrypt → store locally (web: `localStorage`, same `social-network:e2ee:identity:v1:<userId>` format; phones: SecureStore, see P5). A different key the device had before is kept as a *legacy* key and tried for older envelopes, so messages that device could already read stay readable.
3. **Existing users without a backup** (migration): the device whose key matches the server asks for a PIN after every login until one is set. Other devices show "Open the app where you used it before and set a PIN there — or reset keys (history will be lost)".
4. **Change PIN**: any device holding the identity → new salt → `POST /challenge` with the salt → `PUT /`. The old PIN is not needed — holding the key is the proof. This also covers "forgot the PIN but still logged in somewhere".
5. **Forgot PIN, no device holds the key**: SMS verification (`purpose = key_backup_reset`) → `POST /reset` → flow 1 with a new identity. Chats re-key on whichever member writes first: the stale `recipientKeyFingerprint` sets `rekeyRequired` (and the API's `409 chat_rekey_required` catches a stale cache), so `ensureChatKey` creates a new chat key version for both sides.

**What it protects and what it does not**

- A stolen session or token alone cannot read the backup (needs the PIN), replace it (needs the private key) or reset it (needs SMS).
- A database leak alone does not allow offline PIN guessing (needs the `KEY_BACKUP_SECRET_V*` in use, or the current backup's `serverShare`). Someone who once received a `serverShare` — an old device, a past session — cannot use it against the backup written after the next PIN change or reset.
- Someone with full server access (database **and** env) can guess a 6-digit PIN offline in minutes. Against the operator, protection is only as strong as the PIN — weaker than Signal or WhatsApp, which keep the equivalent secret in secure hardware. The UI recommends a longer passphrase; the upgrade path is moving the `KEY_BACKUP_SECRET_V*` secrets into a KMS/HSM and switching the KDF to Argon2id (`kdf` and `formatVersion` allow it without breaking old backups).
- `authKey`, `serverShare`, `nonce`, `ciphertext` and PINs are never logged (rule from `apps/web/src/lib/CLAUDE.md`).

**Approved 2026-10-30:** PIN of at least 6 digits, a longer passphrase allowed and recommended; 5 wrong PINs → locked for 1 hour, 10 → locked until an SMS reset; existing users without a backup are asked for a PIN after every login until they set one (not a dismissible banner); a reset loses the old history; the envelope endpoint and `409 chat_rekey_required` on send.

## 5. Relay: tasks, dependencies, batches

Estimates are rough and get refined when a task is picked up. Every app task (M*) is done when it works on Android, iOS **and** web, in both the phone and the desktop layout where the screen has one.

### Handoff protocol

1. Before starting: `git pull`, read §7 (open questions) and the task table; pick a task whose dependencies are ✅. Tasks marked **[independent]** can be taken out of order.
2. **One row = one PR** on its own branch `<type>/<short-description>`. A row marked *same PR as X* goes into X's PR. Mention the row ID in the PR body ("Plan: mobile-app A6a").
3. In the same PR: mark the row ✅ here and add a line to §8 Log — done / next / blocked / questions. 2–4 lines.
4. Stopping mid-task: push a draft PR in a compiling state with a clear "stopped at" note.

### PR rules

- **A PR is at most about one day of work (~8 h) and leaves `main` working**: today's web, CI and existing data keep working after every merge. A row that turns out bigger is split here into lettered rows (A6a, A6b, …) before its second PR is opened.
- **Rows without code get no PR**: decisions, spikes (P3–P5 run on throwaway branches), accounts (P6), store listings (R1) and the W3 comparison. Their result goes into §8 Log in the next PR; W3's fixes are small PRs of their own.
- **A dependency on a split task** (e.g. `A6`) means all its parts; a dependency on one part names it (`A6a`).
- **Contract changes land together with their client.** When the API changes a response or starts requiring something, today's web switches in the same PR (A3b, A4a, A6a) — never "API now, web later".
- **Migrations are additive.** New tables, nullable columns, new indexes; a column becomes required or an old one is dropped only in a later PR, after nothing reads it. The web running from the previous deploy keeps working against the new schema (A2, A4a, A6a, A6b, A9).

### Review tiers

How much review a PR needs depends on what it can break. Every PR still passes CI and gets one human approval; agents never merge or turn on auto-merge.

| Tier | What | Tasks | Review before merge |
|---|---|---|---|
| 1 — one-way doors | Crypto, auth, sessions, key backup, production switch | A1, A2, A3a, A3b, A6a, A6b, A6c, S5a, S5b, S8a, S8b, W4 | `code-review-and-quality` and `project-security-review` by two separate agents (or one agent + one human), test vectors for crypto, a migration run against a copy of real data; no fast track |
| 2 — core logic, data | State and sync logic, migrations of existing data, push, calls | A4a, A4b, A5, A7, A9, S2, S3, S4, S6, S7, M3b, M10, M11a, M11b, W5 | `code-review-and-quality`; behaviour matches today's web; unit tests for the edge cases; `project-security-review` where the root `CLAUDE.md` table asks for it |
| 3 — UI | Screens and their platform variants | S9, M1 (with C1, same PR), M3a, M4, M5a, M5b, M6, M7, M8, M9, W1, W2 | `code-review-and-quality`; screenshots or a recording in both layouts; semantic roles on web (`role="button"` etc.) |
| 4 — fast track | Renames, config, docs, generated code | A0, A8, M0, M2, S1, R2, D1, D2 | one approval once CI is green |

Spikes and decisions (P*, W3, R1) have no PR. M12a/b are v2 and get a tier when they are scheduled.
- Count: about **45 PRs in the MVP** — Phase 1: 14, Phase 2: 10, Phase 3: 9, Phase 4: 3, Phase 5: 3 (+ 2 in v2), Phase 6: 4 (+ W3 fixes), Phase 7: 1, Docs: 1.

### Phase 0 — Decisions, spikes, accounts

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| P1 ✅ | Decide Q1 → one identity per user + PIN-encrypted backup (2026-10-28); design in §4.6 | this plan | — | — | — |
| P2 ✅ | Decide Q2 → one Expo app for iOS, Android and web (2026-10-28) | this plan | — | — | — |
| P3 ✅ | **[independent]** Spike: WebCrypto in React Native (e.g. `react-native-quick-crypto`). Pass when a payload encrypted in the browser decrypts on the emulator and back, with RSA-OAEP-3072 envelopes and AES-GCM-256 payloads. Also check PBKDF2-SHA256, HKDF and HMAC for §4.6 and measure 600 000 PBKDF2 iterations on the emulator and a real phone (target ≤ 1 s) | throwaway branch in `apps/client` | `apps/web/src/lib/e2ee.ts` | — | 4–6 |
| P4 ✅ | **[independent]** Spike: NativeWind on Expo 58 — port the web auth card **and** one responsive layout (`hidden md:block` sidebar + content); compare screenshots at 375px and 1280px against Next.js on the Android emulator and in the browser; check that `expo export -p web` builds. Web uses Tailwind v4; stable NativeWind v4 is built on Tailwind v3.4 and NativeWind v5 (Tailwind v4) may still be a preview — try v5 first, fall back to v4 + Tailwind 3.4 in the app only, and list the class differences. Measure how long the port really takes (no style cascade from `View` to `Text`, every `div`/`button`/`input` rewritten) and correct the M3–M8 estimates | throwaway branch in `apps/mobile` | `apps/web/src/components/auth/*`, `app/(main)/home/page.tsx` | — | 4–6 |
| P5 ✅ | Spike: confirm the default native key store — a random AES-256 wrapping key in `expo-secure-store` and the wrapped identity (JWK) in a file (`expo-file-system`). The RSA-3072 private JWK is ~2.4 KB, above the 2 KB SecureStore values are meant for, so storing it directly is not the default | throwaway | — | P3 | 1–2 |
| P6 | **[independent]** Accounts: Expo (EAS), Apple Developer Program ($99/yr), Google Play Console ($25 once), Firebase project (FCM) + APNs key; at least one real iPhone for testing | — | — | — | — |

### Phase 1 — API

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| A0 ✅ | **[independent]** Regenerate the committed Prisma client (stale: generated by Prisma 7.3.0, installed 7.10.1, missing `@@unique([chatId, messageId, forUserId])` on `PinnedMessage`), and remove the "never commit `apps/api/src/generated/`" rule from `.claude/skills/commit/SKILL.md` — the client stays committed (§7 Decided 11) | `apps/api/src/generated/prisma`, `.claude/skills/commit/SKILL.md` | `pnpm exec prisma generate` | — | 0.5 |
| A1 ✅ | Tokens in body and no cookies for native clients, refresh via body, explicit token before cookie (§4.1) | `apps/api/src/auth/{auth.controller,auth-tokens.service,jwt.strategy,socket-auth.service}.ts`, `apps/api/src/auth/dto/refresh.dto.ts` | current cookie flow | §4.1 approved | 3–4 |
| A2 ✅ | Server-side sessions with rotation and revocation (§4.2) + migration; also require `JWT_REFRESH_SECRET` (no fallback to `JWT_SECRET`) and a `typ` claim on access / refresh tokens (found in A1's security review) | `apps/api/prisma/schema.prisma`, `apps/api/src/auth/*` | `ChatKeyEnvelope` model/migration | A0, A1 | 6–8 |
| A3a | Phone verification, API side (§4.3): `phone-verify` returns the `purpose` / `phone` / `jti` token, `DevPhoneVerificationService` + `PHONE_VERIFICATION_PROVIDER` (+ `.env.example`, `ci.yml`, e2e helpers). `register` accepts the token but does not require it yet, so today's web keeps working | `apps/api/src/auth/*`, `apps/api/.env.example`, `.github/workflows/ci.yml` | `phone-verification.service.ts` | §4.3 approved | 3–4 |
| A3b | Register requires the token; today's web register flow calls `phone-start` / `phone-verify`; Playwright and API e2e register through the dev provider | `apps/api/src/auth/*`, `apps/web/src/app/auth/register`, `apps/web/src/components/auth/*`, `tests/` | multi-step register screens | A3a | 2–3 |
| A4a ✅ | Cursor pagination of message history (§4.4): `(createdAt, id)` cursor + index; today's web loads older pages on scroll | `apps/api/src/messages/*`, `apps/api/prisma/`, `apps/web/src/hooks/useMessageHistory.ts` | — | §4.4 approved | 4–5 |
| A4b | `around=<messageId>`; today's web jumps to pinned messages and reply targets outside the loaded pages | `apps/api/src/messages/*`, `components/chat/PinnedMessageBar.tsx`, reply preview | — | A4a | 2–3 |
| A5 | Push tokens bound to sessions + sending through Expo Push on `newMessage` / `call:incoming` (§4.5) | new `apps/api/src/notifications/`, `realtime/` | `RealtimeService.emit*` | §4.5 approved, A2, P6 | 6–8 |
| A6a ✅ | Chat key envelopes (§4.6): `GET /chats/:chatId/key-envelopes`, nullable `recipientKeyFingerprint` on `ChatKeyEnvelope` (no backfill), fingerprints checked on sync, `rekeyRequired` in chat responses, `409 chat_rekey_required` on every encrypted write, `messageSendFailed` socket event; today's web loads older key versions from the endpoint, re-keys on `rekeyRequired` and resends once on `chat_rekey_required`. Fixes the existing "old messages unreadable after a reload" bug | `apps/api/prisma/`, `apps/api/src/{chats,messages,voice-messages,video-messages}/*` (incl. `messages.gateway.ts`), `apps/web/src/lib/e2ee.ts`, `apps/web/src/hooks/useMessageMutations.ts` | `ChatsService.syncChatEncryption` | A0, §4.6 approved | 6–8 |
| A6b | Key backup, server side (§4.6): `UserKeyBackup` + `KeyBackupChallenge` models + migration, `/users/me/key-backup` endpoints incl. `/reset` (atomic first key + backup, `timingSafeEqual`, atomic attempt counter), `KEY_BACKUP_SECRET_V1` + the versioned-secret loader (+ `.env.example`, `apps/api/CLAUDE.md`); unit + e2e tests; `project-security-review` | `apps/api/prisma/`, `apps/api/src/users/*`, `apps/api/.env.example` | `ChatsService.syncChatEncryption` (validation + transaction) | A0, A3a, §4.6 approved | 8–10 |
| A6c | `PUT /users/me/encryption-key` refuses to overwrite an existing key and checks the fingerprint. **Merge only after S8b is in production** — before that, today's web in a new browser has no way to restore and would be locked out of encryption | `apps/api/src/users/*` | — | S8b in production | 1 |
| A7 | TURN server (coturn) + ICE servers delivered to clients via env/endpoint | `docker/`, `apps/api/src/calls/*` | — | — | 4–6 |
| A8 ✅ | Move country detection to the API (`GET /location/country`); today's web switches to it | `apps/api`, `apps/web/src/app/api/location/country`, `apps/web/src/lib/phone/detectCountry.ts` | the Next.js route handler | — | 1–2 |
| A9 ✅ | **[independent]** Store upload paths relative to the API (`/uploads/...`) instead of absolute `APP_URL` URLs (§3.7); data migration rewrites existing `avatarUrl` / `voiceUrl` / `videoUrl` / `mediaUrl`; today's web resolves them against `NEXT_PUBLIC_API_URL` | `apps/api/src/{users,voice-messages,video-messages,media-messages}/*-storage.service.ts`, `apps/api/prisma/`, `apps/web` (one `resolveUploadUrl` helper) | — | — | 2–4 |

### Phase 2 — Shared core package (today's web keeps working after every task)

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| S1 ✅ | Create `@repo/client-core`: `package.json` with `exports` (not tsconfig path aliases), tsconfig, ESLint, Vitest; check that both Next.js and Metro (native + web) resolve it | `packages/client-core/*` | `packages/types` — but **not** its path-alias resolution | P4 | 2–3 |
| S2 | Move `types/chat.ts` and the pure utilities (+ their tests); today's web imports them from the package | see §2 | — | S1 | 2–3 |
| S3 | Move the Redux slices + a store factory. *Same PR as S2* | `apps/web/src/store/*` | — | S1 | 2–3 |
| S4 | API client factory: auth adapter (cookies / Bearer + token store with refresh) and upload adapter (§3.4) | `apps/web/src/lib/api.ts` | — | S1, A1 | 4–6 |
| S5a ✅ | E2EE core with adapters (key store, crypto provider), no behaviour change: `e2ee.ts` (with A6a's envelope logic) and `audioCrypto.ts` move to the package; media crypto on `Uint8Array`. The web adapter keeps the current `localStorage` key format. Text and media keep their separate wire formats (§3.9) — tests decrypt fixtures made by today's code | `apps/web/src/lib/{e2ee,audioCrypto}.ts`, `packages/client-core` | — | S1, P3, P5, A6a | 6–8 |
| S5b | Key-backup crypto and flows from §4.6 in the package (create, restore, change, reset, legacy key) with shared test vectors; no new identity when the server already has a key | `packages/client-core` | §4.6 crypto table | S5a, A6b | 5–7 |
| S6 | Extract chat list / presence / key-sync logic from `home/page.tsx` into hooks (`useChatList`, `usePresence`) and move them with the chat hooks into the package | `apps/web/src/app/(main)/home/page.tsx`, `apps/web/src/hooks/*` | — | S2, S3, S4, S5a | 6–8 |
| S7 | Call signaling state machine out of `CallProvider.tsx` into the package (browser WebRTC / `react-native-webrtc` adapters) | `apps/web/src/components/call/CallProvider.tsx` | — | S1 | 6–8 |
| S8a | PIN screens in today's Next.js web, creating backups (§4.6 flows 1, 3, 4): PIN with the first key, migration prompt for existing users, change PIN in settings. Ship early — every week it is in production is more users with a backup | `apps/web/src/components/{auth,settings}/*`, `components/auth/AuthProvider.tsx` | multi-step register screens | S5b, A6b | 4–5 |
| S8b | PIN screens in today's Next.js web, using backups (§4.6 flows 2, 5): restore in a new browser, reset keys via SMS in settings. **Must reach production before the phone apps do** and before A6c | `apps/web/src/components/{auth,settings}/*`, `components/auth/AuthProvider.tsx` | S8a screens | S8a, A3b | 4–5 |
| S9 ✅ | **[independent]** Today's web records MP4 where the browser can (`audio/mp4`, `video/mp4;codecs=avc1,mp4a.40.2`) and WebM only as a fallback (§3.8); players show "can't play on this device" instead of failing silently | `apps/web/src/hooks/{useVoiceRecorder,useVideoRecorder}.ts` | — | — | 2–3 |

### Phase 3 — App MVP: text chats (phone and desktop layouts, all three platforms)

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| M0 ✅ | **[independent]** Rename `apps/mobile` to `apps/client` (Q7): workspace and Nx project name, `scripts/ci-changes.sh`, `.github/labeler.yml`, `.github/workflows/ci.yml`, root scripts (`pnpm mobile*`), CLAUDE.md tables and links, `scripts/sync-agent-context.sh` symlinks, this plan | `apps/mobile` → `apps/client`, configs above | — | — | 1–2 |
| M1 | App shell: expo-router, NativeWind theme from web (colors, radii, breakpoints, Geist, Lucide), Redux provider, API URL from env, auth guard for protected routes. Bring in P4's setup (NativeWind 5 RC, `react-native-css`, Tailwind 4.1, `react-native-web`) with its five fixes: `lightningcss` 1.30.1 for `@expo/metro-config` and `react-native-css` in `pnpm-workspace.yaml`; `:root { font-size: 16px }`; the Tailwind palette as hex (alpha colours draw nothing on Android); `Icon.tsx` / `Icon.web.tsx` for lucide; no keyframe blob animation on phones; import icons one by one (all of lucide is 3 MB). Rule from here on: every pressable gets a semantic `role` (`button`, `link`, …) — on web `Pressable` renders a `div` otherwise, and the Playwright tests (`getByRole('button')`) would not find it in W2 | `apps/mobile/*` | `apps/web/src/app/layout.tsx`, `apps/web/src/proxy.ts`, the P4 spike branch | M0, P4, S1 | 7–10 |
| C1 | CI for the app: type-check, lint, unit tests and `expo export -p web` on every PR that touches `apps/mobile` or `packages/client-core`. *Same PR as M1* | `.github/workflows/ci.yml`, `scripts/ci-changes.sh`, root `CLAUDE.md` CI table | the existing `mobile` job | M1 | 2–3 |
| M2 | EAS / dev build setup: app name, icons, bundle ids, `eas.json` profiles. From P3: the app needs a dev build (`expo-dev-client`; `react-native-quick-crypto` 1.1.9 + `react-native-nitro-modules` + `react-native-quick-base64` and its config plugin), so Expo Go no longer runs it. Local Android builds on Windows hit MAX_PATH in CMake: build from a short path with the P3 Gradle init script that moves `.cxx` dirs, or use EAS / Linux / macOS (CI is Linux). The first iOS dev build runs the P3 crypto harness once | `apps/client/app.json`, `eas.json` | — | M1, P6 | 3–4 |
| M3a | Auth screens: phone → code → password → profile; tokens in the native token store | `apps/mobile/app/(auth)/*` | `apps/web/src/app/auth/*`, `components/auth/*` | M1, A1, A3b, A8, S4 | 5–6 |
| M3b | PIN screens: create / restore (§4.6 flows 1–2) | `apps/mobile/app/(auth)/*` | S8 screens | M3a, S5b, S8b | 4–5 |
| M4 | Main layout + chat list: sidebar from `md`, stack below it; search, new direct chat, presence, unread counts | `apps/mobile/app/(main)/*` | `apps/web/src/app/(main)/home/page.tsx`, `components/home/*`, `useSidebarCollapse.ts` | M3a, S6 | 8–10 |
| M5a | Chat screen: E2EE text, paginated history, optimistic send, read state | `apps/mobile/app/(main)/chat/*` | `apps/web/src/components/chat/*` | M4, M3b, S5a, A4a, A6a | 6–8 |
| M5b | Chat actions: replies, edit/delete, reactions, pins (jump to old pins / replies via `around`), long-press menu, swipe-to-reply. Gesture wrappers on the message bubble are native-only (`.native.tsx`): on web a long-press `Pressable` blocks selecting text with the mouse | `apps/mobile/app/(main)/chat/*` | `apps/web/src/components/chat/*` | M5a, A4b | 6–8 |
| M6 | Settings screens, including change PIN and reset keys | `apps/mobile/app/(main)/settings/*` | `apps/web/src/app/(main)/settings/page.tsx`, `components/settings/*`, S8 screens | M4, M3b | 4–6 |

### Phase 4 — Media

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| M7 | Voice notes: record AAC/MP4, encrypt, upload, play (`expo-audio` on phones, `MediaRecorder` in the `.web.ts` variant); WebM notes on iOS show "can't play on this device" (§3.8) | `apps/client` | `useVoiceRecorder.ts`, `VoiceMessageBubble.tsx` | M5a, S5a, S9, A9 | 6–8 |
| M8 | Round video notes: record H.264/MP4, encrypt, upload, play (`expo-camera`, `expo-video`; browser code in `.web.ts`); same WebM rule as M7 | `apps/client` | `useVideoRecorder.ts`, `VideoRecorderOverlay.tsx` | M5a, S5a, S9, A9 | 8–10 |
| M9 | Photos and files: pick, upload, view | `apps/client` | `sendMediaFile`, `MessageBubble.tsx` | M5a, A9 | 4–6 |

### Phase 5 — Push and calls (M12 in v2)

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| M10 | Push notifications on phones: permission, token registration, open the chat from a notification | `apps/client` | — | A5, M5a | 4–6 |
| M11a | Audio calls in the foreground: signaling, `react-native-webrtc` on phones, browser WebRTC on web; call screen copied from web | `apps/client` | `CallProvider.tsx`, `LiquidGlassBackground.tsx` (web) | S7, A7, M2 | 6–8 |
| M11b | Video calls: camera, switching cameras, video layout | `apps/client` | `VideoCallModal.tsx` | M11a | 5–7 |
| M12a | **v2 — not in the MVP (Q3).** VoIP push sender in the API: direct APNs HTTP/2 PushKit pushes with a VoIP key (Expo Push cannot send them) and high-priority FCM data messages, for `call:incoming` only | `apps/api/src/notifications/` | A5 sender | A5, P6 | 5–7 |
| M12b | **v2 — not in the MVP (Q3).** Incoming calls while the phone app is in the background: CallKit (iOS) / ConnectionService (Android); every VoIP push must report a call at once, or iOS kills the app | `apps/client` | — | M11a, M12a | 8–12 |

### Phase 6 — Web switch (after M1–M11 reach parity)

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| W1 | Desktop interactions in `.web.tsx` variants: hover states, right-click context menu, keyboard (Enter to send, Esc), text selection, drag-and-drop upload, resizable sidebar | `apps/client` | `react-contexify` usage, `useSidebarCollapse.ts`, `useEmojiPicker.ts` | M5 | 6–8 |
| W2 | Deploy the Expo web build to staging; Playwright e2e against it (port `tests/auth.e2e.spec.ts`, `tests/settings.e2e.spec.ts`) | `docker/`, `tests/`, `playwright.config.ts` | `docker/web.Dockerfile` | M6, C1, Q5 | 4–6 |
| W3 | Side-by-side comparison with Next.js at 375, 768, 1024 and 1440px for every screen and flow; long-chat scroll performance; fix the gaps → **decision gate**: switch or keep Next.js | — | — | W1, W2 | 4–8 |
| W4 | Switch production web: serve the Expo web build on the **same origin** (keeps E2EE keys in `localStorage`), redirect old routes (`/auth/login`, `/auth/register`, `/home`, `/settings`), replace `docker/web.Dockerfile`, update CI jobs and docs | `docker/`, `.github/workflows/ci.yml`, `scripts/ci-changes.sh`, `CLAUDE.md` files | — | W3 = switch | 4–6 |
| W5 | Remove `apps/web` and its CI/Docker leftovers after a stable period | `apps/web`, configs | — | W4 | 2–3 |

### Phase 7 — Store release

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| R1 | Store listings, privacy policy, screenshots | — | — | P6 | — |
| R2 | TestFlight and Google Play internal testing via EAS Submit | `apps/client/eas.json` | — | M2, M5b | 2–4 |

### Docs (alongside)

| # | Task | Files | Pattern | Depends on | ~h |
|---|---|---|---|---|---|
| D1 ✅ | **[independent]** Replace the generated `MASTER.md` with the real web style (tokens, components, both layouts); drop `pages/feed.md` | `design-system/socialnetwork/*` | web components | — | 2–3 |
| D2 | Keep `CLAUDE.md` files current as tasks land (`apps/client`, `packages`, `auth`, `messages`, new `notifications`, CI table) | — | — | every task | — |

## 6. Risks

1. **E2EE breaks with two devices until §4.6 ships.** Today every device overwrites the user's public key on login (`apps/web/src/lib/e2ee.ts:68-79`) and re-keys a chat when it cannot unwrap the current key (`e2ee.ts:212-224`), so web and phone of the same user would lock each other out. Fix decided (Q1, §4.6); no chat work in the app (M5a onward) before A6a, A6b, S5 and S8 are done. A6c waits for S8b in production and does not block the app.
2. **PIN strength against the server operator.** With database and env access, a 6-digit PIN can be guessed offline (§4.6). Mitigations: recommend a passphrase in the UI; later KMS/HSM for the `KEY_BACKUP_SECRET_V*` secrets and Argon2id.
3. **Users whose keys already diverged across browsers** may have history that no single key can read. The legacy-key rule in §4.6 flow 2 keeps what each browser could read; the rest cannot be recovered.
4. **Crypto compatibility across platforms.** Algorithms and key formats must match exactly — spike P3 before S5. Changing formats is a breaking change for every existing chat (`lib/CLAUDE.md`).
5. **Expo web on desktop is weaker than a web-first app** out of the box: hover, context menus, text selection, keyboard and long-list performance need work (W1, W3). The W3 gate decides; the exit is keeping Next.js.
6. **Losing web users' E2EE keys on the switch** if the Expo web build moves to another origin or the `localStorage` key format changes → same origin and same key format (decision §3.5, tasks S5, W4).
7. **Every screen is tested on three platforms and two layouts** — slower per task than a phone-only app; C1 keeps at least the web build green automatically.
8. **iOS without a Mac:** no simulator on Windows → EAS cloud builds + a real iPhone + Apple Developer account (P6).
9. **Calls on mobile networks need TURN** (A7); background incoming calls (M12) are the largest native effort — moved to v2 (Q3).
10. **Glass effects on Android are expensive** — keep a solid translucent fallback. The dev-server emulator has no GPU (`swiftshader`), so it is slower than real devices.
11. **Shared package resolution:** Next.js and Metro (native and web) must all resolve `@repo/client-core` through `package.json` `exports`. `@repo/types` resolves through tsconfig aliases and carries class-validator decorators — the app imports its DTOs with `import type` only.
12. **Android emulator acceleration on the Windows dev server uses the AEHD driver, whose support ends 2026-12-31** → switch to WHPX (Windows Hypervisor Platform, needs a reboot) before then.
13. **Old chat key versions are already unreadable after a reload** (`take: 1` in `getChatInclude`, in-memory `chatKeyCache`). Any chat that was re-keyed loses its older messages today; A6a fixes it for everyone, not only for new devices.
14. **Old WebM voice and video notes never play on iOS.** They are end-to-end encrypted, so the server cannot convert them; S9 stops producing new ones where the browser allows.
15. **UI port estimates**: P4 measured ×1.3 for UI-heavy tasks (M3a, M3b, M4, M6) and ×1.15 for logic-heavy ones (M5a, M5b, M7, M8) — but only if M1 ships P4's fixes first; otherwise each screen hits them again (×1.5–2). NativeWind 5 is still a release candidate, tested upstream on Expo 57 only — pin exact versions.

## 7. Decisions and open questions

Decided:

1. React Native (Expo) app for iOS and Android → **yes** (2026-10-28).
2. Design = the current web UI, no separate design → **yes** (2026-10-28).
3. Development: Android emulator on the dev server (`Pixel_7_API_36`, Android 16) running Expo Go → **set up** (2026-10-28); iOS through EAS + a real device.
4. **Q2 → one Expo app for iOS, Android and web**; screens built with both the phone and the desktop layout from the start; the Next.js app stays in production until the W3 comparison, then switches (W4) or stays if Expo web is worse → **yes** (2026-10-28). Reasons: 2–3 active developers; web components are ~9.8k of ~15k lines, so a second UI would double the biggest part; Next.js is used as an SPA (8 files import `next/*`, one route handler, no SSR or server actions).
5. **Q1 → one identity key pair per user + PIN-encrypted backup on the server** (design §4.6) → **yes** (2026-10-28). Every device reads the whole history; the server stops accepting a second public key. Rejected: one key pair per device (Signal-style) — stronger, but a much larger change in the API and all clients, and a new device sees old history only if another device is online to re-wrap the keys.

6. **Scope = MVP** → **yes** (2026-10-30). Everything in §5 except M12a/b, which move to v2.
7. **Q6 → contracts §4.1–4.6 approved as written** (2026-10-30), including SMS verification on every register (each one costs a Twilio SMS; without it there is no key reset) and the §4.6 PIN rules, attempt limits and migration prompt.
8. **Q3 → foreground calls (M11a/b) in the MVP, background incoming calls (M12a/b) in v2** (2026-10-30). Without M11 the app is behind today's web and the W3 switch is impossible; M12 needs its own APNs VoIP infrastructure. Rejected: all calls in v2 (review of PR #206).
9. **Q4 → minimum OS versions = the Expo SDK 58 minimums; no dark mode in the MVP** (2026-10-30) — today's web has none and the app copies it.
10. **Q7 → rename `apps/mobile` to `apps/client`** before M1 (task M0, 2026-10-30).
11. **A0 → the generated Prisma client stays committed**, as the root `CLAUDE.md` says (2026-10-30); A0 removes the opposite rule from `.claude/skills/commit/SKILL.md`.
12. **§4.6 refinements from the second review of PR #206** (2026-10-30): chat responses carry `rekeyRequired`; the sync request states the fingerprint each envelope was wrapped for; `409 chat_rekey_required` covers socket sends, edits, voice and video notes; the gateway reports it as `messageSendFailed`. `recipientKeyFingerprint` stays `null` for old envelopes instead of copying today's fingerprint (the review suggested the backfill): the copy would mark envelopes wrapped for a replaced key as valid. Rejected: exposing other members' envelope fingerprints to the client — the server already has them, and one flag is less to keep in sync.
13. **§4.6: `serverShare` is bound to the backup's salt** (2026-10-31, review of PR #206): `HMAC(secret, "share/v1/" ‖ userId ‖ salt)` instead of `HMAC(secret, "share/v1/<userId>")`. The old form never changed for a user, so anyone who once received it (old device, past session) plus a later database leak could guess the **new** PIN offline. The client sends the new salt with `POST /challenge`. Server secrets are one env var per version (`KEY_BACKUP_SECRET_V1`, …). Fixed now because format version 1 is frozen once A6b / S5b ship.

Open:

1. **Q5. Staging environment** with a domain and HTTPS — where and who? Needed before Phase 3, not only for W2: iOS refuses plain HTTP, so the app cannot be tested on a real iPhone (M2, M3a onward) without it. — *to decide, blocks real-device testing and W2*
2. **P6 accounts** — someone has to buy and set up Apple Developer ($99/yr; verification can take days), Google Play ($25), Expo, Firebase. — *to do, blocks M2*

## 8. Log

Newest first. Date — who — task: done / next / blocked.

- 2026-11-02 — Vitalii + Claude — S5a ✅: E2EE core in `packages/client-core/src/e2ee` — `createChatEncryption({ crypto, keyStore, api })` (identity, chat keys and envelopes from A6a, text crypto, all caches per instance), `encryptMediaBytes` / `decryptMediaBytes` / `sniffMediaMime` on `Uint8Array`, `createWebStorageKeyStore` (same `localStorage` key and JSON); adapters `CryptoProvider` (`subtle` + `getRandomValues`, no global install) and the P5-shaped `IdentityKeyStore`. Web keeps `@/lib/e2ee` / `@/lib/audioCrypto` as thin wiring (`lib/webCrypto.ts`); no behaviour change. Test vectors made by the old web code (`__fixtures__/web-v1.json`): identity, two key versions, texts, MP4/WebM notes, checked both ways against a plain-WebCrypto reference. Checked in the browser: messages and a voice note written by the old code (incl. an older key version) decrypt and play; new text and voice note round-trip. Reviews: code review (no behaviour change; added cache/identity tests), security review (no exploitable issue). Next: S5b. For S5b (from the reviews): the identity cache is keyed by `userId` only and never invalidated — restore / PIN change / reset must clear it (add a core method) and the `legacy` slot needs its own entry; a key store must reject, not return `null`, on a read error (today `null` creates and uploads a new identity), and web `getIdentity` throws on a corrupt record — decide whether that means "no identity"; name the web `legacy` key. Blocked: —.
- 2026-11-01 — Vitalii + Claude — A6a ✅: `GET /chats/:chatId/key-envelopes`; nullable `ChatKeyEnvelope.recipientKeyFingerprint` (migration `20261101022034_chat_key_envelope_recipient_fingerprint`, no backfill); sync states and checks fingerprints; `rekeyRequired` in chat responses and `chatKeyUpdated`; `409 chat_rekey_required` on send, edit, bulk edit, voice and video notes; gateway emits `messageSendFailed`. Web loads older key versions from the endpoint (old messages readable after a reload), re-keys on `rekeyRequired` and resends once on 409. Details in §4.6. Next: A6b, S5a (needs S1, P3, P5). Blocked: —.
- 2026-11-01 — Vitalii + Claude — A2 ✅: `Session` model (additive migration `20261101022251_add_sessions`), refresh rotation with compare-and-swap and reuse detection (reuse revokes the session), logout revokes the session (body token or web cookie), `GET /auth/sessions` and `DELETE /auth/sessions/:id` (written into §4.2), `sid` + `typ` claims checked on both token kinds, `JWT_REFRESH_SECRET` required and different from `JWT_SECRET`. Pre-deploy refresh tokens are exchanged once for a session. Web refreshes one tab at a time (Web Locks). Next: A5 (push tokens need `sessionId`, now on `@CurrentUser()`), S4 must single-flight refresh. Blocked: —.
- 2026-11-01 — Vitalii + Claude — A4a ✅: `GET /messages/:chatId?before=&limit=` returns `{ items, nextCursor }` (newest first, `limit` 1–100, default 50) with an opaque base64url `(createdAt, id)` cursor and the additive index `Message(chatId, createdAt, id)`; the old `(chatId, createdAt)` index is now redundant and can be dropped in a later PR. Today's web loads the newest page, loads older pages when scrolled near the top (keeps the scroll anchor), opens a chat at the bottom, and decrypts reply previews and pinned previews whose targets are not loaded yet (reply previews now carry the encrypted fields). DB-backed API e2e covers ties on `createdAt`, the last page and non-members. Security review (no HIGH): photo/file replies now must target a message of the same chat, as text replies already did. Next: A4b (`around`, jumps to unloaded pins/replies). Blocked: —.
- 2026-10-31 — Vitalii + Claude — A8 ✅: country detection moved from the Next.js route handler to the API (`GET /location/country`, new `location` module, same caching and fallbacks, plus the connection address when there are no proxy headers); web calls it through `api.getDetectedCountry`; the route handler is removed. Next: —. Blocked: —.
- 2026-10-31 — Vitalii + Claude — S9 ✅: web records voice as AAC in MP4 and round video as H.264 + AAC in MP4 where `MediaRecorder` supports it (`lib/recordingFormat.ts`), WebM / Ogg only as a fallback; upload filename matches the container (`voice.m4a`, `video.mp4`); voice and video bubbles show "can't play on this device" (`canPlayType` pre-check + media `error` event). No API or encryption change. Tested in Chromium 152 only — Safari / iPhone playback still to check. Next: M7 / M8 rely on this. Blocked: —.
- 2026-11-01 — Vitalii + Claude — Review checkpoint 27fb5d2 (main since the plan merge 9f93b35: A0, A1, M0, A9). Five reviewers (PR junctions, security, E2EE, contracts / web parity, tests / performance), each finding checked by a separate skeptic: 4 confirmed, 7 refuted. Required, fixed in this PR: a rejected socket handshake never reached the client as `connect_error` 401, which §4.1 promises native clients (auth ran in `handleConnection` and just disconnected); now a `server.use` middleware. Minor, fixed here: `apps/client/AGENTS.md` did not mention `X-Client: mobile`. Minor, fixed in #220: README still listed `pnpm mobile*` and the old layout. Minor, reported: tabs on the pre-A9 web load `/uploads` from the web origin (deploy API and web together; a Next.js `/uploads` rewrite would cover open tabs). Next: A2, A6a (running), A3a after A2. Blocked: approvals of #213–#218; A7 contract.
- 2026-10-31 — Vitalii + Claude — S1 ✅: `@repo/client-core` created (`exports` → `src/index.ts`, `moduleResolution: Bundler`, ESLint, Vitest); resolved by Vitest in web, `next build` (Turbopack, `transpilePackages`) and Metro (`expo export -p android`). Expo web export not checked: the app has no `react-native-web` until M1 — C1's `expo export -p web` covers it, since `App.tsx` imports the package. Docker images copy the package (deps + web build). Next: S2 + S3, S4 (after A1), S7. Blocked: —.
- 2026-10-31 — Vitalii + Claude — P4 ✅ (spike, no PR): NativeWind `5.0.0-rc.0` + `react-native-css` `3.1.0-rc.0` + Tailwind `4.1.12` work on Expo 58: auth card and responsive home match Next.js at 375 / 1280px on Android and Expo web; `expo export -p web` builds. Five one-time fixes go into M1 (row updated). Class differences: `flex` → `flex-row`, `hidden md:block` → `hidden md:flex`, no text style inheritance, gradients via `expo-linear-gradient`, no `space-y-*` / `backdrop-blur-*` / `mix-blend-*` on phones, `truncate` → `numberOfLines`; 93% of class names carry over, 23% of whole `className` strings. Estimates: M1 +3–4 h, UI tasks ×1.3, logic tasks ×1.15 (risk 15). Next: S1, then M1 after M0. Blocked: —.
- 2026-11-01 — Vitalii + Claude — P5 ✅ (spike, no PR): the default native key store holds on Android 16: a random AES-256 wrapping key per user in `expo-secure-store` (`sn.e2ee.wrap.v1.<userId>`, `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`, no `requireAuthentication`), the web-shaped identity record AES-GCM-encrypted (AAD = user + slot) in `documentDirectory/e2ee/identity.v1.<userId>.<current|legacy>.json`, written atomically. Missing / unreadable / tampered file or missing key = "no identity on this device" → §4.6 flow 2; a SecureStore error is thrown (never starts a restore). Reinstall, clear data, Auto Backup restore without the Keystore key, reboot and tampering all behave. `requireAuthentication` stays off for the MVP (prompts on every read, fails without biometrics, a new fingerprint loses the key). S5a `KeyStore` adapter: async `getIdentity / setIdentity / deleteIdentity(userId, slot)` storing records, dependencies injected. M1: Android backup rules exclude `SecureStore.xml` and `e2ee/`. Open for S5b: web legacy-key name; whether logout keeps the identity. Blocked (human): first iOS dev build — Keychain value sizes, reinstall, iCloud restore, before-first-unlock read, P3 harness.
- 2026-11-01 — Vitalii + Claude — P3 ✅ (spike, no PR): `react-native-quick-crypto` 1.1.9 (OpenSSL via JSI) gives byte-identical results to Chrome and Node in every direction on Expo 58 / RN 0.88 / Hermes, Android 16 emulator: RSA-OAEP-3072 chat-key wrap / unwrap, AES-GCM text (§3.9 base64 IV + AAD) and media (hex IV) formats, the `localStorage` identity JWK record, and the whole §4.6 chain (PBKDF2 → HKDF with zero salt → HMAC → AES-GCM backup), plus RFC known-answer tests and Hermes NFKC. PBKDF2 600 000: 219–289 ms on the emulator (Chrome 101–133 ms). For S5a: pass `subtle` / `getRandomValues` from the library into the crypto adapter (don't `install()` globals), keep `window.crypto.subtle` in `.web.ts`, treat `CryptoKey` as opaque; Hermes has `TextEncoder` / `atob` / `btoa`, no polyfills. Dev-build notes in the M2 row. Next: P5, S5a after S1 + A6a. Blocked (human): PBKDF2 timing on a real phone (target ≤ 1 s) before S5b fixes `kdfIterations`; the first iOS build runs the harness.
- 2026-10-31 — Vitalii + Claude — A9: upload services store `/uploads/...` paths relative to the API (no more `APP_URL` / `localhost:${PORT}`); data migration `20261031120000_relative_upload_urls` rewrites absolute `avatarUrl` / `mediaUrl` / `voiceUrl` / `videoUrl` values whose path belongs to the row (avatar of that user, file of that chat), leaves the rest; web resolves them with `resolveUploadUrl` and still accepts absolute URLs. Deploy API and web together. Next: M7–M9 can use relative paths. Blocked: —.
- 2026-10-31 — Vitalii + Claude — M0 ✅: `apps/mobile` renamed to `apps/client` with `git mv`; workspace / Nx project `client`, root scripts `pnpm client` / `client:ios` / `client:android`, CI job and `ci-changes.sh` output `client`, label `area: client`, commit scope `client`, Docker and docs paths. App behaviour unchanged; `app.json` `name` / `slug` stay `mobile` until M2 sets the app name. Next: M1 (needs P4, S1).
- 2026-10-31 — Vitalii + Claude — A1 ✅: `X-Client: mobile` login / register return `{ accessToken, refreshToken, accessTokenExpiresAt }` with no cookies; refresh takes the token from the body (tokens in the body only then; native without a body token is refused, no cookie fallback); explicit token before cookie in `JwtStrategy` and `SocketAuthService`. Logout with a body token waits for A2. Next: A2 (after A0), A3a. Blocked: —.
- 2026-10-31 — Vitalii + Claude — A0 ✅: Prisma client regenerated from scratch with Prisma 7.10.1 (adds the `PinnedMessage` unique constraint, drops the unused `query_compiler_bg.*` files); the commit skill now says the client is committed. Review baseline for the first checkpoint: `9f93b35` (merge of the plan PR). Next: A1, A6a, M0, A9, P4. Blocked: —.
- 2026-10-31 — Vitalii + Claude — review of PR #206 by snpkhy. §4.6: `serverShare` bound to the backup's salt, salt sent with `POST /challenge` and kept in `KeyBackupChallenge`, versioned `KEY_BACKUP_SECRET_V*` env vars (§7 Decided 13). Risk 1 now names A6a / A6b, not all of A6. C1 moved to tier 3 with M1; A0 row no longer asks to settle the Prisma rule. Next: merge this PR, then A0, A9, S9, A8, D1, M0 and spikes P3 / P4. Blocked: —.
- 2026-10-30 — Vitalii + Claude — second review of PR #206 by Max, checked against the code. §4.6: `rekeyRequired` flag, fingerprints checked on sync, `409 chat_rekey_required` on every encrypted write incl. voice/video and edits, `messageSendFailed` instead of the gateway's generic error; nullable `recipientKeyFingerprint` without backfill (§7 Decided 12). §5: M4 needs only M3a, M5a needs A6a + M3b instead of all of A6; additive migrations rule; review tiers. Next: merge this PR, then A0, A9, S9, A8, D1, M0 and spikes P3 / P4. Blocked: —.
- 2026-10-30 — Vitalii + Claude — decisions: §4 approved (Q6), MVP scope with M12 in v2 (Q3), Expo SDK 58 minimum OS versions and no dark mode (Q4), rename to `apps/client` as new task M0 (Q7), generated Prisma client stays committed (A0). Next: merge this plan PR, then A0, A9, S9, A8, D1, M0 and spikes P3 / P4. Blocked: Q5 (staging) for real-device testing.
- 2026-10-30 — Vitalii + Claude — §5 split into PRs: one row = one PR, PR rules added (~1 day per PR, `main` keeps working, contract changes land with their client), ~46 PRs. Split by merge order or size: A3a/b, A4a/b, A6a/b/c (A6c — no key overwrite — waits for S8b in production), S5a/b, S8a/b, M3a/b, M5a/b, M11a/b, M12a/b; S3 goes with S2, C1 with M1. Next: approve §4 (Q6). Blocked: —.
- 2026-10-30 — Vitalii + Claude — plan revised after Max's review of PR #206 (every point checked against the code). §4.1: no cookies for `X-Client: mobile`, explicit token before cookie. §4.3: `purpose` / `phone` / `jti` verification token, dev SMS provider. §4.4: `(createdAt, id)` cursor, `around`. §4.5: push tokens per session, VoIP pushes outside Expo Push. §4.6: envelope endpoint for every key version, `recipientKeyFingerprint` + `409 chat_rekey_required`, atomic first key + backup, explicit HKDF salt and byte layout, challenges in PostgreSQL (not Redis — not in the stack), atomic attempt counter. New A9 (relative upload URLs), S9 (MP4 recording); §3.7–3.9, risks 13–15. Next: approve §4 (Q6), Q3, Q7. Blocked: —.

- 2026-10-28 — Vitalii + Claude — P1 ✅: Q1 decided — one identity per user + PIN-encrypted backup; design in §4.6 (crypto, `UserKeyBackup`, endpoints, attempt limits, client flows, limits of the protection). New task S8 (PIN screens in today's web, must ship before the phone apps). Next: approve §4 contracts (Q6), start P3 / P4 / A0. Blocked: —.
- 2026-10-28 — Vitalii + Claude — P2 ✅: Q2 decided — one Expo app for iOS, Android and web, both layouts from the start, staged web switch (Phase 6). Next: Q1, then P3 / P4. Blocked: Q1.
- 2026-10-28 — Vitalii + Claude — plan created. Done: project review; local environment (Node 22, pnpm 12, PostgreSQL 16, API + web running); Android SDK + emulator with the Expo skeleton running in Expo Go. Next: answer Q1 and Q2, start P3 / P4. Blocked: Q1.

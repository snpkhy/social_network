# web/src/lib — API client, E2EE and utilities

## `api.ts`

- `apiClient` = `createApiClient` from `@repo/client-core` (`packages/client-core/src/api`, see `packages/CLAUDE.md`) with the cookie auth adapter (`createCookieAuth`, `navigator.locks`) and `blobUploads`; `$api` is its axios instance (`baseURL = API_URL` from `apiUrl.ts`, `withCredentials: true`, never `X-Client`).
- On 401 (except `/auth/login` and `/auth/refresh`) the client refreshes once for all parallel failures and retries each request once. A failed refresh rejects them all and `onRefreshFailed` sends the page to `/auth/login` (unless it is already under `/auth`).
- The refresh runs under the Web Lock `social-network:auth-refresh`, so only one tab refreshes at a time and the next one sends the already rotated cookie. The API rotates the refresh token on every refresh and revokes the whole session when an old one comes back, so two tabs refreshing with the same cookie would log the user out. The refresh call has a 15 s timeout, so a hung request cannot hold the lock for every tab. Never call `/auth/refresh` outside this path.
- `api` object: one method per endpoint (auth, users, chats, messages, pins, reactions, `sendVoiceMessage` / `sendVideoMessage` / `sendMediaFile` multipart uploads). Session and upload methods delegate to `apiClient`; JSON endpoints use `$api`. Add new endpoints here, typed with `@repo/types` or `types/chat.ts`.

## `e2ee.ts` — end-to-end encryption

**Identity (per user, per browser):**
- `ensureUserEncryptionIdentity(user)` loads or generates an RSA-OAEP-3072 (SHA-256) key pair. Stored in `localStorage` under `social-network:e2ee:identity:v1:<userId>` (private key as JWK, public key SPKI, fingerprint = SHA-256 of SPKI).
- If the server's public key differs, it uploads the new one (`PUT /users/me/encryption-key`).
- New browser/incognito → new key pair → **older messages can't be decrypted there** (expected "new device" behaviour, no key backup yet).

**Chat keys:**
- `ensureChatKey(chat, userId, { forceRekey? })` — uses the active key version unless the chat has none or the API set `rekeyRequired` (a member cannot open it — no envelope, or one wrapped for a key they replaced). Otherwise it generates an AES-GCM-256 key, wraps it with every member's public key, states as `recipientKeyFingerprint` the SHA-256 of the public key it actually wrapped for (and fails with `key_mismatch` if that is not the fingerprint the API holds for the member), and calls `POST /chats/:id/encryption/sync` with `keyVersion = activeKeyVersion + 1`. A sync refused with 409 (member changed keys) or 400 (another member re-keyed first) reloads the chat and, unless the new version is already complete, re-keys once more. `forceRekey` (after a `409 chat_rekey_required` on a write) reloads the chat from the API first. Fails with `EncryptionSetupError` if a member has no public key yet.
- `resolveChatKey(chatOrId, keyVersion, currentUserId)` — unwraps the caller's envelope for that version with the private key; cached in memory per `(chatId, keyVersion)` as a promise, so a page of history unwraps each version once. Chat responses carry only the newest envelope (`myChatKey`); older versions come from `GET /chats/:id/key-envelopes`, loaded once per chat per page load and again only for a version newer than that load.
- `isChatRekeyRequiredError(error)` — true for the API's REST `409 { code: "chat_rekey_required" }`. `withRekeyRetry(write)` runs `write(false)` and, on that error only, `write(true)` once — `true` means encrypt with `forceRekey`.
- `resetChatEncryptionCaches()` — clears every chat key/envelope cache; `AuthProvider.logout` calls it (the caches are per tab, not per user).
- `encryptMessagePayload` / `decryptMessagePayload` — AES-GCM with a random IV per message; `encryptionVersion = 1`.
- `primeChatEncryption` caches chat metadata from React state but never moves a chat back to an older key version than this tab already knows. `chatKeyUpdated` socket events update the cache (`updateCachedChatKeyEnvelope`, including `rekeyRequired`).

## `audioCrypto.ts`

`encryptMediaMessage(blob, key)` / `decryptMediaMessage(...)` — AES-GCM for voice/video blobs (IV as hex). Used by `useMessageMutations` (encrypt before upload) and `useDecryptedMedia` (fetch → decrypt → object URL).

## `recordingFormat.ts`

Voice and round-video note formats. `pickRecordingMimeType("voice" | "video")` returns the first type `MediaRecorder` can record: AAC in MP4 / H.264 + AAC in MP4, then plain MP4, then WebM (and Ogg for voice); `undefined` lets the browser choose. `recordingFileName` gives the upload filename for the container (`voice.m4a`, `video.mp4`, `*.webm`, `*.ogg`). `canPlayMediaType` (cached `canPlayType`) and `isUnsupportedMediaError` drive the "can't play on this device" state in the voice/video bubbles. The encrypted upload is still `application/octet-stream` (stored as `.bin`); after decryption `sniffMediaMime` in `audioCrypto.ts` restores the type from magic bytes.

## `apiUrl.ts` and `uploads.ts` — API URL and upload links

- `API_URL` — `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`) without a trailing slash; `api.ts` uses it.
- `resolveUploadUrl(url)` — the API stores upload fields (`avatarUrl`, `mediaUrl`, `voiceUrl`, `videoUrl`) as paths relative to itself (`/uploads/...`); this prefixes them with `API_URL`. Everything else (absolute URLs from rows written before the migration, external avatars, `blob:` previews) is returned unchanged. Call it wherever one of these fields becomes an `src`, `href` or `fetch` URL — today: avatar `<img>`s, `MediaBubble`, the photo viewer in `ChatView`, `Profile`, `useDecryptedMedia`. Never render such a field raw: a relative path would load from the web origin.

## Other utilities

`messageDecryption.ts` (`decryptMessageWithReplyPreview` — message + its encrypted reply quote, used for history pages and socket messages), `messageUtils.ts` (previews, grouping), `duration.ts`, `lastSeen.ts`, `userDisplay.ts`, `avatarColors.ts`, `emoji.ts`, `phone/` (country detection, formatting), `validators/` (form validation).

## Rules

- Never log keys, plaintext, or decrypted payloads. Never send the private key anywhere.
- Changing algorithms, key formats or the storage key is a breaking change for every existing chat and for the mobile app — bump `encryptionVersion` / the storage prefix and keep a migration path.
- Photo/file uploads (`sendMediaFile`) are currently **not** encrypted — see `apps/api/src/media-messages/CLAUDE.md`.

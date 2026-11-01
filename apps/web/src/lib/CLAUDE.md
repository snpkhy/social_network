# web/src/lib — API client, E2EE and utilities

## `api.ts`

- `$api` axios instance: `baseURL = NEXT_PUBLIC_API_URL`, `withCredentials: true`.
- Response interceptor: on 401 (except for `/auth/refresh` itself) it refreshes once, queues parallel failed requests, then retries them. A failed refresh rejects them all.
- `api` object: one method per endpoint (auth, users, chats, messages, pins, reactions, `sendVoiceMessage` / `sendVideoMessage` / `sendMediaFile` multipart uploads). Add new endpoints here, typed with `@repo/types` or `types/chat.ts`.

## `e2ee.ts` — end-to-end encryption

**Identity (per user, per browser):**
- `ensureUserEncryptionIdentity(user)` loads or generates an RSA-OAEP-3072 (SHA-256) key pair. Stored in `localStorage` under `social-network:e2ee:identity:v1:<userId>` (private key as JWK, public key SPKI, fingerprint = SHA-256 of SPKI).
- If the server's public key differs, it uploads the new one (`PUT /users/me/encryption-key`).
- New browser/incognito → new key pair → **older messages can't be decrypted there** (expected "new device" behaviour, no key backup yet).

**Chat keys:**
- `ensureChatKey(chat, userId)` — if `chat.activeKeyVersion > 0`, resolve that key; otherwise generate an AES-GCM-256 key, wrap it with every member's public key and call `POST /chats/:id/encryption/sync` with `keyVersion = activeKeyVersion + 1`. Fails with `EncryptionSetupError` if a member has no public key yet.
- `resolveChatKey(chatOrId, keyVersion, currentUserId)` — unwraps the member's `ChatKeyEnvelope` for that version with the private key; cached in memory.
- `encryptMessagePayload` / `decryptMessagePayload` — AES-GCM with a random IV per message; `encryptionVersion = 1`.
- `chatKeyUpdated` socket events update the cached envelopes (`updateCachedChatKeyEnvelope`).

## `audioCrypto.ts`

`encryptMediaMessage(blob, key)` / `decryptMediaMessage(...)` — AES-GCM for voice/video blobs (IV as hex). Used by `useMessageMutations` (encrypt before upload) and `useDecryptedMedia` (fetch → decrypt → object URL).

## Other utilities

`messageDecryption.ts` (`decryptMessageWithReplyPreview` — message + its encrypted reply quote, used for history pages and socket messages), `messageUtils.ts` (previews, grouping), `duration.ts`, `lastSeen.ts`, `userDisplay.ts`, `avatarColors.ts`, `emoji.ts`, `phone/` (country detection, formatting), `validators/` (form validation).

## Rules

- Never log keys, plaintext, or decrypted payloads. Never send the private key anywhere.
- Changing algorithms, key formats or the storage key is a breaking change for every existing chat and for the mobile app — bump `encryptionVersion` / the storage prefix and keep a migration path.
- Photo/file uploads (`sendMediaFile`) are currently **not** encrypted — see `apps/api/src/media-messages/CLAUDE.md`.

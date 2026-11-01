# chats module

Direct chats, membership, unread counters and E2EE chat-key rotation. `ChatsService.assertMember` is the access check used by almost every other module.

## Endpoints (`/chats`, all `JwtAuthGuard`)

| Route | Does |
|-------|------|
| `GET unread-count` | Total unread messages for the user |
| `GET /` | User's chats with last message, members, unread count per chat |
| `GET :chatId` | One chat (member only) |
| `GET :chatId/key-envelopes` | All of the caller's envelopes for the chat, oldest first: `[{ keyVersion, wrappedKey, recipientKeyFingerprint }]` (member only). Chat responses carry only the newest one in `myChatKey` |
| `POST :chatId/read` | Sets `ChatMember.lastReadAt = now` |
| `POST direct` | Get-or-create a DIRECT chat with another user; emits `newChat` to both when created |
| `POST :chatId/encryption/sync` | Rotates the chat key: new `keyVersion` + one wrapped key per member, each with the `recipientKeyFingerprint` it was wrapped for |

## Socket (`chats.gateway.ts`)

- Handshake: every gateway's `afterInit` calls `SocketAuthService.protectServer(server)`, which registers `handshakeMiddleware` once for the namespace all three gateways share. Without a valid token the connection is refused, and the client gets `connect_error` with `data.status = 401` (native clients refresh and reconnect on it).
- On connect: join room `<userId>`, register presence. On disconnect: presence cleanup.
- `joinChat(chatId)` → `assertMember` → join room `<chatId>` → emits `joinedChat`.

## Key logic

- **Direct chat dedupe:** looks for an existing DIRECT chat with exactly those two members before creating one. Chat with yourself is rejected.
- **Unread counts:** raw SQL (`$queryRaw` tagged templates) comparing message `createdAt` with `lastReadAt`.
- **Key rotation (`syncChatEncryption`):** `dto.keyVersion` must equal `activeKeyVersion + 1`, and `wrappedKeys` must cover exactly the current members. A stated `recipientKeyFingerprint` that is not the member's current `encryptionKeyFingerprint` → `409 chat_rekey_required` (the member changed keys; the client reloads and retries). The fingerprint is optional only for web tabs from before it existed — those envelopes are stored with `null`. Updates `Chat.activeKeyVersion` (conditional on the version read, so a concurrent re-key gets 400 instead of a unique-index error) and creates `ChatKeyEnvelope` rows in one transaction, then emits `chatKeyUpdated { chatId, activeKeyVersion, rekeyRequired, myChatKey }` to each member.
- **`rekeyRequired`** (every chat response): true when some member has no envelope for the active version, or its `recipientKeyFingerprint` is `null` or not the member's current fingerprint. Computed with one envelope query for all listed chats (`getRekeyRequiredByChatId`). Chats without a key (`activeKeyVersion = 0`) are always `true`.
- **`assertChatKeyCurrent(chatId, keyVersion)`** — the backstop every encrypted write calls (messages send / edit / bulk edit, voice and video notes): `409 chat_rekey_required` (`ChatRekeyRequiredException`) when a member has no envelope for that version, or one with a non-null fingerprint that differs from their current key. Unlike `rekeyRequired`, `null` passes, so tabs still running the old web keep sending until they reload.

## Rules

- Any chat-scoped read or write elsewhere must call `assertMember(chatId, userId)` first.
- Group chats (`ChatType.GROUP`) exist in the schema but there is no API to create them yet.

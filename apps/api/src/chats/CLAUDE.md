# chats module

Direct chats, membership, unread counters and E2EE chat-key rotation. `ChatsService.assertMember` is the access check used by almost every other module.

## Endpoints (`/chats`, all `JwtAuthGuard`)

| Route | Does |
|-------|------|
| `GET unread-count` | Total unread messages for the user |
| `GET /` | User's chats with last message, members, unread count per chat |
| `GET :chatId` | One chat (member only) |
| `POST :chatId/read` | Sets `ChatMember.lastReadAt = now` |
| `POST direct` | Get-or-create a DIRECT chat with another user; emits `newChat` to both when created |
| `POST :chatId/encryption/sync` | Rotates the chat key: new `keyVersion` + one wrapped key per member |

## Socket (`chats.gateway.ts`)

- Handshake: every gateway's `afterInit` calls `SocketAuthService.protectServer(server)`, which registers `handshakeMiddleware` once for the namespace all three gateways share. Without a valid token the connection is refused, and the client gets `connect_error` with `data.status = 401` (native clients refresh and reconnect on it).
- On connect: join room `<userId>`, register presence. On disconnect: presence cleanup.
- `joinChat(chatId)` → `assertMember` → join room `<chatId>` → emits `joinedChat`.

## Key logic

- **Direct chat dedupe:** looks for an existing DIRECT chat with exactly those two members before creating one. Chat with yourself is rejected.
- **Unread counts:** raw SQL (`$queryRaw` tagged templates) comparing message `createdAt` with `lastReadAt`.
- **Key rotation (`syncChatEncryption`):** `dto.keyVersion` must equal `activeKeyVersion + 1`, and `wrappedKeys` must cover exactly the current members. Updates `Chat.activeKeyVersion` and creates `ChatKeyEnvelope` rows in one transaction, then emits `chatKeyUpdated` to each member.

## Rules

- Any chat-scoped read or write elsewhere must call `assertMember(chatId, userId)` first.
- Group chats (`ChatType.GROUP`) exist in the schema but there is no API to create them yet.

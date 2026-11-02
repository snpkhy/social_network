# messages module

Message history, sending, editing, deleting (single and bulk), reactions and pinning. Message content is always end-to-end encrypted.

## Endpoints (`/messages`, all `JwtAuthGuard`)

| Route | Does |
|-------|------|
| `GET :chatId?before=\|after=\|around=&limit=` | History page (member only, `deletedAt = null`): `{ items, nextCursor, prevCursor }`, items **newest first**, `limit` 1–100 (default 50). No param = newest page; `before=<nextCursor>` = older page; `after=<prevCursor>` = newer page; `around=<messageId>` = the window around that message. `nextCursor` / `prevCursor` = `null` when there is nothing older / newer. At most one of the three (400) |
| `PATCH :messageId` / `PATCH bulk/edit` | Edit own message(s): new encrypted payload, sets `editedAt` |
| `DELETE :messageId` / `DELETE bulk` | Delete own message(s) |
| `DELETE :messageId/for-everyone` | Any member of a **DIRECT** chat can delete any message in it (including the other person's) |
| `POST :messageId/reactions` | Toggle an emoji reaction (max 3 per user per message) |
| `GET :chatId/pinned` | Pinned messages visible to the user |
| `POST :chatId/pin` | Pin `{ messageId, forEveryone = true, keepPrevious }` — without `keepPrevious` it replaces existing pins of the same scope |
| `DELETE :chatId/pin/:messageId` | Unpin |

Bulk operations are capped at 100 messages.

## Socket (`messages.gateway.ts`)

- `sendMessage { chatId, encryptedPayload, encryptionIv, encryptionVersion, keyVersion, replyToMessageId?, tempId? }` → `MessagesService.createMessage` → `RealtimeService.emitNewMessage` to the chat room and every member's user room; the stored message is the ack. On failure it emits `messageSendFailed { chatId, tempId, code }` to the sending socket only: `code` = `chat_rekey_required` (stale chat key — the client re-keys and resends once) or `send_failed` (anything else, logged).
- Other changes are broadcast from the controller: `messageUpdated`, `messageReactionsUpdated`, `pinnedMessagesUpdated` (per user, because self-only pins differ).

## Key logic

- `createMessage` stores only the encryption fields — `text` and `mediaUrl` are forced to `undefined`. Do not add plaintext columns back.
- **History cursor (`message-cursor.ts`):** base64url of `createdAt ISO|id`, opaque to clients. Order is `createdAt desc, id desc` and the next page is `createdAt < c OR (createdAt = c AND id < cursorId)` — `id` breaks ties between messages created in the same millisecond. Backed by the index `Message(chatId, createdAt, id)`. A malformed cursor is a 400; membership is checked before the cursor is parsed.
- **`around` (`getMessagesAround`):** the target, `floor((limit − 1) / 2)` newer messages and the rest older; near either end the short side is filled from the other, so the page stays `limit` long while the chat has enough messages. Both cursors come from lookahead (`limit` rows fetched per side), so `null` is exact. A deleted message, a message of another chat and an unknown id are the same 404 (no leak that the id exists elsewhere); membership is checked first. `after` pages run the mirror query (`createdAt > c OR (createdAt = c AND id > cursorId)`, ascending, then reversed). `prevCursor` of a `before` page and `nextCursor` of an `after` page are not looked up: they point at the page's own edge (there is at least the cursor message beyond it).
- `replyToMessage` previews include the encrypted fields (`encryptedPayload`, `encryptionIv`, `keyVersion`, `chatId`) so clients can decrypt the quote when the target is not on a loaded page.
- `assertReplyTarget` — a reply must point to a message in the same chat.
- Send, edit and bulk edit call `ChatsService.assertChatKeyCurrent(chatId, keyVersion)` before writing — `409 chat_rekey_required` when some member cannot open that key version (see `chats/CLAUDE.md`).
- `getOwnedMessage` — edits and normal deletes only by the sender.
- **Delete is always a soft delete for everyone:** in one transaction, reactions are removed, content/encryption fields are nulled, and `deletedAt` is set. The updated row is broadcast as `messageUpdated`. There is no "delete only for me".
- **Pinning (`pinned-messages.service.ts`):** `forEveryone = true` → `forUserId = null` (visible to all); `false` → `forUserId = <me>` (only me). Unique on `(chatId, messageId, forUserId)`.

## Rules

- Every handler: `assertMember` (directly or via the service) before touching chat data.
- Voice/video/media messages are created by their own upload modules, not here.

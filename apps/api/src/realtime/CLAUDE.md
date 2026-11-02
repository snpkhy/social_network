# realtime module

Shared Socket.IO broadcasting and user presence. Imported by every module that pushes events.

## RealtimeService

Gateways register their `Server` in `afterInit`; `emit*` methods broadcast on all registered servers.

| Method | Event | Target rooms |
|--------|-------|--------------|
| `emitNewChat` | `newChat` | each user id |
| `emitUserOnline` / `emitUserOffline` | `userOnline` / `userOffline` | **everyone** (global broadcast) |
| `emitNewMessage` | `newMessage` | chat id + each member's user id |
| `emitMessageReactionsUpdated` | `messageReactionsUpdated` | chat id + member user ids |
| `emitMessageUpdated` | `messageUpdated` | chat id + member user ids |
| `emitPinnedMessagesUpdatedForUser` | `pinnedMessagesUpdated` | one user id (payload differs per user) |
| `emitChatKeyUpdated` | `chatKeyUpdated` | each member user id |

`disconnectSession(userId, sessionId)` disconnects the sockets in the user room whose `data.user.sessionId` matches — called by `SessionsService.revoke` (logout, `DELETE /auth/sessions/:id`, refresh-token reuse).

Events are sent to both the chat room and the user rooms, so clients may get duplicates — the shared `chatsSlice` (`@repo/client-core`) dedupes by message id (and replaces optimistic messages by `tempId`).

## UserPresenceService

- Tracks `userId → Set<socketId>` in memory. First socket → `User.online = true` + `userOnline`.
- Last socket gone → a delayed offline timer → `online = false`, `lastSeen = now` + `userOffline`. A reconnect within the delay cancels it.

## Rules

- Add new server → client events here (one `emit*` method per event) and document them in the table above. A reply to the one socket that sent a request (e.g. `messageSendFailed` in `MessagesGateway`) is emitted by that gateway on `client` instead.
- Presence is per process: it breaks with more than one API instance (needs the Redis adapter).
- `userOnline`/`userOffline` go to all connected users — fine for the MVP, a privacy/scale issue later.

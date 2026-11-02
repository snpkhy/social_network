# web/src/store — Redux Toolkit

`store.ts` configures the store; `StoreProvider.tsx` wraps the app in `app/layout.tsx`. Use the `RootState` / `AppDispatch` types from `store.ts`.

| Slice | State | Notable reducers |
|-------|-------|------------------|
| `chatsSlice` | messages per chat id (oldest → newest, only the loaded pages), loading flags, older-page cursor per chat (`null` = everything loaded), newer-page cursor per chat (a string only while a window around an old message is open), live messages that arrived past an open window (`newerArrivalsByChatId`), reply target | `setMessages` (newest page + cursor; keeps messages that arrived while it loaded), `prependMessages` (older page, skips known ids), `setMessageWindow` (`around` window replaces the loaded pages), `appendNewerMessages` (newer page, skips known ids; both merge the buffered live messages once the newer cursor is `null`, because the last page may have been queried before they arrived), `resetMessageHistory` (forget pages and cursors → the newest page reloads), `addMessage` (replaces the optimistic message by `tempId`, or drops it if the server message is already loaded; ignores duplicates by `id`; buffers live messages past an open window instead of showing them after a gap), `upsertMessage` (ignores unknown messages outside the loaded pages, updates buffered ones), `removeMessage`, `updateMessageReactions`, `setReplyToMessage` |
| `pinnedSlice` | pinned messages per chat, active pin index | `setPinnedMessages`, `setActiveIndex`, `cycleNextPinned` |
| `selectionSlice` | multi-select mode and selected message ids | `enterSelectMode`, `toggleSelected`, `clearSelection` |
| `settingsSlice` | active settings section | `setActiveSection` |
| `sidebarSlice` | sidebar collapsed/width state | — |

Not in Redux: the chat list and presence (local state in `app/(main)/home/page.tsx`), the context menu (`components/context-window/contextMenuStore.ts`, an external store for `useSyncExternalStore` — its `getSnapshot` must return a cached object), and call state (`CallProvider`).

## Rules

- Messages in the store hold **decrypted** content for rendering — never persist the store (no redux-persist / localStorage).
- Socket events can arrive twice (chat room + user room): reducers must stay idempotent by message `id`.
- New slice → add it to `store.ts` and to the table above.

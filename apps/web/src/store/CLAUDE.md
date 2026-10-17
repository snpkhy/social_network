# web/src/store — Redux Toolkit

`store.ts` configures the store; `StoreProvider.tsx` wraps the app in `app/layout.tsx`. Use the `RootState` / `AppDispatch` types from `store.ts`.

| Slice | State | Notable reducers |
|-------|-------|------------------|
| `chatsSlice` | messages per chat id, loading flags, reply target | `addMessage` (replaces the optimistic message by `tempId`, ignores duplicates by `id`), `upsertMessage`, `removeMessage`, `updateMessageReactions`, `setReplyToMessage` |
| `pinnedSlice` | pinned messages per chat, active pin index | `setPinnedMessages`, `setActiveIndex`, `cycleNextPinned` |
| `selectionSlice` | multi-select mode and selected message ids | `enterSelectMode`, `toggleSelected`, `clearSelection` |
| `settingsSlice` | active settings section | `setActiveSection` |
| `sidebarSlice` | sidebar collapsed/width state | — |

Not in Redux: the chat list and presence (local state in `app/(main)/home/page.tsx`), the context menu (`components/context-window/contextMenuStore.ts`, an external store for `useSyncExternalStore` — its `getSnapshot` must return a cached object), and call state (`CallProvider`).

## Rules

- Messages in the store hold **decrypted** content for rendering — never persist the store (no redux-persist / localStorage).
- Socket events can arrive twice (chat room + user room): reducers must stay idempotent by message `id`.
- New slice → add it to `store.ts` and to the table above.

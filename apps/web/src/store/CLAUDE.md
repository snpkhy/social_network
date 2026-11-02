# web/src/store — Redux Toolkit

The slices and the store factory live in `@repo/client-core` (`packages/client-core/src/store`; slice table and rules in [`packages/CLAUDE.md`](../../../../packages/CLAUDE.md)). Import actions, reducers and the `RootState` / `AppDispatch` types from `@repo/client-core`.

`StoreProvider.tsx` creates the store with `makeStore()` once per mount (`useState`) and wraps the app in `app/layout.tsx`.

Not in Redux: the chat list and presence (local state in `app/(main)/home/page.tsx`), the context menu (`components/context-window/contextMenuStore.ts`, an external store for `useSyncExternalStore` — its `getSnapshot` must return a cached object), and call state (`CallProvider`).

## Rules

- Messages in the store hold **decrypted** content for rendering — never persist the store (no redux-persist / localStorage).
- New slices go into the package (see `packages/CLAUDE.md`), not here.

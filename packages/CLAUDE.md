# packages — shared workspace packages

## `@repo/client-core` (`packages/client-core`)

Client logic shared by the Next.js web app and the Expo app (iOS, Android, web): types, pure utilities, Redux slices, API client factory, E2EE core. Filled by plan tasks S2–S7 (`docs/plans/mobile-app.md`).

One entry point, `src/index.ts`, re-exports everything (`import { type Message, makeStore, addMessage } from "@repo/client-core"`); a slice's reducer is exported as `<name>Reducer` (`chatsReducer`, …). Today it holds:

| Folder | What |
|--------|------|
| `src/types/chat.ts` | API shapes: `Chat`, `ChatMember`, `ChatUser`, `Message`, `MessagePage`, `MessageReplyPreview`, `MessageReaction`, `PinnedMessage`, `ChatKeyEnvelope`, `MyChatKeyEnvelope` |
| `src/utils/` | `formatTime` / `getReplyPreviewText` (`messageUtils`), `formatLastSeen`, `formatDuration`, `isEmojiOnlyMessage` / `countEmojis` / `emojiSizeClass`, `initialsFromUsername`, `AVATAR_COLORS` / `getAvatarColorClass` |
| `src/phone/countries.ts` | `COUNTRIES` for the phone input, lookups by code / dial code, local length checks |
| `src/validators/auth.ts` | `validatePhone`, `validatePasswordStrength` |
| `src/store/` | Redux slices + `makeStore()` (table below) |

Ukrainian UI strings (`"Повідомлення"`, `"був(-ла) щойно"`) and Tailwind class names (`emojiSizeClass`, `AVATAR_COLORS`) are part of these utilities. Web's `globals.css` lists the package as a Tailwind `@source`, and the Expo app's NativeWind config must scan it too, or those classes are never generated.

### Redux store (`src/store/`)

`makeStore()` builds a new store with every slice; the app creates it once (web: `apps/web/src/store/StoreProvider.tsx`, one per tab and one per server request — never a module singleton, Next.js shares modules across requests). Types: `AppStore`, `RootState`, `AppDispatch`.

| Slice | State | Notable reducers |
|-------|-------|------------------|
| `chatsSlice` | messages per chat id (oldest → newest, only the loaded pages), loading flags, older-page cursor per chat (`null` = everything loaded), reply target | `setMessages` (newest page + cursor; keeps messages that arrived while it loaded), `prependMessages` (older page, skips known ids), `addMessage` (replaces the optimistic message by `tempId`, or drops it if the server message is already loaded; ignores duplicates by `id`), `upsertMessage` (ignores unknown messages older than the loaded pages), `removeMessage`, `updateMessageReactions`, `setReplyToMessage` |
| `pinnedSlice` | pinned messages per chat, active pin index | `setPinnedMessages`, `setActiveIndex`, `cycleNextPinned` |
| `selectionSlice` | multi-select mode and selected message ids | `enterSelectMode`, `toggleSelected`, `clearSelection` |
| `settingsSlice` | active settings section | `setActiveSection` |
| `sidebarSlice` | sidebar collapsed state; `isInstant` skips the animation for the restored state | `collapseSidebar`, `expandSidebar`, `hydrateSidebar` |

- Messages in the store hold **decrypted** content for rendering — never persist the store (no redux-persist / `localStorage` / AsyncStorage).
- Socket events can arrive twice (chat room + user room): reducers must stay idempotent by message `id`.
- New slice → add it to `makeStore`, export it from `src/index.ts`, add it to the table above.

### Rules

- **Resolution is by `package.json` `exports`** (`".": "./src/index.ts"`), not by tsconfig path aliases, so Next.js, Vitest and Metro (native and web) all find it the same way. Apps depend on it with `"@repo/client-core": "workspace:*"`; Next.js lists it in `transpilePackages` because the package ships TypeScript sources.
- `tsconfig.json` uses `moduleResolution: Bundler`: relative imports have no `.js` extension, as Metro and Next.js expect.
- **No platform APIs:** DOM *types* are available (`CryptoKey`, `Blob`, `RTCPeerConnection`), but browser globals (`window`, `document`, `localStorage`, …) and `react-native` / `expo*` / `next` / `node:*` imports are lint errors (`eslint.config.mjs`). Platform code (storage, crypto provider, cookies vs tokens, uploads) comes in through adapters passed by the app.
- `tsconfig.json` has web's strictness (`exactOptionalPropertyTypes`, `noUnusedLocals`, …) plus `noUncheckedIndexedAccess`, because web type-checks this source too.
- Dependencies the apps also use are `peerDependencies` (one copy for Metro): today `@reduxjs/toolkit`, so every app that imports the package depends on it too (`apps/client` does). Moving hooks in (S6): add `react` / `react-redux` the same way, plus `jsdom` / Testing Library for hook tests.
- Docker: every Dockerfile copies its `package.json` for the install, and `docker/web.Dockerfile` copies the source and the package's own `node_modules` for `next build` — pnpm does not hoist `@reduxjs/toolkit` to the root, so the package's imports resolve only from there.
- `pnpm --filter @repo/client-core test` (Vitest, `src/**/*.test.ts` next to the code), `lint`, `check-types`. Lint uses the shared base config (every rule a warning) with `--max-warnings 0`, so `any` fails here even though web allows it.

## `@repo/types` (`packages/types`)

Shared DTO classes with `class-validator` decorators, used by the API (request validation) and the web app (typed API client).

- Source: `src/auth.ts` — `RegisterDto`, `LoginDto`, `UpdateProfileDto`, `UserRespose` (sic).
- **Resolution is by path alias, not by `package.json`:** `apps/api/tsconfig.json`, `apps/web/tsconfig.json` and the Jest `moduleNameMapper` in `apps/api/package.json` map `@repo/types` → `packages/types/src/auth.ts`. `package.json` `main` points to a non-existent `index.ts`.
- `src/auth.js`, `auth.d.ts`, `auth.js.map` are committed build artifacts — keep them in sync or remove them, don't edit them by hand.
- Adding a new file: export it from `auth.ts`, or add an `index.ts` and repoint all three aliases at once.
- Changing a DTO changes the API contract for web **and** the Expo app (`apps/client`) — check both callers.

## `@repo/ui` (`packages/ui`)

Starter components from the original Turborepo template (`button`, `card`, `code`). Not used by the apps yet; web components live in `apps/web/src/components`.

## `@repo/eslint-config`, `@repo/typescript-config`

Shared ESLint flat configs and base `tsconfig`s. Changes here affect lint/type-check in every app — run `pnpm lint && pnpm check-types` from the root after editing.

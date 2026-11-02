# packages — shared workspace packages

## `@repo/client-core` (`packages/client-core`)

Client logic shared by the Next.js web app and the Expo app (iOS, Android, web): types, pure utilities, Redux slices, API client factory, E2EE core. Filled by plan tasks S2–S7 (`docs/plans/mobile-app.md`); today it holds the E2EE core (S5a) and a placeholder export used to check resolution.

- **Resolution is by `package.json` `exports`** (`".": "./src/index.ts"`), not by tsconfig path aliases, so Next.js, Vitest and Metro (native and web) all find it the same way. Apps depend on it with `"@repo/client-core": "workspace:*"`; Next.js lists it in `transpilePackages` because the package ships TypeScript sources.
- `tsconfig.json` uses `moduleResolution: Bundler`: relative imports have no `.js` extension, as Metro and Next.js expect.
- **No platform APIs:** DOM *types* are available (`CryptoKey`, `Blob`, `RTCPeerConnection`), but browser globals (`window`, `document`, `localStorage`, …) and `react-native` / `expo*` / `next` / `node:*` imports are lint errors (`eslint.config.mjs`). Platform code (storage, crypto provider, cookies vs tokens, uploads) comes in through adapters passed by the app.
- `tsconfig.json` has web's strictness (`exactOptionalPropertyTypes`, `noUnusedLocals`, …) plus `noUncheckedIndexedAccess`, because web type-checks this source too.
- Moving React code in (S3, S6): declare `react`, `react-redux`, `@reduxjs/toolkit` as `peerDependencies` (one React for Metro), and add `jsdom` / Testing Library for hook tests.
- Docker: every Dockerfile copies its `package.json` for the install, and `docker/web.Dockerfile` copies the source for `next build`.
- `pnpm --filter @repo/client-core test` (Vitest, `src/**/*.test.ts`), `lint`, `check-types`.

### E2EE core (`src/e2ee/`)

Identity, chat keys and text/media crypto for every client. Web wires it in `apps/web/src/lib/e2ee.ts` (details of the flows: `apps/web/src/lib/CLAUDE.md`).

- `adapters.ts` — what a platform passes in: `CryptoProvider` (`subtle` + `getRandomValues`; web: `window.crypto`, phones: `react-native-quick-crypto`, never a global `install()`), `IdentityKeyStore` (async `getIdentity / setIdentity / deleteIdentity(userId, slot)` storing `StoredIdentityRecord`s, `null` = no identity, a rejection = transient error), `ChatEncryptionApi` (the four API calls, axios-shaped errors). Also the structural `E2eeChat` / `E2eeMessage` types the core reads, so it does not depend on the app's chat types. `CryptoKey`s are opaque handles: never inspected, only passed back to the same provider.
- `chatEncryption.ts` — `createChatEncryption({ crypto, keyStore, api })` returns one instance with all chat-key state (identity cache, chat/envelope/key caches): `ensureUserEncryptionIdentity`, `ensureChatKey`, `resolveChatKey`, `encryptMessagePayload` / `decryptMessagePayload`, `primeChatEncryption`, `updateCachedChatKeyEnvelope`, `getCachedChat`, `resetChatEncryptionCaches`. Generic over the app's chat type. One instance per tab / app process.
- `mediaCrypto.ts` — `encryptMediaBytes` / `decryptMediaBytes` on `Uint8Array`, `sniffMediaMime`. The app does the Blob / file / fetch part.
- `webStorageKeyStore.ts` — `createWebStorageKeyStore(getStorage)`: the `localStorage` store for web and Expo web, key `social-network:e2ee:identity:v1:<userId>`, the record JSON as is. Only the `current` slot; the web name of the `legacy` slot comes with S5b. `getStorage` runs on every call, so support checks happen on use (SSR-safe).
- `errors.ts` — `EncryptionSetupError`, `isChatRekeyRequiredError`, `withRekeyRetry`.
- **Wire formats are frozen (plan §3.9):** text = AES-GCM, base64 IV, additional data `social-network:e2ee:<chatId>:<keyVersion>:v1`; media = AES-GCM, hex IV, no additional data. Never unify them.
- **Test vectors:** `__fixtures__/web-v1.json` was produced by the web code before the move (identity record, envelopes for two key versions, texts, MP4/WebM notes; throwaway test keys, allowlisted in `.gitleaks.toml`). `fixtures.test.ts` decrypts them and checks what the core writes against a plain-WebCrypto reference. Never regenerate the fixture with the core itself — it would stop proving compatibility.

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

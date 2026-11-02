# packages — shared workspace packages

## `@repo/client-core` (`packages/client-core`)

Client logic shared by the Next.js web app and the Expo app (iOS, Android, web): types, pure utilities, Redux slices, API client factory, E2EE core. Filled by plan tasks S2–S7 (`docs/plans/mobile-app.md`).

- **API client (`src/api/`, S4):** `createApiClient({ baseURL, auth, uploads, onRefreshFailed })` → `{ http, refreshSession, register, login, logout, uploadAvatar, sendVoiceMessage, sendVideoMessage, sendMediaFile }`. `http` is an axios instance (JSON by default) for the plain endpoints; the app keeps its typed endpoint object on top (web: `apps/web/src/lib/api.ts`). On a 401 (except `/auth/login` and `/auth/refresh`) it runs **one** refresh for all parallel failures and retries each request once; `refreshSession()` joins the same refresh (for a socket `connect_error` 401). A failed refresh rejects every waiting request and calls `onRefreshFailed`.
  - Auth adapters: `createCookieAuth({ getLocks })` — web (Next.js now, Expo web later): `withCredentials`, cookie refresh with no body under the Web Lock `social-network:auth-refresh` (`withRefreshLock`, 15 s timeout), never `X-Client`. `createTokenAuth({ store })` — iOS/Android (§4.1): `X-Client: mobile` on every request, `Authorization: Bearer <access>`, refresh and logout with `{ refreshToken }` in the body; login/register bodies' tokens go into the `TokenStore` and are stripped from what the caller gets. Its refresh is single-flighted per adapter (share one adapter per store); a 401 on refresh clears the store and throws `SessionExpiredError`, any other error keeps the tokens; logout lets a running refresh finish (so it revokes with the newest token), then hides the session from new requests at once and clears the store even if the request fails; a session counter, bumped by login and logout, drops the result of any refresh that started before them. Refresh and logout errors have their request body (the refresh token) removed before they are thrown, so error reports never carry it. A `TokenStore.get` rejection is transient, never "logged out". Never use `createTokenAuth` in a browser.
  - Upload adapters: `blobUploads` (web, `Blob`/`File`) and `nativeFileUploads` (`{ uri, name, type }` for React Native's `FormData`). Multipart requests drop the instance's JSON `Content-Type`, so the platform sets the boundary.
  - `axios` is a regular dependency of the package; tests answer requests with `fakeServer` (`src/api/fakeServer.ts`) instead of a network.

- **Resolution is by `package.json` `exports`** (`".": "./src/index.ts"`), not by tsconfig path aliases, so Next.js, Vitest and Metro (native and web) all find it the same way. Apps depend on it with `"@repo/client-core": "workspace:*"`; Next.js lists it in `transpilePackages` because the package ships TypeScript sources.
- `tsconfig.json` uses `moduleResolution: Bundler`: relative imports have no `.js` extension, as Metro and Next.js expect.
- **No platform APIs:** DOM *types* are available (`CryptoKey`, `Blob`, `RTCPeerConnection`), but browser globals (`window`, `document`, `localStorage`, …) and `react-native` / `expo*` / `next` / `node:*` imports are lint errors (`eslint.config.mjs`). Platform code (storage, crypto provider, cookies vs tokens, uploads) comes in through adapters passed by the app.
- `tsconfig.json` has web's strictness (`exactOptionalPropertyTypes`, `noUnusedLocals`, …) plus `noUncheckedIndexedAccess`, because web type-checks this source too.
- Moving React code in (S3, S6): declare `react`, `react-redux`, `@reduxjs/toolkit` as `peerDependencies` (one React for Metro), and add `jsdom` / Testing Library for hook tests.
- Docker: every Dockerfile copies its `package.json` for the install, and `docker/web.Dockerfile` copies the source for `next build`.
- `pnpm --filter @repo/client-core test` (Vitest, `src/**/*.test.ts`), `lint`, `check-types`.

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

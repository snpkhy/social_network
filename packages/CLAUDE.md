# packages — shared workspace packages

## `@repo/client-core` (`packages/client-core`)

Client logic shared by the Next.js web app and the Expo app (iOS, Android, web): types, pure utilities, Redux slices, API client factory, E2EE core. Filled by plan tasks S2–S7 (`docs/plans/mobile-app.md`); today it exports only a placeholder used to check resolution.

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

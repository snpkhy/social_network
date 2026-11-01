# packages — shared workspace packages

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

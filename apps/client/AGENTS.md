This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- expo-router with file-based routes in `src/app/` (entry `expo-router/entry`). Routes use the same paths as `apps/web` (`/auth/login`, `/home`, …): the web build replaces Next.js on the same origin (W4), so old links keep working.
- Native stack only (`Stack` from `expo-router`), headers off; screens draw their own headers like the web.


## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

---

# Project context (social network)

## Project status

App shell (plan M1): Expo SDK 58, React Native 0.88, React 19.3, expo-router, NativeWind 5 RC with the web's Tailwind theme, Redux, an auth guard. Screens are placeholders until M3a (auth) and M4 (chat list); no socket connection yet. Runs in Expo Go until M2 adds the dev build. The goal is feature parity with `apps/web` (auth, chats, E2EE messages, voice/video notes, calls) in **one app for iOS, Android and web**: screens copy the web UI with both its phone and desktop layouts, and the web build later replaces the Next.js UI. Plan, decisions and tasks: [`docs/plans/mobile-app.md`](../../docs/plans/mobile-app.md).

## Commands

From the repo root: `pnpm client` (Expo dev server), `pnpm client:ios`, `pnpm client:android`, `pnpm nx run client:export:web`.
In this folder: `pnpm exec expo install <pkg>` (Expo picks pnpm from the lockfile), `pnpm lint` (`--max-warnings 0`), `pnpm check-types`, `pnpm test` (Vitest), `pnpm export:web` (`expo export -p web` → `dist/`), `pnpm gen:palette`.

Env: copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` (Android emulator `http://10.0.2.2:8000`, or `adb reverse tcp:8000 tcp:8000` and keep `localhost`). It is inlined at build time and read once in `src/config/env.ts`; a missing or invalid value fails at startup. Read it as `process.env.EXPO_PUBLIC_API_URL` literally (Expo does not inline destructured access).

CI: lint, `check-types` and `test` run in the "quality" job (`nx affected`, which also picks the app when `packages/client-core` changes); the "Client" job runs `nx run client:export:web` and an informational `expo-doctor`.

## Layout

| Path | What |
|------|------|
| `src/app/_layout.tsx` | Root: `global.css`, Redux `Provider`, fonts, splash, auth guard (`Stack.Protected`) |
| `src/app/index.tsx` | `/` → `/home` or `/auth/login` |
| `src/app/auth/*` | Signed-out routes (`/auth/login` placeholder until M3a) |
| `src/app/(main)/*` | Signed-in routes (`/home`: both layouts, empty until M4) |
| `src/auth/session.ts` / `session.web.ts` | `restoreSession()` / `endSession()` per platform. tsc only sees the native file, so each `.web.ts(x)` ends with a `satisfies typeof Native…` line that checks its exports |
| `src/auth/tokenKeys.ts` | SecureStore key names of the native tokens |
| `src/store/` | `makeStore()` with the `session` slice; typed `useAppDispatch` / `useAppSelector` |
| `src/config/` | `API_URL` from env |
| `src/theme/palette.css`, `colors.ts` | Tailwind palette in hex — generated by `scripts/gen-hex-palette.cjs`, don't edit |
| `src/ui/` | Primitives that replace web CSS: `createIcon`, `Gradient`, `Blob` (each with a `.web.tsx` where needed) |
| `src/components/` | Shared screen parts (`AuthLayout`, `MainBackground`) |
| `plugins/withAndroidBackupRules.js` | Android Auto Backup rules (below) |

## Auth guard

`src/app/_layout.tsx` renders no routes until `useRestoreSession()` knows the session (the splash stays up on phones; web shows a plain background), so a deep link to `/home` is not bounced to the login first. `sessionRestored` applies only while the status is `restoring`, so a second restore run (remount, Fast Refresh) can't undo a later login or logout. Then `Stack.Protected` makes `(main)` available only when `session.status === 'signedIn'` and `auth` only when `'signedOut'`; a route that isn't available redirects to one that is. Changing the status (`signedIn()` / `signedOut()`) re-routes by itself.

- **iOS / Android:** signed in = a refresh token is stored under `REFRESH_TOKEN_KEY` (like `apps/web/src/proxy.ts` checks the cookie). Its validity is checked by the first API call (S4). `endSession()` deletes both tokens first (logout works offline; it throws only if the refresh token could not be deleted), then revokes the session with `POST /auth/logout` `{ refreshToken }` in the background.
- **Web:** the cookies are httpOnly, so `GET /users/me` decides: 200 → in, 404 (user gone) → out, 401 → take the Web Lock `social-network:auth-refresh` (the same lock as `apps/web`), check `/users/me` again (another tab or app may have refreshed meanwhile) and only then `POST /auth/refresh` once (4xx → out). 5xx, network failures and the 10 s timeout → login screen with a warning in the console. `endSession()` throws unless the API confirms the logout — JS can't clear httpOnly cookies, so the app stays signed in.
- Web Locks are per origin, cookies are not: Expo web on `:8081` and Next.js on `:3000` share the API cookie but not the lock. The re-check under the lock covers most of it; a truly simultaneous refresh from both apps can still look like token reuse and revoke the session. It goes away when both run on one origin (W4).
- The API's CORS list (`CLIENT_URL`) must include the Expo web origin, e.g. `http://localhost:8081`.

## Styling (NativeWind 5 RC)

Exact pins: `nativewind` `5.0.0-rc.0`, `react-native-css` `3.1.0-rc.0`, `tailwindcss` / `@tailwindcss/postcss` `4.1.12` (web uses Tailwind 4.3 — known skew). Re-check the P4 debug cases on every bump. Setup that must stay (spike P4):

1. `pnpm-workspace.yaml` overrides `lightningcss` to `1.30.1` for `@expo/metro-config` and `react-native-css` (1.33 breaks Android bundling).
2. `:root { font-size: 16px }` in `global.css` — otherwise rem is 14px on phones and `md:` fires at 672.
3. The palette is redefined in hex (`src/theme/palette.css`): oklch colours with alpha (`bg-purple-500/20`) draw nothing on Android. Run `pnpm gen:palette` after a Tailwind bump. For props that need a colour value (gradients, `placeholderTextColor`) use `colors` from `src/theme/colors.ts`.
4. Icons: `createIcon(X)` at module scope, `import X from 'lucide-react-native/icons/x'` (ESLint forbids the barrel — it bundles all icons, 3 MB). Colour from a `text-*` class, size via `size`. `Icon.web.tsx` exists because `styled()` passes an object as `className` on web.
5. No custom keyframes combining `translate()` + `scale()` on phones (Reanimated crash): `Blob` strips `animate-blob` there. `fadeIn`, `pulse`, `breathe` work.

`global.css` also has `@source` for `packages/client-core/src` (classes built there). Breakpoints, radii and colours are Tailwind defaults, as on the web (`design-system/socialnetwork/MASTER.md`). Geist / Geist Mono are loaded (`font-geist`, `font-geist-mono`) but not the default font — the web shows the system font too.

Class differences from the web (from P4): `flex` → `flex-row`; `hidden md:block` → `hidden md:flex`; text styles don't inherit — every `<Text>` sets its size (`text-base`, RN default is 14px) and colour; `space-y-*` → `gap-*`; `truncate` / `line-clamp-*` → `numberOfLines`; gradients → `<Gradient colors dir>`; `backdrop-blur-*` / `mix-blend-*` are no-ops on phones; `placeholder:text-*` → `placeholderTextColor`; `hover:*` stays for web plus `active:*` for phones; `h-screen` → `flex-1`. Safe area: pad with `useSafeAreaInsets()` (see `AuthLayout`).

## Accessibility

Every `Pressable` gets a semantic `role` (`button`, `link`, …) — on web it is a plain `div` otherwise, and Playwright's `getByRole` (W2) and screen readers can't find it. ESLint enforces it and forbids `Touchable*` / `Button`. Icon-only buttons get an `aria-label` (Ukrainian, as on the web); headings `role="heading"`.

## Android backup

`plugins/withAndroidBackupRules.js` writes `fullBackupContent` (Android ≤ 11) and `dataExtractionRules` (12+, cloud backup and device transfer) that back up **only shared preferences, minus `SecureStore.xml`**. Files (including `e2ee/`, the wrapped identity) and databases are never included, so they never leave the device; Keystore keys don't either, so restored copies would be dead data anyway (spike P5). This matches the expo-secure-store default but lives in our code, so a library update can't widen it; that plugin runs with `configureAndroidBackup: false`. Don't add an `<exclude>` outside an `<include>` — Android lint fails the build. Anything new that must survive a reinstall goes into shared preferences on purpose. Check with `pnpm exec expo prebuild -p android --no-install` (then delete `android/` and revert `package.json`).

## Tests

Vitest runs `src/**/*.test.ts` in Node — logic without React Native imports (config, slices, the web session probe with a mocked `fetch`). Component tests need `jest-expo`; not set up yet.

## Skills

Use the Expo skills (see the root `AGENTS.md` for how to install them in your agent; start with `expo-overview`; `expo-router`, `expo-native-ui`, `expo-data-fetching`, …) and `vercel-react-native-skills` for any code here.

## Rules for porting web features

- Talk to the same API (`apps/api`): REST + Socket.IO on port 8000. On a device/emulator `localhost` is the device itself — use the machine's LAN IP (or `10.0.2.2` on the Android emulator) via an env var, never hard-coded.
- Auth (plan §4.1, `apps/api/src/auth/CLAUDE.md`): the **web build** uses the httpOnly cookies, exactly like today's Next.js web, and never sends `X-Client`. On **iOS / Android** send `X-Client: mobile` on `POST /auth/login` and `/auth/register` — only then does the API return `{ accessToken, refreshToken, accessTokenExpiresAt }` in the body and set no cookies (without it the phone's cookie jar keeps `Set-Cookie` and you get no tokens). Store the tokens in `expo-secure-store`, send `Authorization: Bearer` on REST and `io(API_URL, { auth: { token } })` on the socket, refresh with `{ refreshToken }` in the body of `POST /auth/refresh`. A rejected socket handshake arrives as `connect_error` with `err.data.status === 401`: refresh, then reconnect.
- E2EE must stay compatible with web: RSA-OAEP-3072 identity keys, AES-GCM-256 chat keys, the same `keyVersion` / `ChatKeyEnvelope` model (see `apps/web/src/lib/AGENTS.md`). Never store private keys in AsyncStorage — use secure storage.
- Reuse `@repo/types` DTOs instead of redefining request shapes.
- `ios/` and `android/` are generated (CNG) and gitignored — configure via `app.json` and config plugins.

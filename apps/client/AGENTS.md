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

- The app uses `App.tsx` with standard React Native components as the entry point (`registerRootComponent(App)`).
- If adding routing in the future, install and configure `@react-navigation/*` or `expo-router` before introducing route files.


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

Early skeleton: Expo SDK 58, React Native 0.88, React 19.3, single `App.tsx` entry (`registerRootComponent`), no navigation, no API or socket connection yet. The goal is feature parity with `apps/web` (auth, chats, E2EE messages, voice/video notes, calls) in **one app for iOS, Android and web**: screens copy the web UI with both its phone and desktop layouts, and the web build later replaces the Next.js UI. Plan, decisions and tasks: [`docs/plans/mobile-app.md`](../../docs/plans/mobile-app.md).

## Commands

From the repo root: `pnpm client` (Expo dev server), `pnpm client:ios`, `pnpm client:android`.
In this folder: `npx expo install <pkg>` (Expo picks pnpm from the lockfile), `pnpm lint`, `pnpm check-types`.

## Skills

Use the Expo skills (see the root `AGENTS.md` for how to install them in your agent; start with `expo-overview`; `expo-router`, `expo-native-ui`, `expo-data-fetching`, …) and `vercel-react-native-skills` for any code here.

## Rules for porting web features

- Talk to the same API (`apps/api`): REST + Socket.IO on port 8000. On a device/emulator `localhost` is the device itself — use the machine's LAN IP (or `10.0.2.2` on the Android emulator) via an env var, never hard-coded.
- Auth (plan §4.1, `apps/api/src/auth/CLAUDE.md`): the **web build** uses the httpOnly cookies, exactly like today's Next.js web, and never sends `X-Client`. On **iOS / Android** send `X-Client: mobile` on `POST /auth/login` and `/auth/register` — only then does the API return `{ accessToken, refreshToken, accessTokenExpiresAt }` in the body and set no cookies (without it the phone's cookie jar keeps `Set-Cookie` and you get no tokens). Store the tokens in `expo-secure-store`, send `Authorization: Bearer` on REST and `io(API_URL, { auth: { token } })` on the socket, refresh with `{ refreshToken }` in the body of `POST /auth/refresh`. A rejected socket handshake arrives as `connect_error` with `err.data.status === 401`: refresh, then reconnect.
- E2EE must stay compatible with web: RSA-OAEP-3072 identity keys, AES-GCM-256 chat keys, the same `keyVersion` / `ChatKeyEnvelope` model (see `apps/web/src/lib/AGENTS.md`). Never store private keys in AsyncStorage — use secure storage.
- Reuse `@repo/types` DTOs instead of redefining request shapes.
- `ios/` and `android/` are generated (CNG) and gitignored — configure via `app.json` and config plugins.

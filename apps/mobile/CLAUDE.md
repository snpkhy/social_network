# apps/mobile — Expo app

@AGENTS.md

## Project status

Early skeleton: Expo SDK 58, React Native 0.88, React 19.3, single `App.tsx` entry (`registerRootComponent`), no navigation, no API or socket connection yet. The goal is feature parity with `apps/web` (auth, chats, E2EE messages, voice/video notes, calls).

## Commands

From the repo root: `npm run mobile` (Expo dev server), `npm run mobile:ios`, `npm run mobile:android`.
In this folder: `npx expo install <pkg>`, `npm run lint`, `npm run check-types`.

## Skills

Use the Expo plugin skills (start with `expo-overview`; `expo-router`, `expo-native-ui`, `expo-data-fetching`, …) and `vercel-react-native-skills` for any code here.

## Rules for porting web features

- Talk to the same API (`apps/api`): REST + Socket.IO on port 8000. On a device/emulator `localhost` is the device itself — use the machine's LAN IP (or `10.0.2.2` on the Android emulator) via an env var, never hard-coded.
- Auth uses httpOnly cookies on web. React Native has no browser cookie jar semantics by default; the API also accepts `Authorization: Bearer` (REST and socket handshake) — prefer that with tokens stored in `expo-secure-store`.
- E2EE must stay compatible with web: RSA-OAEP-3072 identity keys, AES-GCM-256 chat keys, the same `keyVersion` / `ChatKeyEnvelope` model (see `apps/web/src/lib/CLAUDE.md`). Never store private keys in AsyncStorage — use secure storage.
- Reuse `@repo/types` DTOs instead of redefining request shapes.
- `ios/` and `android/` are generated (CNG) and gitignored — configure via `app.json` and config plugins.

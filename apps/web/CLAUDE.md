# apps/web — Next.js frontend

Next.js 16 App Router, React 19 with the React Compiler (`reactCompiler: true`), Redux Toolkit, axios, socket.io-client, Web Crypto for E2EE, WebRTC for calls. Dev server: `pnpm --filter web dev` → http://localhost:3000 (webpack mode). Built as `output: "standalone"` for Docker.

## Layout

```
src/
  app/
    layout.tsx              StoreProvider → AuthProvider (global)
    page.tsx                redirects to /auth/register
    auth/login, auth/register   multi-step auth screens (public)
    (main)/layout.tsx       ToastProvider → CallProvider (authenticated area)
    (main)/home/page.tsx    main messenger screen: chat list + ChatView; subscribes to newChat, userOnline/Offline, chatKeyUpdated, newMessage, messageUpdated
    (main)/settings/page.tsx  settings sections
    (main)/demo/            UI playground
    api/location/country    route handler: country detection for the phone input
  proxy.ts                  Next.js proxy (middleware): redirects /home and /settings to /auth/login when no auth cookies
  components/               UI by feature: chat, call, auth, settings, home, context-window, modal, online, main, ui
  hooks/                    chat/message/socket/recording logic                → hooks/CLAUDE.md
  lib/                      api client, E2EE, crypto, formatting utils         → lib/CLAUDE.md
  store/                    Redux slices                                       → store/CLAUDE.md
  types/                    chat.ts (Chat, Message, …), navigation.ts
  test/setup.ts, __tests__/  Vitest setup and tests
```

Feature folders with real logic have their own `CLAUDE.md`: `components/chat`, `components/call`, `components/auth`.

## Data flow

1. `lib/api.ts` — axios instance (`NEXT_PUBLIC_API_URL`, default http://localhost:8000, `withCredentials`). On 401 it calls `/auth/refresh` once (queued for parallel requests) and retries.
2. `hooks/useSocket.ts` — one shared socket.io client per tab, cookies sent with the handshake.
3. Server data lives in Redux (`chatsSlice`, `pinnedSlice`); hooks fetch via `api`, subscribe to socket events and dispatch.
4. E2EE happens in the client before anything is sent (`lib/e2ee.ts`, `lib/audioCrypto.ts`).

## Shared code

`@repo/client-core` (`packages/client-core`) is a workspace dependency listed in `next.config.ts` → `transpilePackages`, because it ships TypeScript sources. Logic shared with the Expo app moves there (plan tasks S2–S7).

## Environment

- `NEXT_PUBLIC_API_URL` — API base URL for REST, Socket.IO and upload links (`lib/apiUrl.ts`, `lib/uploads.ts`). Baked in at build time.

## Rules

- `proxy.ts` only checks that cookies exist. Real authorization is the API's job — never trust the client gate.
- Pages orchestrate; business logic goes into hooks or `lib/`. `home/page.tsx` and `MessageInput.tsx` are already large (500–1000+ lines) — extract instead of growing them.
- Never render user content with `dangerouslySetInnerHTML`.
- React Compiler is on: don't add `useMemo`/`useCallback` by reflex; follow the `react-hooks` lint rules.
- Design rules: `design-system/socialnetwork/MASTER.md` and `pages/*.md`.

## Testing

- Unit/component: Vitest + Testing Library (`pnpm --filter web test`, `__tests__/` next to the code).
- E2E: Playwright from the repo root (`pnpm exec playwright test`, specs in `/tests`); it starts the web dev server itself, the API must be running.

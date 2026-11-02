# apps/api — NestJS backend

NestJS 11 on Express, Prisma 7 (`@prisma/adapter-pg`) + PostgreSQL 16, Socket.IO, JWT (passport-jwt), Twilio Verify. Package name: `api-nest`.

## Layout

```
src/
  main.ts              bootstrap: CORS (CLIENT_URL list, credentials), static /uploads, cookie-parser, global ValidationPipe(whitelist, transform)
  app.module.ts        ConfigModule (global, .env or apps/api/.env), ThrottlerModule ("auth" throttler), feature modules
  auth/                phone verification, register/login/refresh/logout, sessions, guards, socket auth → auth/CLAUDE.md
  users/               profile, avatar upload, public encryption key, search                       → users/CLAUDE.md
  chats/               direct chats, membership checks, unread counts, E2EE key rotation           → chats/CLAUDE.md
  messages/            history, send (socket), edit/delete (single + bulk), reactions, pinning      → messages/CLAUDE.md
  realtime/            RealtimeService (server→client emits), UserPresenceService (online/lastSeen) → realtime/CLAUDE.md
  calls/               WebRTC signaling gateway + call history                                    → calls/CLAUDE.md
  media-messages/      photo/file upload                                                          → media-messages/CLAUDE.md
  location/            public country guess for the phone input (`GET /location/country`)         → location/CLAUDE.md
  voice-messages/      voice note upload                                                          → voice-messages/CLAUDE.md
  video-messages/      round video note upload                                                    → video-messages/CLAUDE.md
  prisma/              PrismaModule (global) + PrismaService (Prisma client with the pg adapter)
  common/utils/        mime.utils.ts — MIME → extension map shared by upload services; phone.utils.ts — phone normalization
  generated/prisma/    Prisma client output — generated, never edit or review
prisma/                schema.prisma + migrations                                                → prisma/CLAUDE.md
test/                  Jest e2e specs (auth, chats with mocked services; messages-history, chat-key-envelopes, sessions and phone-verification against the real DB; helpers/) — jest-e2e.json
uploads/               runtime file storage (gitignored, Docker volume api_uploads)
```

## Environment

Read through `ConfigService` (never `process.env` in new code, except gateway decorator options):

| Var | Required | Notes |
|-----|----------|-------|
| `DATABASE_URL` | yes | Also read by `prisma.config.ts` |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | yes | ≥ 32 chars, different from each other — the API refuses to start without `JWT_REFRESH_SECRET` or with the same value |
| `PHONE_VERIFICATION_PROVIDER` | no | `twilio` (default) or `dev` (no SMS, fixed code `000000`; local dev and CI). The API refuses to start with `dev` when `NODE_ENV=production`, or with any other value — see `src/auth/CLAUDE.md` |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` | with `twilio` | Read only when Twilio is the provider; dummy values work if you don't call `/auth/phone-*` |
| `CLIENT_URL` | no | Comma-separated CORS origins, default `http://localhost:3000` |
| `PORT` | no | Default 8000 |
| `NODE_ENV` | no | `production` → secure cookies, stricter auth throttling, dev SMS provider refused |

See `apps/api/.env.example`.

## Request & realtime model

- REST controllers are guarded with `JwtAuthGuard` (reads `Authorization: Bearer` first, then the `auth_token` cookie) and get the user via `@CurrentUser()`.
- All Socket.IO gateways (`ChatsGateway`, `MessagesGateway`, `CallsGateway`) run on the same default namespace. The handshake itself is checked by `SocketAuthService.handshakeMiddleware` (registered via `protectServer` in each gateway's `afterInit`): a client without a valid token gets `connect_error` `{ status: 401 }`. `SocketAuthService.authenticate(client)` resolves the user from the handshake token (`auth.token`, then `Authorization`, then the cookie) — still call it at the start of **every** handler.
- Rooms: `<userId>` (joined on connect) and `<chatId>` (joined via `joinChat` after `ChatsService.assertMember`).
- All server → client broadcasts go through `RealtimeService.emit*`. It is usually called by controllers/gateways after the service returns; `ChatsService` (key rotation) and `UserPresenceService` call it directly. No service imports a gateway.

## Rules

- Controllers thin, logic in services, Prisma only in services. Gateways must not use Prisma directly.
- Every chat-scoped operation must call `ChatsService.assertMember(chatId, userId)` (or an equivalent ownership check) — this is the main IDOR defence.
- Inputs via DTO classes with `class-validator` (shared ones in `packages/types`). Gateway payloads are currently plain typed objects — validate manually.
- Import Prisma via `src/prisma/prisma.service` / `src/prisma/prisma.module`. Never `prisma/...` — it collides with the `prisma` npm package, and webpack then leaves it as an external `require` that fails at runtime.
- Raw SQL only via tagged `$queryRaw\`...\`` (parameterized). Never `$queryRawUnsafe` with user input.
- New upload types: reuse `common/utils/mime.utils.ts`, store under `uploads/<kind>/<chatId>/` with a random filename.
- Upload services return the file's path relative to the API (`/uploads/<kind>/...`), never an absolute URL — the API does not know which host a client reaches it by (web, Android emulator, phone). Clients resolve the path against their own API URL. Rows written before migration `20261031120000_relative_upload_urls` may still hold absolute URLs; clients accept both.

## Testing

- Unit: `pnpm --filter api-nest test` (Jest, `*.spec.ts` next to the code).
- E2E: `pnpm --filter api-nest test:e2e` (needs a running Postgres + env incl. `PHONE_VERIFICATION_PROVIDER=dev`, see CI).
- `lint` only reports; `pnpm --filter api-nest lint:fix` auto-fixes.

## Known gaps

- `ioredis` / `@nest-lab/throttler-storage-redis` are installed but unused: throttling and presence are in-memory, so they don't work across multiple API instances.

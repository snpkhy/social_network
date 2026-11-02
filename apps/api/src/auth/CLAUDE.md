# auth module

Phone-number sign-up/sign-in, JWT issuing/refresh, REST and socket authentication.

## Endpoints (`/auth`)

| Route | Guard | Does |
|-------|-------|------|
| `POST phone-start` | `RateLimitGuard` | Sends an SMS code via Twilio Verify |
| `POST phone-verify` | `RateLimitGuard` | Checks the SMS code |
| `POST register` | — | Creates the user (`UsersService.create`); sets cookies, or returns tokens for native clients |
| `POST login` | `RateLimitGuard` | Phone + password (bcrypt via `PasswordService`); sets cookies, or returns tokens for native clients |
| `POST refresh` | — | Rotates the session's refresh token (see [Sessions](#sessions)). `{ refreshToken }` in the body → uses only it, returns the new pair in the body, sets no cookies. Otherwise reads the `refresh_token` cookie and sets cookies; tokens never go in the body then |
| `POST logout` | — | Revokes the session of the refresh token: `{ refreshToken }` in the body (cookies untouched), otherwise the `refresh_token` cookie (web; native clients never fall back to the cookie) and clears both cookies. Always 200 — an invalid or missing token just revokes nothing |
| `GET sessions` | `JwtAuthGuard` + caller's session active | The user's active sessions (not revoked, refreshed within the refresh TTL): `[{ id, platform, deviceName, createdAt, lastUsedAt, current }]`, newest use first |
| `DELETE sessions/:id` | `JwtAuthGuard` + caller's session active | Revokes one of the user's own sessions; 404 for a foreign, revoked or unknown id (same answer, so ids of other users leak nothing) |

## Sessions

- One `Session` row (`prisma/schema.prisma`) per login on one device: `userId`, `tokenHash` (SHA-256 hex of the **current** refresh token — the token itself is never stored), `platform` (`web` or `mobile`, from `X-Client`), `deviceName` (User-Agent, ≤ 255 chars, client-controlled — display only), `createdAt`, `lastUsedAt` (last refresh), `revokedAt`.
- `register` / `login` create the session; both tokens carry its id as `sid`.
- **Rotation:** every refresh issues a new pair and swaps `tokenHash` with a compare-and-swap (`SessionsService.rotate`: `updateMany where id, tokenHash = presented, revokedAt = null`).
- **Reuse detection:** a validly signed refresh token whose hash is not the session's current one (already rotated, or the loser of two parallel refreshes) revokes the whole session — the thief and the real client both have to log in again. Clients must therefore never run two refreshes with the same token: web serializes them across tabs (`apps/web/src/lib/api.ts`, Web Locks), native clients must single-flight refresh in their token store.
- **Revocation:** `revokedAt` set by logout, `DELETE /auth/sessions/:id` or reuse detection; a revoked session never refreshes again and its open sockets are disconnected (`RealtimeService.disconnectSession`). Access tokens stay stateless — REST keeps accepting them until their `exp` (≤ 15 min), except `/auth/sessions`, which checks that the caller's own session is still active, so a stolen access token cannot revoke the owner's new session.
- **Refresh tokens from before sessions** (no `typ`, no `sid`, lifetime `exp - iat` over one day — old access tokens had the same payload but lived 15 min; valid ≤ 7 days after the deploy) are exchanged once: the refresh creates a session whose id is derived from the token's hash (`legacySessionId` in `auth.service.ts`), so presenting the same token again hits the primary key and counts as reuse. Logout with such a token writes that session as already revoked, so a copy of the token can't be exchanged later. The exchange only works if the previous deploy already signed refresh tokens with a separate `JWT_REFRESH_SECRET` (all compose files and CI do); a deploy that relied on the old fallback logs everyone out once. Delete this path once no such token can still be unexpired.
- Revoked sessions are not cleaned up yet; sessions are deleted with their user (`onDelete: Cascade`).

## Web vs native clients

- Web (Next.js, Expo web) uses only the httpOnly cookies; it never sends an explicit token.
- Native clients send `X-Client: mobile` on `register` / `login` and get `{ accessToken, refreshToken, accessTokenExpiresAt }` in the body with **no** `Set-Cookie`: the iOS/Android cookie jar would otherwise send cookies with every request and shadow the stored token. They refresh with the token in the body; with `X-Client: mobile` and no body token, refresh is refused instead of falling back to a cookie.
- Token precedence everywhere: explicit token first, cookie second. An invalid explicit token gives 401; it does not fall back to the cookie.
- `X-Client` is not in the CORS `allowedHeaders` (`main.ts`), so no browser page can ask for tokens in the body. Keep it that way: the Expo app sends `X-Client: mobile` only on iOS/Android, never in its web build.

## Key files

- `auth-tokens.service.ts` — sign/verify access (15 min) and refresh (7 days) JWTs; separate secrets; `accessTokenExpiresAt` comes from the signed token's `exp`. Claims: access `{ sub, phone, sid, typ: 'access' }`, refresh `{ sub, phone, sid, typ: 'refresh', jti }`; `verifyAccessToken` / `toUser` and `verifyRefreshToken` check `typ`, so one kind is never accepted as the other. `hashToken` — SHA-256 hex for `Session.tokenHash`.
- `sessions.service.ts` — the only Prisma access of the module: create, find, list active, compare-and-swap rotate, revoke. `sessions.controller.ts` — `/auth/sessions`.
- `auth-config.service.ts` — secrets and TTLs. The API refuses to start without `JWT_REFRESH_SECRET` or when it equals `JWT_SECRET` (no fallback).
- `auth-cookie.service.ts` — `auth_token` / `refresh_token` cookies: httpOnly, `sameSite: lax`, `secure` in production.
- `jwt.strategy.ts` + `auth.guard.ts` (`JwtAuthGuard`) — token from `Authorization: Bearer`, then the `auth_token` cookie.
- `current-user.decorator.ts` — `@CurrentUser()` for controllers; the user is `{ id, phone, sessionId }`.
- `socket-auth.service.ts` — token for Socket.IO handshakes: `handshake.auth.token`, then `Authorization`, then the cookie. `handshakeMiddleware` rejects a bad handshake as `connect_error` `{ status: 401 }` (registered once by `protectServer`, which every gateway calls in `afterInit`). The handshake also checks that the token's session is still active, so a revoked session cannot reconnect with its unexpired access token. The user is cached on the socket for the life of the connection: an expired token stays valid on an open socket; a revoked session's sockets are disconnected (`RealtimeService.disconnectSession`). Exported for all gateways.
- `rate-limit.guard.ts` — uses the `auth` throttler from `app.module.ts` (5 req / 15 min in prod, 20 / 5 min otherwise; in-memory).
- `phone-verification.service.ts` — `PHONE_VERIFICATION_SERVICE` token/interface; bound to `TwilioVerifyService`. Swap the binding to mock SMS in tests.

## Rules

- Never return `passwordHash` — strip it before responding.
- Same error message for unknown phone and wrong password.
- New protected REST routes: `@UseGuards(JwtAuthGuard)`. New socket handlers: call `socketAuthService.authenticate(client)` first.

## Known gaps

- `register` does not check that the phone was verified via `phone-verify`; the web verification step is UI-only and doesn't call the API. Anyone can register any phone number.
- Sockets authenticate once, on the handshake: a connected socket is not re-checked against its access token's `exp` (it is disconnected when its session is revoked).
- A refresh whose response never reaches the client (connection dropped after the server rotated) leaves the client with a rotated token; its next refresh counts as reuse and logs it out.

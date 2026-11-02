# auth module

Phone-number sign-up/sign-in, JWT issuing/refresh, REST and socket authentication.

## Endpoints (`/auth`)

| Route | Guard | Does |
|-------|-------|------|
| `POST phone-start` | `RateLimitGuard` | Sends an SMS code through the configured provider (see [Phone verification](#phone-verification)) |
| `POST phone-verify` | `RateLimitGuard` | `{ phone, code, purpose }` → checks the code and returns `{ ok: true, verificationToken }` (see [Phone verification](#phone-verification)) |
| `POST register` | — | Creates the user (`UsersService.create`); sets cookies, or returns tokens for native clients. Optional `verificationToken` (must be a `register` token for the same phone; used up) — not required yet |
| `POST login` | `RateLimitGuard` | Phone + password (bcrypt via `PasswordService`); sets cookies, or returns tokens for native clients |
| `POST refresh` | — | Rotates the session's refresh token (see [Sessions](#sessions)). `{ refreshToken }` in the body → uses only it, returns the new pair in the body, sets no cookies. Otherwise reads the `refresh_token` cookie and sets cookies; tokens never go in the body then |
| `POST logout` | — | Revokes the session of the refresh token: `{ refreshToken }` in the body (cookies untouched), otherwise the `refresh_token` cookie (web; native clients never fall back to the cookie) and clears both cookies. Always 200 — an invalid or missing token just revokes nothing |
| `GET sessions` | `JwtAuthGuard` + caller's session active | The user's active sessions (not revoked, refreshed within the refresh TTL): `[{ id, platform, deviceName, createdAt, lastUsedAt, current }]`, newest use first |
| `DELETE sessions/:id` | `JwtAuthGuard` + caller's session active | Revokes one of the user's own sessions; 404 for a foreign, revoked or unknown id (same answer, so ids of other users leak nothing) |

## Phone verification

- **Provider** (`PHONE_VERIFICATION_SERVICE`, chosen in `phone-verification.provider.ts` by `PHONE_VERIFICATION_PROVIDER`): `twilio` (default when unset) → `TwilioVerifyService`; `dev` → `DevPhoneVerificationService`, which sends no SMS and accepts the fixed code `000000` for any phone (local `.env.example`, `docker-compose.dev.yml`, CI). Any other value, or `dev` with `NODE_ENV=production`, stops the API at startup. Twilio settings are read only when Twilio is selected.
- **Phone format:** `phone-start` / `phone-verify` accept only E.164 (`+` and 7–15 digits, `dto/phone.validation.ts`). `@IsPhoneNumber` alone lets through extensions (`ext. 99`), whose digits normalization would glue onto the number — the token would name a different phone than the one that got the SMS.
- **Token** (`phone-verification-tokens.service.ts`): `phone-verify` returns a JWT with `{ phone, purpose, jti, typ: 'phone_verification' }`, valid 10 minutes. `phone` is normalized (`+` and digits, `common/utils/phone.utils.ts`, same as `User.phone`); `purpose` is `register` or `key_backup_reset`. It is signed with a key derived from `JWT_SECRET` (`AuthConfigService.phoneVerificationTokenSecret`, HMAC with a fixed label), so it is never accepted as an access or refresh token and vice versa.
- **Single use:** `consume(token, { purpose, phone })` checks signature, `exp`, `typ`, purpose and phone, then inserts the `jti` into `UsedPhoneVerificationToken` (primary key, so a replay or a parallel second use fails) and deletes rows whose `expiresAt` has passed. Every failure is the same `400 Invalid or expired verification token`. `release(jti)` gives the token back when the action it was used for changed nothing (register: user creation failed, e.g. username taken — not a later session error). Cleanup and `release` are best-effort and never hide the action's own error. When reusing `consume` (A6b), release only on failures where provably nothing changed.
- **Register** accepts a token but does not require one yet, so today's web (whose code step is UI-only) keeps working; plan task A3b makes it required and switches web. `key_backup_reset` tokens are issued already; plan task A6b consumes them in `POST /users/me/key-backup/reset`.
- API e2e helper: `test/helpers/phone-verification.ts` (`verifyPhone`) runs `phone-start` + `phone-verify` against the dev provider.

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
- `sessions.service.ts` — Prisma access for sessions: create, find, list active, compare-and-swap rotate, revoke. `sessions.controller.ts` — `/auth/sessions`.
- `auth-config.service.ts` — secrets and TTLs. The API refuses to start without `JWT_REFRESH_SECRET` or when it equals `JWT_SECRET` (no fallback).
- `auth-cookie.service.ts` — `auth_token` / `refresh_token` cookies: httpOnly, `sameSite: lax`, `secure` in production.
- `jwt.strategy.ts` + `auth.guard.ts` (`JwtAuthGuard`) — token from `Authorization: Bearer`, then the `auth_token` cookie.
- `current-user.decorator.ts` — `@CurrentUser()` for controllers; the user is `{ id, phone, sessionId }`.
- `socket-auth.service.ts` — token for Socket.IO handshakes: `handshake.auth.token`, then `Authorization`, then the cookie. `handshakeMiddleware` rejects a bad handshake as `connect_error` `{ status: 401 }` (registered once by `protectServer`, which every gateway calls in `afterInit`). The user is cached on the socket for the life of the connection: an expired token stays valid on an open socket; a revoked session's sockets are disconnected (`RealtimeService.disconnectSession`). Exported for all gateways.
- `rate-limit.guard.ts` — uses the `auth` throttler from `app.module.ts` (5 req / 15 min in prod, 20 / 5 min otherwise; in-memory).
- `phone-verification.service.ts` — `PHONE_VERIFICATION_SERVICE` token/interface and the purposes; `phone-verification.provider.ts` binds it (`twilio-verify.service.ts` or `dev-phone-verification.service.ts`). Unit tests provide their own mock for the token.
- `phone-verification-tokens.service.ts` — issue / consume / release `phone-verify` tokens; the module's second Prisma access (`UsedPhoneVerificationToken`).

## Rules

- Never return `passwordHash` — strip it before responding.
- Same error message for unknown phone and wrong password.
- New protected REST routes: `@UseGuards(JwtAuthGuard)`. New socket handlers: call `socketAuthService.authenticate(client)` first.

## Known gaps

- `register` does not require a `phone-verify` token yet (plan task A3b); the web verification step is UI-only and doesn't call the API. Until then anyone can register any phone number.
- `phone-verify` itself is limited only by the in-memory `auth` throttler per IP; Twilio Verify adds its own per-phone attempt limits, the dev provider has none.
- Sockets authenticate once, on the handshake: a connected socket is not re-checked against its access token's `exp` (it is disconnected when its session is revoked).
- A refresh whose response never reaches the client (connection dropped after the server rotated) leaves the client with a rotated token; its next refresh counts as reuse and logs it out.

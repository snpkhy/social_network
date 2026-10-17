# auth module

Phone-number sign-up/sign-in, JWT issuing/refresh, REST and socket authentication.

## Endpoints (`/auth`)

| Route | Guard | Does |
|-------|-------|------|
| `POST phone-start` | `RateLimitGuard` | Sends an SMS code via Twilio Verify |
| `POST phone-verify` | `RateLimitGuard` | Checks the SMS code |
| `POST register` | — | Creates the user (`UsersService.create`), sets cookies |
| `POST login` | `RateLimitGuard` | Phone + password (bcrypt via `PasswordService`), sets cookies |
| `POST refresh` | — | Reads `refresh_token` cookie, issues a new token pair |
| `POST logout` | — | Clears both cookies |

## Key files

- `auth-tokens.service.ts` — sign/verify access (15 min) and refresh (7 days) JWTs; separate secrets.
- `auth-cookie.service.ts` — `auth_token` / `refresh_token` cookies: httpOnly, `sameSite: lax`, `secure` in production.
- `jwt.strategy.ts` + `auth.guard.ts` (`JwtAuthGuard`) — token from `auth_token` cookie or `Authorization: Bearer`.
- `current-user.decorator.ts` — `@CurrentUser()` for controllers.
- `socket-auth.service.ts` — same token resolution for Socket.IO handshakes (cookie header or `authorization`). Exported for all gateways.
- `rate-limit.guard.ts` — uses the `auth` throttler from `app.module.ts` (5 req / 15 min in prod, 20 / 5 min otherwise; in-memory).
- `phone-verification.service.ts` — `PHONE_VERIFICATION_SERVICE` token/interface; bound to `TwilioVerifyService`. Swap the binding to mock SMS in tests.

## Rules

- Never return `passwordHash` — strip it before responding.
- Same error message for unknown phone and wrong password.
- New protected REST routes: `@UseGuards(JwtAuthGuard)`. New socket handlers: call `socketAuthService.authenticate(client)` first.

## Known gaps

- `register` does not check that the phone was verified via `phone-verify`; the web verification step is UI-only and doesn't call the API. Anyone can register any phone number.
- Refresh tokens are stateless: no rotation/revocation list, so `logout` only clears cookies on that client.

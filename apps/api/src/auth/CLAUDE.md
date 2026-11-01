# auth module

Phone-number sign-up/sign-in, JWT issuing/refresh, REST and socket authentication.

## Endpoints (`/auth`)

| Route | Guard | Does |
|-------|-------|------|
| `POST phone-start` | `RateLimitGuard` | Sends an SMS code via Twilio Verify |
| `POST phone-verify` | `RateLimitGuard` | Checks the SMS code |
| `POST register` | — | Creates the user (`UsersService.create`); sets cookies, or returns tokens for native clients |
| `POST login` | `RateLimitGuard` | Phone + password (bcrypt via `PasswordService`); sets cookies, or returns tokens for native clients |
| `POST refresh` | — | `{ refreshToken }` in the body → uses only it, returns the new pair in the body, sets no cookies. Otherwise reads the `refresh_token` cookie and sets cookies; tokens never go in the body then |
| `POST logout` | — | Clears both cookies |

## Web vs native clients

- Web (Next.js, Expo web) uses only the httpOnly cookies; it never sends an explicit token.
- Native clients send `X-Client: mobile` on `register` / `login` and get `{ accessToken, refreshToken, accessTokenExpiresAt }` in the body with **no** `Set-Cookie`: the iOS/Android cookie jar would otherwise send cookies with every request and shadow the stored token. They refresh with the token in the body; with `X-Client: mobile` and no body token, refresh is refused instead of falling back to a cookie.
- Token precedence everywhere: explicit token first, cookie second. An invalid explicit token gives 401; it does not fall back to the cookie.
- `X-Client` is not in the CORS `allowedHeaders` (`main.ts`), so no browser page can ask for tokens in the body. Keep it that way: the Expo app sends `X-Client: mobile` only on iOS/Android, never in its web build.

## Key files

- `auth-tokens.service.ts` — sign/verify access (15 min) and refresh (7 days) JWTs; separate secrets; `accessTokenExpiresAt` comes from the signed token's `exp`.
- `auth-cookie.service.ts` — `auth_token` / `refresh_token` cookies: httpOnly, `sameSite: lax`, `secure` in production.
- `jwt.strategy.ts` + `auth.guard.ts` (`JwtAuthGuard`) — token from `Authorization: Bearer`, then the `auth_token` cookie.
- `current-user.decorator.ts` — `@CurrentUser()` for controllers.
- `socket-auth.service.ts` — token for Socket.IO handshakes: `handshake.auth.token`, then `Authorization`, then the cookie. `handshakeMiddleware` rejects a bad handshake as `connect_error` `{ status: 401 }` (registered once by `protectServer`, which every gateway calls in `afterInit`). The user is cached on the socket for the life of the connection: an expired or revoked token stays valid on an open socket. Exported for all gateways.
- `rate-limit.guard.ts` — uses the `auth` throttler from `app.module.ts` (5 req / 15 min in prod, 20 / 5 min otherwise; in-memory).
- `phone-verification.service.ts` — `PHONE_VERIFICATION_SERVICE` token/interface; bound to `TwilioVerifyService`. Swap the binding to mock SMS in tests.

## Rules

- Never return `passwordHash` — strip it before responding.
- Same error message for unknown phone and wrong password.
- New protected REST routes: `@UseGuards(JwtAuthGuard)`. New socket handlers: call `socketAuthService.authenticate(client)` first.

## Known gaps

- `register` does not check that the phone was verified via `phone-verify`; the web verification step is UI-only and doesn't call the API. Anyone can register any phone number.
- Refresh tokens are stateless: no rotation/revocation list, so `logout` only clears cookies on that client. A native client's refresh token stays valid for 7 days after it logs out (sessions with revocation: plan task A2).
- `JWT_REFRESH_SECRET` falls back to `JWT_SECRET`, and tokens carry no type claim — with the fallback an access token is accepted as a refresh token. Planned for A2: require a separate secret and a `typ` claim.

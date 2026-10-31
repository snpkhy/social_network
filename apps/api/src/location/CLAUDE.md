# location module

Guesses the user's country for the phone input on the sign-in / sign-up screens. Public: it is called before the user is authenticated.

## Endpoint (`/location`)

| Route | Guard | Does |
|-------|-------|------|
| `GET country?refresh=1` | — | `{ countryCode, detected }` with `Cache-Control: private, max-age=…` (1 day when detected, 5 minutes otherwise). `refresh=1` drops the cached result for the caller first |

## Flow (`location.service.ts`)

1. A platform country header (`x-vercel-ip-country`, `cf-ipcountry`, `cloudfront-viewer-country`, `fly-client-country`) wins, no external call.
2. Otherwise the client IP: `x-forwarded-for` (first entry), `x-real-ip`, then the connection address (phones call the API directly). Private addresses are ignored.
3. Lookup via `ipapi.co`, then `ipinfo.io`, 3 s timeout each. With no public IP on a `localhost` host (local dev), the lookup uses the server's own IP.
4. Results are cached in memory per IP: success 24 h, failure 5 min; parallel requests for one IP share one lookup.
5. Nothing detected → `DEFAULT_COUNTRY_CODE` (`UA`) with `detected: false`.

## Rules

- The answer is only a hint for the phone input. Never use it for access decisions: `x-forwarded-for` is client-controlled when the API is not behind a proxy.
- Country codes are any ISO 3166-1 alpha-2 code; clients keep only the ones their phone list supports (web: `apps/web/src/lib/phone/countries.ts`).

## Known gaps

- The cache is in memory, so it is per API instance and lost on restart.
- No rate limit of its own: `refresh=1` with a new spoofed `x-forwarded-for` each time triggers a new external lookup (the same exposure the Next.js route handler had).

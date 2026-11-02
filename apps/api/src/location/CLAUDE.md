# location module

Guesses the user's country for the phone input on the sign-in / sign-up screens. Public: it is called before the user is authenticated.

## Endpoint (`/location`)

| Route | Guard | Does |
|-------|-------|------|
| `GET country?refresh=1` | `LocationRateLimitGuard` (30 / min per connection address) | `{ countryCode, detected }` with `Cache-Control: private, max-age=…` (1 day when detected, 5 minutes otherwise). `refresh=1` drops the cached result for the caller first |

## Flow (`location.service.ts`)

1. A platform country header (`x-vercel-ip-country`, `cf-ipcountry`, `cloudfront-viewer-country`, `fly-client-country`) wins, no external call. Cloudflare's `XX` (unknown) counts as no header.
2. Otherwise the client IP: `x-forwarded-for` (first entry), `x-real-ip`, then the connection address (phones call the API directly). Only values that pass `net.isIP` are used; private addresses are ignored.
3. Lookup via `ipapi.co`, then `ipinfo.io`, 1.4 s timeout each (both fit in the 3 s the web client waits). With no public IP on a `localhost` host (local dev), the lookup uses the server's own IP.
4. Results are cached in memory per IP: success 24 h, failure 5 min, at most 10 000 entries per cache (expired, then oldest entries are dropped); parallel requests for one IP share one lookup.
5. Nothing detected → `DEFAULT_COUNTRY_CODE` (`UA`) with `detected: false`.

## Rules

- The answer is only a hint for the phone input. Never use it for access decisions: `x-forwarded-for` is client-controlled when the API is not behind a proxy.
- Country codes are any ISO 3166-1 alpha-2 code; clients keep only the ones their phone list supports (web: `COUNTRIES` in `packages/client-core/src/phone/countries.ts`).

## Known gaps

- The cache is in memory, so it is per API instance and lost on restart.
- Each new `x-forwarded-for` value is a new external lookup; the rate limit (by connection address, which the client cannot spoof) and the cache cap bound the cost. Behind a proxy, the connection address is the proxy's, so all users share one limit — set Express `trust proxy` before deploying behind one.

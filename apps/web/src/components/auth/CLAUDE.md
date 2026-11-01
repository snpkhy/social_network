# components/auth

- `AuthProvider` — global context (re-exported as `hooks/useAuth`): on non-auth routes loads `api.getMe()` to restore the session (skipped on `/auth/*` to avoid expected 401s); exposes the user, login and logout (`api.logout()`, clears the in-memory chat key caches with `resetChatEncryptionCaches()` → `/auth/login`). The E2EE identity is set up later by `app/(main)/home/page.tsx` (`ensureUserEncryptionIdentity`).
- `ProtectedRoute` — client-side redirect to `/auth/login` when not authenticated.
- `register-steps/` — `StepVerification` (code) → `StepPassword` → `SuccessStep`, after the shared phone step. **`StepVerification` is UI-only and does not call `/auth/phone-start` or `/auth/phone-verify`**; registration works without Twilio.
- `login-steps/` — `StepVerification`, `StepPassword`.
- `shared/` — `AuthLayout`, `AuthStepper`, `PhoneInputStep`, `CountryCodeSelector` (country detection via `lib/phone/detectCountry.ts`: a browser-side lookup on localhost, then the API's `GET /location/country`).

## Rules

- Auth tokens live in httpOnly cookies set by the API — never read, store or pass tokens in JS.
- Wiring real SMS verification needs the API to enforce it in `register` too (see `apps/api/src/auth/CLAUDE.md`).

# users module

User accounts, profile, avatar and public encryption keys. `UsersService` is also used by `auth` to create and look up users.

## Endpoints (`/users`, all `JwtAuthGuard`)

| Route | Does |
|-------|------|
| `GET me` | Current user (no `passwordHash`) |
| `PATCH me` | Update profile (`UpdateProfileDto` from `packages/types`) |
| `PUT me/encryption-key` | Store the user's RSA public key, algorithm and fingerprint (used to wrap chat keys) |
| `POST me/avatar` | Upload avatar (`multipart`, field `file`) |
| `GET search?username=` | Exact username lookup (404 if none) — returns id, username, avatar, presence and public encryption key |

## Key files

- `password.service.ts` — bcrypt hash/compare.
- `avatar-storage.service.ts` — JPEG/PNG/GIF/WebP only, saved to `uploads/avatars/<userId>-<timestamp><ext>` (guessable by design — avatars are public); returns the path relative to the API (`/uploads/avatars/...`).

## Rules

- Never select or return `passwordHash` outside `auth` login.
- Lookups of other users return only public fields (see `findByUsername` select) — never another user's `phone`.
- Phone numbers are normalized to digits (`normalizePhone`) before storing and searching.

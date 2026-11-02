# Prisma schema & migrations

PostgreSQL 16, Prisma 7 with `prisma.config.ts` (reads `DATABASE_URL`). Client is generated to `apps/api/src/generated/prisma` (binary targets: native + `linux-musl-openssl-3.0.x` for Alpine Docker).

## Models

| Model | Purpose |
|-------|---------|
| `User` | Phone (unique, normalized), username (unique), bcrypt hash, avatar (`avatarUrl`), bio, RSA public key + fingerprint, `online` / `lastSeen` |
| `Session` | One login on one device: SHA-256 of the current refresh token (`tokenHash`), `platform`, `deviceName`, `lastUsedAt`, `revokedAt`. Rotation and reuse detection: `src/auth/CLAUDE.md` |
| `UsedPhoneVerificationToken` | `jti` of every used `phone-verify` token (single use), `purpose`, `usedAt`, `expiresAt`; rows past `expiresAt` are deleted on the next use. See `src/auth/CLAUDE.md` |
| `Chat` | `DIRECT` or `GROUP` (no API for groups yet); `activeKeyVersion` for E2EE rotation |
| `ChatMember` | User ↔ chat, `lastReadAt` for unread counts. Unique `(chatId, userId)` |
| `Message` | Encrypted payload (`encryptedPayload`, `encryptionIv`, `encryptionVersion`, `keyVersion`) or media paths (`mediaUrl`, `voiceUrl`, `videoUrl` + durations); `replyToMessageId`, `editedAt`, `deletedAt` (soft delete), optional `callId`. Index `(chatId, createdAt, id)` serves the history cursor |
| `MessageReaction` | Unique `(messageId, userId, emoji)` |
| `ChatKeyEnvelope` | A chat's AES key wrapped for one member at one `keyVersion`. Unique `(chatId, userId, keyVersion)`. `recipientKeyFingerprint` = the member's `encryptionKeyFingerprint` it was wrapped for; `null` for rows created before it was tracked (no backfill — the server cannot know which key they were wrapped for) |
| `PinnedMessage` | `forUserId = null` → pinned for everyone; set → pinned only for that user |
| `Call` | `RINGING → ONGOING → COMPLETED` or `MISSED` / `REJECTED`, `duration` in seconds |
| `Media` | Legacy media registry (`AVATAR`, `IMAGE`, `FILE`, `VOICE`) — not written by current upload flows |

Upload fields (`User.avatarUrl`, `Message.mediaUrl` / `voiceUrl` / `videoUrl`) hold paths relative to the API (`/uploads/...`). Rows that the relative-path migration could not attribute (external avatars, foreign paths) keep their absolute URL — clients accept both.

## Workflow

```bash
cd apps/api
# 1. edit schema.prisma
pnpm exec prisma migrate dev --name <snake_case_change>   # creates prisma/migrations/<timestamp>_<name>/ and regenerates the client
pnpm exec prisma generate                                  # only regenerate the client
pnpm exec prisma migrate deploy                            # apply migrations (Docker/CI do this on start)
pnpm exec prisma studio                                    # browse data
```

## Rules

- Every schema change ships with its migration folder in the same PR. Never edit an already-merged migration — add a new one.
- Don't edit `src/generated/prisma` — regenerate it.
- Destructive changes (dropping/renaming columns with data) need a two-step migration or a data migration note in the PR.
- Data-only migrations (SQL `UPDATE`, no schema change) are fine as their own migration folder: no client regen, and `migrate diff` stays clean. Make them idempotent and touch only rows they can prove belong to the change (e.g. `20261031120000_relative_upload_urls`).
- Update the model table above and the affected module `CLAUDE.md` when models or fields change.

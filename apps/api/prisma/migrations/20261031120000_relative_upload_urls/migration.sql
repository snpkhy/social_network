-- Data migration, no schema change: upload URLs are stored relative to the API
-- (`/uploads/...`) and every client resolves them against its own API URL.
--
-- Rewrites only values the upload services wrote: `http(s)://<host>/uploads/<kind>/...`
-- whose path belongs to the row (avatars: `<userId>-<timestamp><ext>`, messages:
-- `<kind>/<chatId>/<file>`). External URLs, foreign paths and values that are already
-- relative stay as they are; clients keep accepting absolute URLs. Safe to run twice.

UPDATE "User"
SET "avatarUrl" = substring("avatarUrl" FROM '^https?://[^/?#]+(/uploads/avatars/[^/?#]+)$')
WHERE starts_with(
  substring("avatarUrl" FROM '^https?://[^/?#]+(/uploads/avatars/[^/?#]+)$'),
  '/uploads/avatars/' || "id" || '-'
);

UPDATE "Message"
SET "mediaUrl" = substring("mediaUrl" FROM '^https?://[^/?#]+(/uploads/media/[^/?#]+/[^/?#]+)$')
WHERE starts_with(
  substring("mediaUrl" FROM '^https?://[^/?#]+(/uploads/media/[^/?#]+/[^/?#]+)$'),
  '/uploads/media/' || "chatId" || '/'
);

UPDATE "Message"
SET "voiceUrl" = substring("voiceUrl" FROM '^https?://[^/?#]+(/uploads/voice/[^/?#]+/[^/?#]+)$')
WHERE starts_with(
  substring("voiceUrl" FROM '^https?://[^/?#]+(/uploads/voice/[^/?#]+/[^/?#]+)$'),
  '/uploads/voice/' || "chatId" || '/'
);

UPDATE "Message"
SET "videoUrl" = substring("videoUrl" FROM '^https?://[^/?#]+(/uploads/video/[^/?#]+/[^/?#]+)$')
WHERE starts_with(
  substring("videoUrl" FROM '^https?://[^/?#]+(/uploads/video/[^/?#]+/[^/?#]+)$'),
  '/uploads/video/' || "chatId" || '/'
);

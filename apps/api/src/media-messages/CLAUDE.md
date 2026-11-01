# media-messages module

Photo and file messages.

## Endpoint

`POST /media-messages/:chatId` (`JwtAuthGuard`, multipart): `file` (required, max 50 MB), optional `text` (caption), `replyToMessageId`, `tempId`.

## Flow

1. `MediaMessagesService.createMediaMessage` → `assertMember`, then the reply target (if any) must be a message of the same chat (400 otherwise), like `assertReplyTarget` for text messages.
2. `MediaStorageService.storeMedia` validates the MIME type against `common/utils/mime.utils.ts` and writes `uploads/media/<chatId>/<uuid>-<timestamp><ext>`; returns the path relative to the API (`/uploads/media/...`).
3. Creates a `Message` with `mediaUrl`, `keyVersion: 0`. `text` = caption, or the original filename for non-images, or `null` for images without a caption.
4. Controller broadcasts `newMessage` (with `tempId` so the client can replace its optimistic message).

## Gotchas

- **Not end-to-end encrypted** (unlike text, voice and video): the file and caption are stored in plaintext.
- Files are publicly reachable by URL under `/uploads/media/...` with no auth; privacy relies on unguessable filenames.
- The allow-list includes `image/svg+xml`, served from the API origin — SVG can carry scripts. Treat changes here as security-sensitive (`project-security-review`).

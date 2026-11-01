# video-messages module

Round video notes (up to ~60 s).

## Endpoint

`POST /video-messages/:chatId` (`JwtAuthGuard`, multipart): `file` (max 30 MB; MP4/WebM), `durationMs` (int, required), `tempId`, optional `encryptionIv`, `encryptionVersion`, `keyVersion`. No replies yet.

## Flow

Same as voice messages: web encrypts the blob with the chat key → `VideoStorageService` writes `uploads/video/<chatId>/<uuid>-<timestamp><ext>` → `VideoMessagesService.createVideoMessage` (`assertMember`, then `assertChatKeyCurrent` for `keyVersion > 0` — `409 chat_rekey_required` before the file is written) stores `videoUrl` (path relative to the API, `/uploads/video/...`), `videoDurationMs`, `keyVersion` → controller broadcasts `newMessage`.

## Rules

- Ciphertext only on the server; `keyVersion` 0 means plaintext (legacy).

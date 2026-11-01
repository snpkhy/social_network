# voice-messages module

Voice notes (Telegram-style hold-to-record on web).

## Endpoint

`POST /voice-messages/:chatId` (`JwtAuthGuard`, multipart): `file` (max 10 MB; WebM, OGG, MP4, MP3), `durationMs` (int, required), `tempId`, optional `encryptionIv`, `encryptionVersion`, `keyVersion`. No replies yet.

## Flow

1. Web encrypts the recorded blob with the chat's AES key (`useMessageMutations` → `encryptMediaMessage`) and uploads ciphertext.
2. `VoiceStorageService` maps the base MIME type (codec params stripped) to an extension and writes `uploads/voice/<chatId>/<uuid>-<timestamp><ext>` and returns the path relative to the API (`/uploads/voice/...`).
3. `VoiceMessagesService.createVoiceMessage` → `assertMember` → for `keyVersion > 0`, `ChatsService.assertChatKeyCurrent` (`409 chat_rekey_required` before the file is written; the web re-keys and uploads once more) → `Message` with `voiceUrl`, `voiceDurationMs`, `keyVersion`.
4. Controller broadcasts `newMessage`.

## Rules

- The server never sees plaintext audio; keep `keyVersion`/`encryptionIv` round-tripping intact. `keyVersion` 0 means plaintext (legacy messages).

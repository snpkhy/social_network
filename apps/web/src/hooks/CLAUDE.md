# web/src/hooks

| Hook | Responsibility |
|------|----------------|
| `useAuth` | Re-export of the `AuthProvider` context hook (current user, login/logout) |
| `useSocket` | Shared socket.io client (singleton per tab, `withCredentials`) |
| `useChatMessages` | Composes history + subscriptions + mutations for the open chat |
| `useMessageHistory` | Loads the newest page of `GET /messages/:chatId` once per chat (until the chat has a cursor in the store — socket or optimistic messages don't cancel it), decrypts it (incl. reply previews) into `chatsSlice`; `loadOlderMessages()` fetches the next older page with the stored cursor (`hasOlderMessages`, `loadingOlderMessages`) |
| `useMessageSubscriptions` | `joinChat`, listens to `newMessage`, `messageUpdated`, `messageReactionsUpdated` for the open chat and decrypts |
| `useMessageMutations` | Send (socket `sendMessage` with `tempId` for optimistic UI), edit, delete, reactions, voice/video upload (encrypted via `encryptMediaForChat`), photo/file upload (not encrypted). On `chat_rekey_required` (socket `messageSendFailed`, or REST 409 for edits and voice/video) it re-keys and resends once; a second failure or `send_failed` removes the optimistic message and sets `sendError` |
| `usePinnedMessages(chat, userId)` | Loads pins and listens to `pinnedMessagesUpdated`; decrypts each pin's message, because a pinned message may be older than the loaded pages |
| `useDecryptedMedia` | Fetches an encrypted voice/video file and returns a playable object URL plus the container sniffed after decryption (`mimeType`) |
| `useMediaPlayability` | "Can't play on this device" state for a voice/video note (`canPlayType` pre-check, media `error` event, `NotSupportedError` from `play()`) |
| `useVoiceRecorder` / `useVideoRecorder` | `MediaRecorder` lifecycle, hold-to-record, pause/cancel races; format from `pickRecordingMimeType` (MP4 first, WebM fallback) |
| `useSwipeToReply` | Touch swipe gesture → reply |
| `useEmojiPicker` | Emoji picker state and caret-position insertion |
| `useSidebarCollapse` | Sidebar collapse; always expanded under 768 px |

## Rules

- Every `socket.on` in an effect needs a matching `socket.off` in the cleanup, or handlers pile up on re-render.
- Recording hooks own `getUserMedia` tracks — stop tracks on unmount/cancel (see the race guards already in `useVoiceRecorder`).
- Decryption failures must not crash rendering: show a placeholder and keep going.
- Notes are E2EE, so the server can't transcode them: record MP4 (the only format iOS plays) whenever `MediaRecorder` supports it. Don't reorder `VOICE_MIME_CANDIDATES` / `VIDEO_MIME_CANDIDATES` in `lib/recordingFormat.ts` to put WebM first.

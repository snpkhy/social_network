# web/src/hooks

| Hook | Responsibility |
|------|----------------|
| `useAuth` | Re-export of the `AuthProvider` context hook (current user, login/logout) |
| `useSocket` | Shared socket.io client (singleton per tab, `withCredentials`) |
| `useChatMessages` | Composes history + subscriptions + mutations for the open chat |
| `useMessageHistory` | Loads `GET /messages/:chatId` and decrypts into `chatsSlice` |
| `useMessageSubscriptions` | `joinChat`, listens to `newMessage`, `messageUpdated`, `messageReactionsUpdated` for the open chat and decrypts |
| `useMessageMutations` | Send (socket `sendMessage` with `tempId` for optimistic UI), edit, delete, reactions, voice/video upload (encrypted via `encryptMediaForChat`), photo/file upload (not encrypted). On `chat_rekey_required` (socket `messageSendFailed`, or REST 409 for edits and voice/video) it re-keys and resends once; a second failure or `send_failed` removes the optimistic message and sets `sendError` |
| `usePinnedMessages` | Loads pins and listens to `pinnedMessagesUpdated` |
| `useDecryptedMedia` | Fetches an encrypted voice/video file and returns a playable object URL |
| `useVoiceRecorder` / `useVideoRecorder` | `MediaRecorder` lifecycle, hold-to-record, pause/cancel races |
| `useSwipeToReply` | Touch swipe gesture → reply |
| `useEmojiPicker` | Emoji picker state and caret-position insertion |
| `useSidebarCollapse` | Sidebar collapse; always expanded under 768 px |

## Rules

- Every `socket.on` in an effect needs a matching `socket.off` in the cleanup, or handlers pile up on re-render.
- Recording hooks own `getUserMedia` tracks — stop tracks on unmount/cancel (see the race guards already in `useVoiceRecorder`).
- Decryption failures must not crash rendering: show a placeholder and keep going.

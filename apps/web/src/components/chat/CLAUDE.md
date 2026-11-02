# components/chat — messenger UI

| Component | Role |
|-----------|------|
| `ChatView` | Open chat: header, pinned bar, message list, input; wires `useChatMessages`, `usePinnedMessages`. Tapping a pin or a reply quote calls `jumpToMessage` (loads the `around` window when the target is not loaded) and highlights the target for 2 s |
| `SideBar`, `ChatButton` | Chat list (resizable/collapsible sidebar) |
| `ChatHeader` | Peer name, avatar, presence, call buttons |
| `MessageList`, `MessageBubble` | Rendering, grouping, replies, edited/deleted states, context menu. `MessageList` (takes `chatId`; not remounted between chats) scrolls to the bottom the first time a chat's messages render after it is opened, asks for older pages within 200 px of the top (or when the first page doesn't fill the screen) and keeps the scroll anchor when a page is prepended. While a window around an old message is open it asks for newer pages within 200 px of the bottom, skips the "new message → scroll to bottom" behaviour and shows a "to latest" button; it scrolls to the highlighted message in a layout effect (instantly after the window replaced the list) |
| `MediaBubble`, `PhotoViewerModal` | Photos/files and fullscreen viewer |
| `VoiceMessageBubble`, `VideoMessageBubble` | Encrypted voice/round-video playback via `useDecryptedMedia`; "can't play on this device" when the browser can't decode the note (e.g. WebM on iOS) |
| `MessageInput` | Text input, emoji, attachments, hold-to-record voice and video, reply/edit modes (≈1000 lines — extract new parts into hooks or child components) |
| `LiveRecordingWaveform`, `VideoRecorderOverlay` | Recording UI |
| `MessageReactions`, `EmojiPickerPanel` | Reactions |
| `PinnedMessageBar`, `PinConfirmModal` | Pins: up to 4 segments with a Telegram-style indicator; "pin for everyone" vs "only for me" |
| `SelectionToolbar` | Bulk edit/delete in multi-select mode (`selectionSlice`) |

## Rules

- Message text shown here is already decrypted by hooks — components must not call crypto directly.
- Optimistic messages carry `tempId`; keep it when replacing with the server message.
- UI follows the Telegram-like design in `design-system/socialnetwork/pages/chat.md`.

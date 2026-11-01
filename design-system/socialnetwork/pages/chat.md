# Chat — differences from MASTER.md

The chat screen is the right pane of the home layout (MASTER.md §4) or, below 768 px, the whole screen with a back button.

- **Structure, top to bottom:** header (avatar, name, online text "В мережі" `text-sky-500`, call buttons), pinned bar when something is pinned, message list, reply / edit bar, input bar. All inside one glass panel `rounded-[2rem]`.
- **Message list:** bubbles grouped by sender; `mt-1` inside a group, `mt-3` between groups; the first bubble of a group keeps all corners round except the tail. A message reached from a pin or a reply is highlighted with `shadow-[0_0_20px_rgba(139,92,246,.2)]`.
- **Input bar states:** normal; reply (violet bar above the input); edit (`bg-amber-50/60 border-amber-300/60`); voice recording (mic turns into `from-violet-500 to-fuchsia-500`, blinking dot, rose cancel); round video recording (full-screen recorder, `z-[1100]`).
- **Long press / right click** opens the context menu (MASTER.md §5) with a quick-reaction row on top.
- **Feedback:** sending is optimistic; errors use toasts (auto-dismiss 4000 ms, `role="alert"`); there are no read ticks.
- **Not in today's web, so not in the app either:** dark mode, typing indicator, message search.

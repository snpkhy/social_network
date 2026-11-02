# components/call — WebRTC calls

The call state machine lives in `@repo/client-core` (`packages/client-core/src/calls`, shared with the Expo app). `CallProvider` (mounted in `app/(main)/layout.tsx`) is its React binding: it creates one controller with the browser `MediaEngine` (`lib/webMediaEngine.ts`) and a caller lookup through `api.getChat`, attaches it to the shared socket while a user is logged in, reads its state with `useSyncExternalStore`, and owns only UI concerns — the call timer (`elapsed`), the hidden `<audio>` that plays the remote stream, and `CallOverlay`. `useCall()` exposes the controller state plus `startAudioCall` / `startVideoCall` / `acceptCall` / `rejectCall` / `endCall` / `toggleMute` / `toggleCamera`.

## Flow (`createCallController`)

Statuses: `idle → dialing → ongoing` (caller), `idle → incoming → ongoing` (callee); any end, reject, failure or `connectionState` `failed` / `disconnected` / `closed` goes straight back to `idle`.

1. Caller: `getUserMedia` → create offer → emit `call:request { targetUserId, chatId, offer, callType }` → ack `{ callId }`. Hanging up before the ack sends `call:end` once the id arrives.
2. Callee receives `call:incoming` → looks up the caller → `incoming` (`AudioCallModal` / `VideoCallModal`) → `call:accept` with the answer, or `call:reject`. A second call while busy is rejected automatically.
3. ICE candidates go through `call:signal`. Candidates that arrive before the remote description (even before `call:incoming`) are buffered and applied only if they came from the peer.
4. Either side emits `call:end`; the API stores duration and posts a call message in the chat. `call:ended` / `call:rejected` for another call id are ignored.

## Components

`CallOverlay` (in-call UI), `BaseCallModal` (shared modal shell, injects its own keyframes `<style>`), `AudioCallModal`, `VideoCallModal`, `LiquidGlassBackground`.

## Rules

- Signalling and WebRTC changes go into the package (with a unit test in `callController.test.ts`), not into `CallProvider`; browser-only code goes into `lib/webMediaEngine.ts`.
- The controller stops all media tracks and closes the peer connection on end/reject/failure; `CallProvider` calls `controller.reset()` on unmount.
- No TURN server: calls between some networks will fail. ICE servers are `DEFAULT_ICE_SERVERS` in the package; adding TURN needs credentials from env, never hard-coded.
- Server events: see `apps/api/src/calls/CLAUDE.md`.

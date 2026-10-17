# components/call — WebRTC calls

`CallProvider` (mounted in `app/(main)/layout.tsx`) owns all call state: one `RTCPeerConnection` (ICE servers: Google STUN only), local/remote media streams, and the Socket.IO signaling.

## Flow

1. Caller: `getUserMedia` → create offer → emit `call:request { targetUserId, chatId, offer, callType }` → gets `{ callId }`.
2. Callee receives `call:incoming` → `AudioCallModal` / `VideoCallModal` → `call:accept` with the answer, or `call:reject`.
3. ICE candidates and renegotiation go through `call:signal`.
4. Either side emits `call:end`; the API stores duration and posts a call message in the chat.

## Components

`CallOverlay` (in-call UI), `BaseCallModal` (shared modal shell, injects its own keyframes `<style>`), `AudioCallModal`, `VideoCallModal`, `LiquidGlassBackground`.

## Rules

- Always stop all media tracks and close the peer connection on end/reject/unmount.
- No TURN server: calls between some networks will fail. Adding one needs credentials from env, never hard-coded.
- Server events: see `apps/api/src/calls/CLAUDE.md`.

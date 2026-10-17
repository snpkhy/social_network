# calls module

WebRTC signaling over Socket.IO and call history. Media goes peer-to-peer; the server only relays SDP/ICE.

## Socket events (`calls.gateway.ts`)

| Client → server | Server → target user room | Notes |
|-----------------|---------------------------|-------|
| `call:request { targetUserId, chatId, offer, callType }` | `call:incoming` | Both caller and target must be chat members. Creates `Call` (`RINGING`), returns `{ callId }` |
| `call:accept` | `call:accepted` | Status → `ONGOING` |
| `call:reject` | `call:rejected` | Status → `REJECTED` |
| `call:end` | `call:ended` | Completes the call |
| `call:signal` | `call:signal` | Relays ICE candidates / renegotiation |

## CallsService

- `createCall`, `updateCallStatus` (sets `endedAt` for final states).
- `completeCall` computes `duration` and creates a `Message` with `callId` so the call shows up in chat history.

## Rules

- Authenticate on every handler. Any new handler that targets another user must check that both users are members of the chat (as `call:request` does).
- No TURN server is configured (web uses Google STUN only): calls can fail behind symmetric NAT.

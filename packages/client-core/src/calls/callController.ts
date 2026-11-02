import type {
  CallAcceptedPayload,
  CallFinishedPayload,
  CallIncomingPayload,
  CallMediaStream,
  CallPeer,
  CallPeerConnection,
  CallRequestAck,
  CallSignalPayload,
  CallSocket,
  CallStatus,
  CallType,
  IceCandidate,
  IceServer,
  MediaEngine,
  SessionDescription,
} from "./types";

// Google STUN only, no TURN yet (plan task A7): calls between some networks fail.
export const DEFAULT_ICE_SERVERS: IceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

export interface CallState<TStream> {
  status: CallStatus;
  peer: CallPeer | null;
  callType: CallType;
  isMuted: boolean;
  isCameraOff: boolean;
  localStream: TStream | null;
  remoteStream: TStream | null;
}

export interface CallControllerOptions<TStream extends CallMediaStream> {
  media: MediaEngine<TStream>;
  /** Display info of an incoming caller; `null` (or a throw) falls back to `unknownCallerName`. */
  resolvePeer(callerId: string, chatId: string): Promise<CallPeer | null>;
  unknownCallerName: string;
  iceServers?: IceServer[];
  onError?: (message: string, error: unknown) => void;
}

export interface CallController<TStream> {
  getState(): CallState<TStream>;
  subscribe(listener: () => void): () => void;
  /** Starts listening to `call:*` events and emitting through this socket; returns the detach function. */
  attach(socket: CallSocket): () => void;
  startCall(peer: CallPeer, chatId: string, callType: CallType): Promise<void>;
  acceptCall(): Promise<void>;
  rejectCall(): void;
  endCall(): void;
  toggleMute(): void;
  toggleCamera(): void;
  /** Drops the current call locally (media stopped, nothing emitted), e.g. on unmount. */
  reset(): void;
}

// One per call, from `startCall` / `call:incoming` until the call finishes.
// Async steps compare it with the current session, so a call that finished
// while getUserMedia or SDP work was pending cannot come back to life.
interface CallSession<TStream> {
  peerId: string;
  callId: string | null;
  offer: SessionDescription | null;
  pc: CallPeerConnection<TStream> | null;
  localStream: TStream | null;
  accepting: boolean;
  /** We hung up before the server returned the call id: end it once the ack arrives. */
  endWhenAcked: boolean;
}

const INITIAL_STATE: CallState<never> = {
  status: "idle",
  peer: null,
  callType: "audio",
  isMuted: false,
  isCameraOff: false,
  localStream: null,
  remoteStream: null,
};

function stopStream(stream: CallMediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

/**
 * Call signalling state machine over the Socket.IO `call:*` events
 * (`apps/api/src/calls/CLAUDE.md`). WebRTC and media come from the MediaEngine.
 */
export function createCallController<TStream extends CallMediaStream>(
  options: CallControllerOptions<TStream>,
): CallController<TStream> {
  const { media, resolvePeer, unknownCallerName } = options;
  const iceServers = options.iceServers ?? DEFAULT_ICE_SERVERS;
  const onError =
    options.onError ??
    ((message: string, error: unknown) => console.error(message, error));

  let state: CallState<TStream> = INITIAL_STATE;
  const listeners = new Set<() => void>();
  let socket: CallSocket | null = null;
  let session: CallSession<TStream> | null = null;
  // Candidates that arrive before the peer connection has a remote description.
  // The caller's candidates can overtake `call:incoming`, so they are kept even while idle,
  // with their sender: only the peer's own candidates reach the connection.
  let pendingCandidates: { senderId: string; candidate: IceCandidate }[] = [];

  function setState(patch: Partial<CallState<TStream>>): void {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  }

  function newSession(peerId: string): CallSession<TStream> {
    return {
      peerId,
      callId: null,
      offer: null,
      pc: null,
      localStream: null,
      accepting: false,
      endWhenAcked: false,
    };
  }

  function finish(): void {
    const finished = session;
    session = null;
    if (finished) {
      finished.pc?.close();
      stopStream(finished.localStream);
    }
    pendingCandidates = [];
    setState(INITIAL_STATE);
  }

  function createPeerConnection(
    s: CallSession<TStream>,
  ): CallPeerConnection<TStream> {
    return media.createPeerConnection({
      iceServers,
      onIceCandidate: (candidate) => {
        if (session !== s) return;
        socket?.emit("call:signal", {
          targetUserId: s.peerId,
          signal: { type: "candidate", candidate },
        });
      },
      onRemoteStream: (stream) => {
        if (session === s) setState({ remoteStream: stream });
      },
      onConnectionStateChange: (connectionState) => {
        if (session !== s) return;
        if (
          connectionState === "failed" ||
          connectionState === "disconnected" ||
          connectionState === "closed"
        ) {
          // The peer or the network broke.
          finish();
        }
      },
    });
  }

  async function openLocalMedia(
    s: CallSession<TStream>,
    callType: CallType,
  ): Promise<boolean> {
    const stream = await media.getUserMedia({
      audio: true,
      video: callType === "video",
    });
    if (session !== s) {
      stopStream(stream);
      return false;
    }
    s.localStream = stream;
    setState({ localStream: stream });
    const pc = createPeerConnection(s);
    s.pc = pc;
    pc.addStream(stream);
    return true;
  }

  async function drainPendingCandidates(
    s: CallSession<TStream>,
  ): Promise<void> {
    const pc = s.pc;
    if (!pc || !pc.hasRemoteDescription()) return;
    const queue = pendingCandidates;
    pendingCandidates = [];
    for (const { senderId, candidate } of queue) {
      if (senderId !== s.peerId) continue;
      try {
        await pc.addIceCandidate(candidate);
      } catch (err) {
        onError("addIceCandidate failed", err);
      }
    }
  }

  async function startCall(
    peer: CallPeer,
    chatId: string,
    callType: CallType,
  ): Promise<void> {
    if (session || state.status !== "idle") return;
    const sock = socket;
    if (!sock) return;

    const s = newSession(peer.userId);
    session = s;
    setState({ status: "dialing", peer, callType });

    try {
      if (!(await openLocalMedia(s, callType)) || !s.pc) return;
      const offer = await s.pc.createOffer();
      if (session !== s) return;
      await s.pc.setLocalDescription(offer);
      if (session !== s) return;

      sock.emit(
        "call:request",
        { targetUserId: peer.userId, chatId, offer, callType },
        (ack: CallRequestAck | undefined) => {
          if (ack?.callId) {
            if (session === s) {
              s.callId = ack.callId;
            } else if (s.endWhenAcked) {
              sock.emit("call:end", {
                callId: ack.callId,
                targetUserId: s.peerId,
              });
            }
            return;
          }
          onError("call:request failed", ack?.error);
          if (session === s) finish();
        },
      );
    } catch (err) {
      onError("Failed to start call", err);
      if (session === s) finish();
    }
  }

  async function acceptCall(): Promise<void> {
    const s = session;
    const sock = socket;
    if (!sock || !s || state.status !== "incoming") return;
    const { callId, offer } = s;
    if (!callId || !offer || s.accepting) return;
    s.accepting = true;

    try {
      if (!(await openLocalMedia(s, state.callType)) || !s.pc) return;
      await s.pc.setRemoteDescription(offer);
      if (session !== s) return;
      await drainPendingCandidates(s);
      if (session !== s) return;
      const answer = await s.pc.createAnswer();
      if (session !== s) return;
      await s.pc.setLocalDescription(answer);
      if (session !== s) return;

      sock.emit("call:accept", { callId, callerId: s.peerId, answer });
      setState({ status: "ongoing" });
    } catch (err) {
      onError("Failed to accept call", err);
      if (session === s) {
        sock.emit("call:reject", { callId, callerId: s.peerId });
        finish();
      }
    }
  }

  function rejectCall(): void {
    const s = session;
    if (socket && s?.callId) {
      socket.emit("call:reject", { callId: s.callId, callerId: s.peerId });
    }
    finish();
  }

  function endCall(): void {
    const s = session;
    if (s?.callId) {
      socket?.emit("call:end", { callId: s.callId, targetUserId: s.peerId });
    } else if (s) {
      s.endWhenAcked = true;
    }
    finish();
  }

  function toggleMute(): void {
    const stream = session?.localStream;
    if (!stream) return;
    const next = !state.isMuted;
    for (const track of stream.getAudioTracks()) {
      track.enabled = !next;
    }
    setState({ isMuted: next });
  }

  function toggleCamera(): void {
    const stream = session?.localStream;
    if (!stream) return;
    const next = !state.isCameraOff;
    for (const track of stream.getVideoTracks()) {
      track.enabled = !next;
    }
    setState({ isCameraOff: next });
  }

  // Events about another call (a stale or foreign call id) are ignored.
  function isOtherCall(callId: string | undefined): boolean {
    return Boolean(session?.callId && callId && callId !== session.callId);
  }

  async function onIncoming(payload: CallIncomingPayload): Promise<void> {
    if (session) {
      // Busy: one call at a time.
      socket?.emit("call:reject", {
        callId: payload.callId,
        callerId: payload.callerId,
      });
      return;
    }

    const s = newSession(payload.callerId);
    s.callId = payload.callId;
    s.offer = payload.offer ?? null;
    session = s;

    let peer: CallPeer | null = null;
    try {
      peer = await resolvePeer(payload.callerId, payload.chatId);
    } catch (err) {
      onError("Failed to resolve caller info", err);
    }
    // The caller may have hung up while we looked them up.
    if (session !== s) return;
    setState({
      status: "incoming",
      peer: peer ?? { userId: payload.callerId, username: unknownCallerName },
      callType: payload.callType ?? "audio",
    });
  }

  async function onAccepted(payload: CallAcceptedPayload): Promise<void> {
    const s = session;
    const pc = s?.pc;
    if (!s || !pc || state.status !== "dialing" || !payload.answer) return;
    if (isOtherCall(payload.callId)) return;
    try {
      await pc.setRemoteDescription(payload.answer);
      if (session !== s) return;
      await drainPendingCandidates(s);
      if (session !== s) return;
      setState({ status: "ongoing" });
    } catch (err) {
      onError("Failed to apply answer", err);
      if (session === s) finish();
    }
  }

  function onFinished(payload: CallFinishedPayload | undefined): void {
    if (isOtherCall(payload?.callId)) return;
    finish();
  }

  async function onSignal(payload: CallSignalPayload): Promise<void> {
    if (session && payload.senderId !== session.peerId) return;
    const candidate = payload.signal?.candidate;
    if (!candidate) return;
    const pc = session?.pc;
    if (!pc || !pc.hasRemoteDescription()) {
      // No peer connection yet (callee has not accepted) or no remote description yet.
      pendingCandidates.push({ senderId: payload.senderId, candidate });
      return;
    }
    try {
      await pc.addIceCandidate(candidate);
    } catch (err) {
      onError("addIceCandidate failed", err);
    }
  }

  function attach(sock: CallSocket): () => void {
    socket = sock;
    // Payloads come from the server as they are (`apps/api/src/calls/calls.gateway.ts`).
    const handlers: [string, (payload: unknown) => void][] = [
      ["call:incoming", (p) => void onIncoming(p as CallIncomingPayload)],
      ["call:accepted", (p) => void onAccepted(p as CallAcceptedPayload)],
      [
        "call:rejected",
        (p) => onFinished(p as CallFinishedPayload | undefined),
      ],
      ["call:ended", (p) => onFinished(p as CallFinishedPayload | undefined)],
      ["call:signal", (p) => void onSignal(p as CallSignalPayload)],
    ];
    for (const [event, handler] of handlers) sock.on(event, handler);
    return () => {
      for (const [event, handler] of handlers) sock.off(event, handler);
      if (socket === sock) socket = null;
    };
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    attach,
    startCall,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
    reset: finish,
  };
}

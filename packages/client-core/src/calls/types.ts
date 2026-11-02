// Call types shared by every client. WebRTC objects are described structurally,
// so the browser API and react-native-webrtc both fit without DOM types.

export type CallType = "audio" | "video";

/**
 * `dialing` — we called and wait for an answer; `incoming` — someone calls us;
 * `ongoing` — the answer is exchanged (set right after accept, before ICE connects).
 * A finished call goes straight back to `idle`.
 */
export type CallStatus = "idle" | "dialing" | "incoming" | "ongoing";

export interface CallPeer {
  userId: string;
  username: string;
  avatarUrl?: string | null;
}

export interface SessionDescription {
  type: "offer" | "answer" | "pranswer" | "rollback";
  sdp?: string;
}

export interface IceCandidate {
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
}

export interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface CallMediaTrack {
  enabled: boolean;
  stop(): void;
}

export interface CallMediaStream {
  getTracks(): CallMediaTrack[];
  getAudioTracks(): CallMediaTrack[];
  getVideoTracks(): CallMediaTrack[];
}

export type PeerConnectionState =
  "new" | "connecting" | "connected" | "disconnected" | "failed" | "closed";

export interface PeerConnectionOptions<TStream> {
  iceServers: IceServer[];
  onIceCandidate(candidate: IceCandidate): void;
  onRemoteStream(stream: TStream): void;
  onConnectionStateChange(state: PeerConnectionState): void;
}

/** One RTCPeerConnection, wrapped by the platform's MediaEngine. */
export interface CallPeerConnection<TStream> {
  /** Adds every track of the stream. */
  addStream(stream: TStream): void;
  createOffer(): Promise<SessionDescription>;
  createAnswer(): Promise<SessionDescription>;
  setLocalDescription(description: SessionDescription): Promise<void>;
  setRemoteDescription(description: SessionDescription): Promise<void>;
  hasRemoteDescription(): boolean;
  addIceCandidate(candidate: IceCandidate): Promise<void>;
  /** Detaches the handlers and closes the connection. */
  close(): void;
}

/** Platform adapter: browser WebRTC on web, react-native-webrtc on phones. */
export interface MediaEngine<TStream extends CallMediaStream> {
  getUserMedia(constraints: {
    audio: boolean;
    video: boolean;
  }): Promise<TStream>;
  createPeerConnection(
    options: PeerConnectionOptions<TStream>,
  ): CallPeerConnection<TStream>;
}

/** The subset of a Socket.IO client the controller uses. */
export interface CallSocket {
  emit(event: string, ...args: unknown[]): unknown;
  on(event: string, listener: (payload: unknown) => void): unknown;
  off(event: string, listener: (payload: unknown) => void): unknown;
}

// Server → client payloads (`apps/api/src/calls/calls.gateway.ts`).
export interface CallIncomingPayload {
  callId: string;
  chatId: string;
  callerId: string;
  offer?: SessionDescription;
  callType?: CallType;
}

export interface CallAcceptedPayload {
  callId: string;
  answer?: SessionDescription;
}

export interface CallFinishedPayload {
  callId?: string;
}

export interface CallSignalPayload {
  senderId: string;
  signal?: { type?: string; candidate?: IceCandidate };
}

export interface CallRequestAck {
  callId?: string;
  error?: string;
}

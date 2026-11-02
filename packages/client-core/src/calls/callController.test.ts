import { beforeEach, describe, expect, it, vi } from "vitest";

import { createCallController, type CallController } from "./callController";
import type {
  CallMediaTrack,
  CallPeer,
  CallSocket,
  IceCandidate,
  MediaEngine,
  PeerConnectionOptions,
  SessionDescription,
} from "./types";

class FakeTrack implements CallMediaTrack {
  enabled = true;
  stopped = false;
  constructor(readonly kind: "audio" | "video") {}
  stop() {
    this.stopped = true;
  }
}

class FakeStream {
  constructor(readonly tracks: FakeTrack[]) {}
  getTracks() {
    return this.tracks;
  }
  getAudioTracks() {
    return this.tracks.filter((t) => t.kind === "audio");
  }
  getVideoTracks() {
    return this.tracks.filter((t) => t.kind === "video");
  }
}

class FakePeerConnection {
  added: FakeStream[] = [];
  local: SessionDescription | null = null;
  remote: SessionDescription | null = null;
  candidates: IceCandidate[] = [];
  closed = false;
  constructor(readonly options: PeerConnectionOptions<FakeStream>) {}
  addStream(stream: FakeStream) {
    this.added.push(stream);
  }
  async createOffer(): Promise<SessionDescription> {
    return { type: "offer", sdp: "offer-sdp" };
  }
  async createAnswer(): Promise<SessionDescription> {
    return { type: "answer", sdp: "answer-sdp" };
  }
  async setLocalDescription(d: SessionDescription) {
    this.local = d;
  }
  async setRemoteDescription(d: SessionDescription) {
    this.remote = d;
  }
  hasRemoteDescription() {
    return this.remote !== null;
  }
  async addIceCandidate(c: IceCandidate) {
    this.candidates.push(c);
  }
  close() {
    this.closed = true;
  }
}

class FakeMedia implements MediaEngine<FakeStream> {
  streams: FakeStream[] = [];
  pcs: FakePeerConnection[] = [];
  constraints: { audio: boolean; video: boolean }[] = [];
  nextUserMedia: Promise<FakeStream> | null = null;

  getUserMedia(constraints: { audio: boolean; video: boolean }) {
    this.constraints.push(constraints);
    if (this.nextUserMedia) {
      const pending = this.nextUserMedia;
      this.nextUserMedia = null;
      return pending;
    }
    const tracks = [new FakeTrack("audio")];
    if (constraints.video) tracks.push(new FakeTrack("video"));
    const stream = new FakeStream(tracks);
    this.streams.push(stream);
    return Promise.resolve(stream);
  }

  createPeerConnection(options: PeerConnectionOptions<FakeStream>) {
    const pc = new FakePeerConnection(options);
    this.pcs.push(pc);
    return pc;
  }
}

type Listener = (payload: unknown) => void;

class FakeSocket implements CallSocket {
  listeners = new Map<string, Set<Listener>>();
  emitted: {
    event: string;
    payload: unknown;
    ack: ((ack: unknown) => void) | undefined;
  }[] = [];

  emit(event: string, ...args: unknown[]) {
    const [payload, ack] = args;
    this.emitted.push({
      event,
      payload,
      ack: ack as ((ack: unknown) => void) | undefined,
    });
  }
  on(event: string, listener: Listener) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(listener);
  }
  off(event: string, listener: Listener) {
    this.listeners.get(event)?.delete(listener);
  }
  receive(event: string, payload: unknown) {
    for (const listener of this.listeners.get(event) ?? []) {
      listener(payload);
    }
  }
  sent(event: string) {
    return this.emitted.filter((e) => e.event === event);
  }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const BOB: CallPeer = { userId: "bob", username: "Bob" };
const OFFER: SessionDescription = { type: "offer", sdp: "remote-offer" };
const ANSWER: SessionDescription = { type: "answer", sdp: "remote-answer" };
const CANDIDATE: IceCandidate = {
  candidate: "candidate:1",
  sdpMid: "0",
  sdpMLineIndex: 0,
};

describe("createCallController", () => {
  let media: FakeMedia;
  let socket: FakeSocket;
  let resolvePeer: ReturnType<
    typeof vi.fn<(callerId: string, chatId: string) => Promise<CallPeer | null>>
  >;
  let onError: ReturnType<
    typeof vi.fn<(message: string, error: unknown) => void>
  >;
  let controller: CallController<FakeStream>;

  beforeEach(() => {
    media = new FakeMedia();
    socket = new FakeSocket();
    resolvePeer = vi.fn(async (callerId: string) => ({
      userId: callerId,
      username: "Alice",
    }));
    onError = vi.fn();
    controller = createCallController({
      media,
      resolvePeer,
      unknownCallerName: "Unknown",
      onError,
    });
    controller.attach(socket);
  });

  async function dial(callType: "audio" | "video" = "audio") {
    await controller.startCall(BOB, "chat-1", callType);
    const request = socket.sent("call:request")[0]!;
    return request;
  }

  async function ring(payload: Record<string, unknown> = {}) {
    socket.receive("call:incoming", {
      callId: "call-9",
      chatId: "chat-1",
      callerId: "alice",
      offer: OFFER,
      callType: "audio",
      ...payload,
    });
    await flush();
  }

  describe("outgoing call", () => {
    it("dials, connects on the answer and ends", async () => {
      const request = await dial();

      expect(controller.getState()).toMatchObject({
        status: "dialing",
        peer: BOB,
        callType: "audio",
      });
      expect(media.constraints).toEqual([{ audio: true, video: false }]);
      expect(request.payload).toEqual({
        targetUserId: "bob",
        chatId: "chat-1",
        offer: { type: "offer", sdp: "offer-sdp" },
        callType: "audio",
      });
      const pc = media.pcs[0]!;
      expect(pc.added).toEqual([media.streams[0]]);
      expect(pc.local).toEqual({ type: "offer", sdp: "offer-sdp" });

      request.ack!({ callId: "call-1" });
      socket.receive("call:accepted", { callId: "call-1", answer: ANSWER });
      await flush();
      expect(pc.remote).toEqual(ANSWER);
      expect(controller.getState().status).toBe("ongoing");

      controller.endCall();
      expect(socket.sent("call:end")[0]!.payload).toEqual({
        callId: "call-1",
        targetUserId: "bob",
      });
      expect(pc.closed).toBe(true);
      expect(media.streams[0]!.tracks.every((t) => t.stopped)).toBe(true);
      expect(controller.getState()).toMatchObject({
        status: "idle",
        peer: null,
        localStream: null,
      });
    });

    it("asks for the camera on a video call", async () => {
      await dial("video");
      expect(media.constraints).toEqual([{ audio: true, video: true }]);
      expect(controller.getState().callType).toBe("video");
    });

    it("sends its ICE candidates to the peer", async () => {
      await dial();
      media.pcs[0]!.options.onIceCandidate(CANDIDATE);
      expect(socket.sent("call:signal")[0]!.payload).toEqual({
        targetUserId: "bob",
        signal: { type: "candidate", candidate: CANDIDATE },
      });
    });

    it("finishes when the server refuses the request", async () => {
      const request = await dial();
      request.ack!({ error: "Forbidden" });
      expect(onError).toHaveBeenCalledWith("call:request failed", "Forbidden");
      expect(controller.getState().status).toBe("idle");
      expect(media.pcs[0]!.closed).toBe(true);
    });

    it("finishes when the callee rejects", async () => {
      const request = await dial();
      request.ack!({ callId: "call-1" });
      socket.receive("call:rejected", { callId: "call-1" });
      expect(controller.getState().status).toBe("idle");
    });

    it("ends the call once the id arrives when hung up before the ack", async () => {
      const request = await dial();
      controller.endCall();
      expect(socket.sent("call:end")).toHaveLength(0);

      request.ack!({ callId: "call-1" });
      expect(socket.sent("call:end")[0]!.payload).toEqual({
        callId: "call-1",
        targetUserId: "bob",
      });
    });

    it("stops the camera that opens after the call was ended", async () => {
      let resolveMedia!: (stream: FakeStream) => void;
      media.nextUserMedia = new Promise((resolve) => {
        resolveMedia = resolve;
      });
      const started = controller.startCall(BOB, "chat-1", "audio");
      controller.endCall();
      const late = new FakeStream([new FakeTrack("audio")]);
      resolveMedia(late);
      await started;

      expect(late.tracks[0]!.stopped).toBe(true);
      expect(media.pcs).toHaveLength(0);
      expect(socket.sent("call:request")).toHaveLength(0);
      expect(controller.getState().status).toBe("idle");
    });

    it("finishes when getUserMedia fails", async () => {
      media.nextUserMedia = Promise.reject(new Error("NotAllowedError"));
      await controller.startCall(BOB, "chat-1", "audio");
      expect(onError).toHaveBeenCalledWith(
        "Failed to start call",
        expect.any(Error),
      );
      expect(controller.getState().status).toBe("idle");
    });

    it("does not start a second call", async () => {
      await dial();
      await controller.startCall(
        { userId: "carol", username: "Carol" },
        "chat-2",
        "audio",
      );
      expect(socket.sent("call:request")).toHaveLength(1);
      expect(controller.getState().peer).toEqual(BOB);
    });

    it("does nothing without a socket", async () => {
      const detached = createCallController({
        media,
        resolvePeer,
        unknownCallerName: "Unknown",
      });
      await detached.startCall(BOB, "chat-1", "audio");
      expect(detached.getState().status).toBe("idle");
      expect(media.constraints).toHaveLength(0);
    });
  });

  describe("incoming call", () => {
    it("rings with the resolved caller and connects on accept", async () => {
      await ring();
      expect(resolvePeer).toHaveBeenCalledWith("alice", "chat-1");
      expect(controller.getState()).toMatchObject({
        status: "incoming",
        peer: { userId: "alice", username: "Alice" },
        callType: "audio",
      });

      await controller.acceptCall();
      const pc = media.pcs[0]!;
      expect(pc.remote).toEqual(OFFER);
      expect(pc.local).toEqual({ type: "answer", sdp: "answer-sdp" });
      expect(socket.sent("call:accept")[0]!.payload).toEqual({
        callId: "call-9",
        callerId: "alice",
        answer: { type: "answer", sdp: "answer-sdp" },
      });
      expect(controller.getState().status).toBe("ongoing");
    });

    it("applies candidates that arrived before the call and before accept", async () => {
      socket.receive("call:signal", {
        senderId: "alice",
        signal: { candidate: CANDIDATE },
      });
      await ring();
      const second = { ...CANDIDATE, candidate: "candidate:2" };
      socket.receive("call:signal", {
        senderId: "alice",
        signal: { candidate: second },
      });
      await flush();

      await controller.acceptCall();
      expect(media.pcs[0]!.candidates).toEqual([CANDIDATE, second]);
    });

    it("drops candidates from someone else that arrived before the call", async () => {
      socket.receive("call:signal", {
        senderId: "mallory",
        signal: { candidate: CANDIDATE },
      });
      await ring();
      await controller.acceptCall();
      expect(media.pcs[0]!.candidates).toEqual([]);
    });

    it("ignores candidates from someone else during a call", async () => {
      await ring();
      await controller.acceptCall();
      socket.receive("call:signal", {
        senderId: "mallory",
        signal: { candidate: CANDIDATE },
      });
      await flush();
      expect(media.pcs[0]!.candidates).toEqual([]);
    });

    it("opens the camera for a video call", async () => {
      await ring({ callType: "video" });
      await controller.acceptCall();
      expect(media.constraints).toEqual([{ audio: true, video: true }]);
    });

    it("falls back to the unknown caller name", async () => {
      resolvePeer.mockRejectedValueOnce(new Error("offline"));
      await ring();
      expect(controller.getState().peer).toEqual({
        userId: "alice",
        username: "Unknown",
      });
    });

    it("rejects", async () => {
      await ring();
      controller.rejectCall();
      expect(socket.sent("call:reject")[0]!.payload).toEqual({
        callId: "call-9",
        callerId: "alice",
      });
      expect(controller.getState().status).toBe("idle");
    });

    it("rejects a second call while busy", async () => {
      await ring();
      socket.receive("call:incoming", {
        callId: "call-10",
        chatId: "chat-2",
        callerId: "carol",
      });
      await flush();
      expect(socket.sent("call:reject")[0]!.payload).toEqual({
        callId: "call-10",
        callerId: "carol",
      });
      expect(controller.getState().peer).toEqual({
        userId: "alice",
        username: "Alice",
      });
    });

    it("does not ring when the caller hung up while the caller was being resolved", async () => {
      let resolveLookup!: (peer: CallPeer | null) => void;
      resolvePeer.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveLookup = resolve;
        }),
      );
      socket.receive("call:incoming", {
        callId: "call-9",
        chatId: "chat-1",
        callerId: "alice",
        offer: OFFER,
      });
      socket.receive("call:ended", { callId: "call-9" });
      resolveLookup({ userId: "alice", username: "Alice" });
      await flush();
      expect(controller.getState().status).toBe("idle");
    });

    it("rejects and finishes when accept fails", async () => {
      await ring();
      media.nextUserMedia = Promise.reject(new Error("NotAllowedError"));
      await controller.acceptCall();
      expect(socket.sent("call:reject")[0]!.payload).toEqual({
        callId: "call-9",
        callerId: "alice",
      });
      expect(controller.getState().status).toBe("idle");
    });

    it("accepts only once", async () => {
      await ring();
      await Promise.all([controller.acceptCall(), controller.acceptCall()]);
      expect(media.constraints).toHaveLength(1);
      expect(socket.sent("call:accept")).toHaveLength(1);
    });
  });

  describe("during a call", () => {
    beforeEach(async () => {
      await ring({ callType: "video" });
      await controller.acceptCall();
    });

    it("shows the remote stream", () => {
      const remote = new FakeStream([new FakeTrack("audio")]);
      media.pcs[0]!.options.onRemoteStream(remote);
      expect(controller.getState().remoteStream).toBe(remote);
    });

    it("mutes and turns off the camera", () => {
      const [audio, video] = media.streams[0]!.tracks;
      controller.toggleMute();
      expect(audio!.enabled).toBe(false);
      expect(controller.getState().isMuted).toBe(true);
      controller.toggleCamera();
      expect(video!.enabled).toBe(false);
      expect(controller.getState().isCameraOff).toBe(true);
      controller.toggleMute();
      expect(audio!.enabled).toBe(true);
    });

    it("finishes when the connection fails", () => {
      media.pcs[0]!.options.onConnectionStateChange("failed");
      expect(controller.getState().status).toBe("idle");
      expect(media.pcs[0]!.closed).toBe(true);
    });

    it("finishes when the peer ends", () => {
      socket.receive("call:ended", { callId: "call-9" });
      expect(controller.getState()).toMatchObject({
        status: "idle",
        isMuted: false,
        callType: "audio",
      });
      expect(media.streams[0]!.tracks.every((t) => t.stopped)).toBe(true);
    });

    it("ignores an answer when it did not dial", async () => {
      socket.receive("call:accepted", { callId: "call-9", answer: ANSWER });
      await flush();
      expect(media.pcs[0]!.remote).toEqual(OFFER);
    });

    it("ignores the end of another call", () => {
      socket.receive("call:ended", { callId: "call-old" });
      expect(controller.getState().status).toBe("ongoing");
    });

    it("ignores events from a finished call's connection", () => {
      const pc = media.pcs[0]!;
      controller.endCall();
      pc.options.onRemoteStream(new FakeStream([]));
      pc.options.onIceCandidate(CANDIDATE);
      expect(controller.getState().remoteStream).toBeNull();
      expect(socket.sent("call:signal")).toHaveLength(0);
    });

    it("drops the call without signalling on reset", () => {
      controller.reset();
      expect(socket.sent("call:end")).toHaveLength(0);
      expect(controller.getState().status).toBe("idle");
    });
  });

  it("notifies subscribers and stops listening after detach", async () => {
    const listener = vi.fn();
    const unsubscribe = controller.subscribe(listener);
    await ring();
    expect(listener).toHaveBeenCalled();
    unsubscribe();

    const fresh = new FakeSocket();
    const other = createCallController({
      media,
      resolvePeer,
      unknownCallerName: "Unknown",
    });
    const detach = other.attach(fresh);
    detach();
    expect([...fresh.listeners.values()].every((set) => set.size === 0)).toBe(
      true,
    );
  });
});

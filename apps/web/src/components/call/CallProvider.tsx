"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useSocket } from "@/hooks/useSocket";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import CallOverlay from "@/components/call/CallOverlay";

export type CallStatus =
  | "idle"
  | "dialing"
  | "incoming"
  | "ongoing"
  | "ended";

export interface CallPeer {
  userId: string;
  username: string;
  avatarUrl?: string | null;
}

interface CallContextValue {
  status: CallStatus;
  peer: CallPeer | null;
  isMuted: boolean;
  startAudioCall: (peer: CallPeer, chatId: string) => void;
  acceptCall: () => void;
  rejectCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
}

const CallContext = createContext<CallContextValue | null>(null);

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

interface IncomingPayload {
  callId: string;
  chatId: string;
  callerId: string;
  offer?: RTCSessionDescriptionInit;
}

export function CallProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const socketRef = useSocket();

  const [status, setStatus] = useState<CallStatus>("idle");
  const [peer, setPeer] = useState<CallPeer | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const callIdRef = useRef<string | null>(null);
  const peerIdRef = useRef<string | null>(null);
  const pendingOfferRef = useRef<RTCSessionDescriptionInit | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  const cleanup = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.ontrack = null;
      pcRef.current.onicecandidate = null;
      pcRef.current.onconnectionstatechange = null;
      try {
        pcRef.current.close();
      } catch {
        /* noop */
      }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
    callIdRef.current = null;
    peerIdRef.current = null;
    pendingOfferRef.current = null;
    pendingCandidatesRef.current = [];
    setIsMuted(false);
  }, []);

  const finishCall = useCallback(() => {
    cleanup();
    setStatus("idle");
    setPeer(null);
  }, [cleanup]);

  const createPeerConnection = useCallback(
    (targetUserId: string) => {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

      pc.onicecandidate = (event) => {
        if (event.candidate && socketRef.current) {
          socketRef.current.emit("call:signal", {
            targetUserId,
            signal: { type: "candidate", candidate: event.candidate.toJSON() },
          });
        }
      };

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (stream) {
          remoteStreamRef.current = stream;
          if (remoteAudioRef.current) {
            remoteAudioRef.current.srcObject = stream;
            void remoteAudioRef.current.play().catch(() => {
              /* autoplay may be blocked; user gesture from accept/start covers most cases */
            });
          }
        }
      };

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        if (state === "failed" || state === "disconnected" || state === "closed") {
          // Treat as ended; the peer or network broke.
          finishCall();
        }
      };

      return pc;
    },
    [finishCall, socketRef],
  );

  const drainPendingCandidates = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc || !pc.remoteDescription) return;
    const queue = pendingCandidatesRef.current;
    pendingCandidatesRef.current = [];
    for (const c of queue) {
      try {
        await pc.addIceCandidate(c);
      } catch (err) {
        console.error("addIceCandidate failed", err);
      }
    }
  }, []);

  const startAudioCall = useCallback(
    async (target: CallPeer, chatId: string) => {
      if (status !== "idle") return;
      const socket = socketRef.current;
      if (!socket) return;

      setPeer(target);
      setStatus("dialing");
      peerIdRef.current = target.userId;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false,
        });
        localStreamRef.current = stream;

        const pc = createPeerConnection(target.userId);
        pcRef.current = pc;
        for (const track of stream.getTracks()) {
          pc.addTrack(track, stream);
        }

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        socket.emit(
          "call:request",
          {
            targetUserId: target.userId,
            chatId,
            offer,
          },
          (ack: { callId?: string; error?: string }) => {
            if (ack?.callId) {
              callIdRef.current = ack.callId;
            } else {
              console.error("call:request failed", ack?.error);
              finishCall();
            }
          },
        );
      } catch (err) {
        console.error("Failed to start call", err);
        finishCall();
      }
    },
    [createPeerConnection, finishCall, socketRef, status],
  );

  const acceptCall = useCallback(async () => {
    const socket = socketRef.current;
    const callerId = peerIdRef.current;
    const callId = callIdRef.current;
    const offer = pendingOfferRef.current;
    if (!socket || !callerId || !callId || !offer) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });
      localStreamRef.current = stream;

      const pc = createPeerConnection(callerId);
      pcRef.current = pc;
      for (const track of stream.getTracks()) {
        pc.addTrack(track, stream);
      }

      await pc.setRemoteDescription(offer);
      await drainPendingCandidates();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socket.emit("call:accept", {
        callId,
        callerId,
        answer,
      });

      setStatus("ongoing");
    } catch (err) {
      console.error("Failed to accept call", err);
      const callerIdSnapshot = peerIdRef.current;
      if (socket && callId && callerIdSnapshot) {
        socket.emit("call:reject", { callId, callerId: callerIdSnapshot });
      }
      finishCall();
    }
  }, [createPeerConnection, drainPendingCandidates, finishCall, socketRef]);

  const rejectCall = useCallback(() => {
    const socket = socketRef.current;
    const callId = callIdRef.current;
    const callerId = peerIdRef.current;
    if (socket && callId && callerId) {
      socket.emit("call:reject", { callId, callerId });
    }
    finishCall();
  }, [finishCall, socketRef]);

  const endCall = useCallback(() => {
    const socket = socketRef.current;
    const callId = callIdRef.current;
    const targetUserId = peerIdRef.current;
    if (socket && callId && targetUserId) {
      socket.emit("call:end", { callId, targetUserId });
    }
    finishCall();
  }, [finishCall, socketRef]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !isMuted;
    for (const track of stream.getAudioTracks()) {
      track.enabled = !next;
    }
    setIsMuted(next);
  }, [isMuted]);

  // Socket listeners
  useEffect(() => {
    if (!user) return;
    const socket = socketRef.current;
    if (!socket) return;

    const onIncoming = async (payload: IncomingPayload) => {
      // Drop if already busy
      if (pcRef.current || status !== "idle") {
        socket.emit("call:reject", {
          callId: payload.callId,
          callerId: payload.callerId,
        });
        return;
      }

      callIdRef.current = payload.callId;
      peerIdRef.current = payload.callerId;
      pendingOfferRef.current = payload.offer ?? null;

      // Resolve caller display info via the chat
      let resolved: CallPeer = {
        userId: payload.callerId,
        username: "Виклик",
      };
      try {
        const chat = await api.getChat(payload.chatId);
        const member = chat?.members?.find(
          (m: { userId: string }) => m.userId === payload.callerId,
        );
        if (member?.user) {
          resolved = {
            userId: payload.callerId,
            username: member.user.username ?? "Виклик",
            avatarUrl: member.user.avatarUrl ?? null,
          };
        }
      } catch (err) {
        console.error("Failed to resolve caller info", err);
      }

      setPeer(resolved);
      setStatus("incoming");
    };

    const onAccepted = async (payload: {
      callId: string;
      answer?: RTCSessionDescriptionInit;
    }) => {
      const pc = pcRef.current;
      if (!pc || !payload.answer) return;
      try {
        await pc.setRemoteDescription(payload.answer);
        await drainPendingCandidates();
        setStatus("ongoing");
      } catch (err) {
        console.error("Failed to apply answer", err);
        finishCall();
      }
    };

    const onRejected = () => {
      finishCall();
    };

    const onEnded = () => {
      finishCall();
    };

    const onSignal = async (payload: {
      senderId: string;
      signal: { type?: string; candidate?: RTCIceCandidateInit };
    }) => {
      if (peerIdRef.current && payload.senderId !== peerIdRef.current) return;
      const candidate = payload.signal?.candidate;
      if (!candidate) return;
      const pc = pcRef.current;
      if (!pc) {
        // Buffer until callee accepts and the peer connection exists
        pendingCandidatesRef.current.push(candidate);
        return;
      }
      if (!pc.remoteDescription) {
        pendingCandidatesRef.current.push(candidate);
        return;
      }
      try {
        await pc.addIceCandidate(candidate);
      } catch (err) {
        console.error("addIceCandidate failed", err);
      }
    };

    socket.on("call:incoming", onIncoming);
    socket.on("call:accepted", onAccepted);
    socket.on("call:rejected", onRejected);
    socket.on("call:ended", onEnded);
    socket.on("call:signal", onSignal);

    return () => {
      socket.off("call:incoming", onIncoming);
      socket.off("call:accepted", onAccepted);
      socket.off("call:rejected", onRejected);
      socket.off("call:ended", onEnded);
      socket.off("call:signal", onSignal);
    };
  }, [drainPendingCandidates, finishCall, socketRef, status, user]);

  useEffect(() => () => cleanup(), [cleanup]);

  const value = useMemo<CallContextValue>(
    () => ({
      status,
      peer,
      isMuted,
      startAudioCall,
      acceptCall,
      rejectCall,
      endCall,
      toggleMute,
    }),
    [
      acceptCall,
      endCall,
      isMuted,
      peer,
      rejectCall,
      startAudioCall,
      status,
      toggleMute,
    ],
  );

  return (
    <CallContext.Provider value={value}>
      {children}
      <audio ref={remoteAudioRef} autoPlay playsInline hidden />
      <CallOverlay />
    </CallContext.Provider>
  );
}

export function useCall(): CallContextValue {
  const ctx = useContext(CallContext);
  if (!ctx) {
    throw new Error("useCall must be used within a CallProvider");
  }
  return ctx;
}

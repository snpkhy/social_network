"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  createCallController,
  type CallPeer,
  type CallState,
} from "@repo/client-core";
import { useSocket } from "@/hooks/useSocket";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { webMediaEngine } from "@/lib/webMediaEngine";
import CallOverlay from "@/components/call/CallOverlay";

export type { CallPeer, CallStatus } from "@repo/client-core";

interface CallContextValue extends CallState<MediaStream> {
  elapsed: number;
  startAudioCall: (peer: CallPeer, chatId: string) => void;
  startVideoCall: (peer: CallPeer, chatId: string) => void;
  acceptCall: () => void;
  rejectCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  toggleCamera: () => void;
}

const CallContext = createContext<CallContextValue | null>(null);

const UNKNOWN_CALLER_NAME = "Виклик";

// Caller display info comes from the chat the call belongs to.
async function resolveCaller(callerId: string, chatId: string): Promise<CallPeer | null> {
  const chat = await api.getChat(chatId);
  const member = chat?.members?.find(
    (m: { userId: string }) => m.userId === callerId,
  );
  if (!member?.user) return null;
  return {
    userId: callerId,
    username: member.user.username ?? UNKNOWN_CALLER_NAME,
    avatarUrl: member.user.avatarUrl ?? null,
  };
}

function createWebCallController() {
  return createCallController<MediaStream>({
    media: webMediaEngine,
    resolvePeer: resolveCaller,
    unknownCallerName: UNKNOWN_CALLER_NAME,
  });
}

// React binding of the call state machine from @repo/client-core:
// the controller owns signalling and WebRTC, this component owns the UI.
export function CallProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const socketRef = useSocket();
  const [controller] = useState(createWebCallController);
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getState,
  );
  const [elapsed, setElapsed] = useState(0);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  // Socket listeners
  useEffect(() => {
    if (!user) return;
    const socket = socketRef.current;
    if (!socket) return;
    return controller.attach(socket);
  }, [controller, socketRef, user]);

  useEffect(() => () => controller.reset(), [controller]);

  // Remote audio plays through a hidden element (video calls also render it in VideoCallModal).
  const { remoteStream, status } = state;
  useEffect(() => {
    const audio = remoteAudioRef.current;
    if (!audio) return;
    audio.srcObject = remoteStream;
    if (remoteStream) {
      void audio.play().catch(() => {
        /* autoplay may be blocked; user gesture from accept/start covers most cases */
      });
    }
  }, [remoteStream]);

  // Call timer interval
  useEffect(() => {
    if (status !== "ongoing") return;

    const startedAt = Date.now();
    const id = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => {
      window.clearInterval(id);
      setElapsed(0);
    };
  }, [status]);

  const value: CallContextValue = {
    ...state,
    elapsed,
    startAudioCall: (peer, chatId) => void controller.startCall(peer, chatId, "audio"),
    startVideoCall: (peer, chatId) => void controller.startCall(peer, chatId, "video"),
    acceptCall: () => void controller.acceptCall(),
    rejectCall: controller.rejectCall,
    endCall: controller.endCall,
    toggleMute: controller.toggleMute,
    toggleCamera: controller.toggleCamera,
  };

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

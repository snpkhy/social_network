"use client";

import { useState, useEffect } from "react";
import { Mic, MicOff, PhoneOff, Maximize2 } from "lucide-react";
import { useCall } from "@/components/call/CallProvider";
import BaseCallModal from "@/components/call/BaseCallModal";
import AudioCallModal from "@/components/call/AudioCallModal";
import VideoCallModal from "@/components/call/VideoCallModal";
import { getAvatarColorClass } from "@/lib/avatarColors";
import { initialsFromUsername } from "@/lib/userDisplay";

function formatDuration(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (totalSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function MinimizedCallContent({ onExpand }: { onExpand: () => void }) {
  const { status, peer, isMuted, toggleMute, endCall } = useCall();
  const [elapsed, setElapsed] = useState(0);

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

  if (!peer) return null;

  const initials = initialsFromUsername(peer.username);
  const colorClass = getAvatarColorClass(peer.username);

  let subtitle = "";
  if (status === "incoming") subtitle = "Виклик…";
  else if (status === "dialing") subtitle = "Дзвінок…";
  else if (status === "ongoing") subtitle = formatDuration(elapsed);

  return (
    <div className="w-full flex items-center justify-between gap-4 text-white">
      {/* Small Avatar with spinning border */}
      <div className="relative p-[1.5px] rounded-full overflow-hidden shrink-0">
        <div className="absolute inset-0 bg-[conic-gradient(from_0deg,rgba(168,85,247,0.75)_0deg,rgba(236,72,153,0.6)_120deg,rgba(139,92,246,0.65)_240deg,rgba(168,85,247,0.75)_360deg)] animate-spin-conic" />
        <div
          className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center text-xs font-semibold shadow-inner border border-white/60 ${colorClass}`}
        >
          {initials}
        </div>
      </div>

      {/* Info Column */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate leading-tight">{peer.username}</p>
        <p className="text-xs text-white/60 font-light truncate">{subtitle}</p>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 shrink-0 z-10">
        {status === "ongoing" && (
          <button
            type="button"
            onClick={toggleMute}
            className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer transition hover:scale-105 active:scale-95 ${
              isMuted
                ? "bg-white text-gray-900 border-white"
                : "bg-white/25 hover:bg-white/35 border-white/40 text-white"
            }`}
            aria-label="Мікрофон"
          >
            {isMuted ? <MicOff size={14} /> : <Mic size={14} />}
          </button>
        )}
        <button
          type="button"
          onClick={endCall}
          className="w-9 h-9 rounded-full bg-gradient-to-br from-rose-500 to-rose-600 border border-rose-400/30 shadow-[0_2px_8px_rgba(244,63,94,0.2)] hover:shadow-[0_4px_12px_rgba(244,63,94,0.3)] text-white hover:scale-105 active:scale-95 transition flex items-center justify-center cursor-pointer"
          aria-label="Завершити"
        >
          <PhoneOff size={14} />
        </button>
        <button
          type="button"
          onClick={onExpand}
          className="w-9 h-9 rounded-full bg-white/25 hover:bg-white/35 border border-white/40 text-white hover:scale-105 active:scale-95 transition flex items-center justify-center cursor-pointer"
          aria-label="Розгорнути"
        >
          <Maximize2 size={14} />
        </button>
      </div>
    </div>
  );
}

export default function CallOverlay() {
  const { status, callType, peer, isCameraOff } = useCall();
  const [isMinimized, setIsMinimized] = useState(false);

  // Auto-expand if the call ends or status transitions to idle
  useEffect(() => {
    if (status === "idle") {
      setIsMinimized(false);
    }
  }, [status]);

  if (status === "idle" || !peer) {
    return null;
  }

  // If minimized, display compact layout for both video and audio
  if (isMinimized) {
    return (
      <BaseCallModal status={status} containerClassName="w-[320px] md:w-[360px] max-w-[95vw] p-4">
        <MinimizedCallContent onExpand={() => setIsMinimized(false)} />
      </BaseCallModal>
    );
  }

  if (callType === "video") {
    const isCameraOn = status === "ongoing" && !isCameraOff;
    return (
      <BaseCallModal
        status={status}
        onMinimize={() => setIsMinimized(true)}
        containerClassName={
          isCameraOn
            ? "w-[580px] md:w-[680px] max-w-[95vw]"
            : "w-[480px] md:w-[580px] max-w-[95vw]"
        }
      >
        <VideoCallModal />
      </BaseCallModal>
    );
  }

  return (
    <BaseCallModal
      status={status}
      onMinimize={() => setIsMinimized(true)}
      containerClassName="w-[480px] md:w-[580px] max-w-[95vw]"
    >
      <AudioCallModal />
    </BaseCallModal>
  );
}



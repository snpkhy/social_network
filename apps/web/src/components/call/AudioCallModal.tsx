"use client";

import { useEffect, useState } from "react";
import { Mic, MicOff, Phone, PhoneOff, Volume2 } from "lucide-react";
import { useCall } from "@/components/call/CallProvider";
import { getAvatarColorClass } from "@/lib/avatarColors";
import { initialsFromUsername } from "@/lib/userDisplay";

function formatDuration(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (totalSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export default function AudioCallModal() {
  const {
    status,
    peer,
    isMuted,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
  } = useCall();

  const [elapsed, setElapsed] = useState(0);
  const [isSpeakerActive, setIsSpeakerActive] = useState(false);

  useEffect(() => {
    if (status !== "ongoing") {
      return;
    }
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
  if (status === "incoming") subtitle = "Вхідний дзвінок…";
  else if (status === "dialing") subtitle = "Дзвінок…";
  else if (status === "ongoing") subtitle = formatDuration(elapsed);

  return (
    <>
      {/* Rotating Conic Avatar Ring Wrapper */}
      <div className="relative mt-2 mb-4 shrink-0">
        {/* Rotating Conic Avatar Ring */}
        <div className="relative p-[3px] rounded-full overflow-hidden">
          <div className="absolute inset-0 bg-[conic-gradient(from_0deg,rgba(168,85,247,0.75)_0deg,rgba(236,72,153,0.6)_120deg,rgba(139,92,246,0.65)_240deg,rgba(168,85,247,0.75)_360deg)] animate-spin-conic" />
          <div
            className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center text-3xl font-semibold shadow-inner border-[2px] border-white/60 ${colorClass}`}
          >
            {initials}
          </div>
        </div>
        {/* Online Indicator */}
        <div className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white/90 z-20 shadow-sm" />
      </div>

      {/* Username */}
      <h2 className="text-xl font-medium tracking-wide drop-shadow-sm">{peer.username}</h2>

      {/* Status Row */}
      <div className="flex items-center gap-2 mt-1.5 mb-4">
        <div className="w-1.5 h-1.5 rounded-full bg-white/80 animate-pulse-dot" />
        <span className="text-xs text-white/70 tracking-wide font-light">{subtitle}</span>
      </div>

      {/* Animated Waveform Indicator */}
      {status === "ongoing" && (
        <div className="flex items-center gap-1.5 h-8 my-3 justify-center" aria-hidden="true">
          {[0.1, 0.2, 0.3, 0.4, 0.5, 0.4, 0.3, 0.2, 0.1].map((delay, index) => (
            <div
              key={index}
              style={{ animationDelay: `${delay}s` }}
              className="w-[3px] rounded-full bg-white/40 animate-wave h-1"
            />
          ))}
        </div>
      )}

      {/* Divider */}
      <div className="w-full h-[0.5px] bg-white/20 my-4" />

      {/* Action Buttons Row */}
      {status === "incoming" ? (
        <div className="flex gap-8 items-center justify-center w-full mt-2">
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={rejectCall}
              className="w-14 h-14 rounded-full bg-gradient-to-br from-rose-500 to-rose-600 border border-rose-400/30 shadow-[0_4px_12px_rgba(244,63,94,0.25)] hover:shadow-[0_6px_18px_rgba(244,63,94,0.35)] text-white hover:scale-108 active:scale-95 transition flex items-center justify-center cursor-pointer"
              aria-label="Відхилити"
            >
              <PhoneOff size={22} />
            </button>
            <span className="text-[10px] text-white/50 font-light tracking-wide">Відхилити</span>
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={acceptCall}
              className="w-14 h-14 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 border border-emerald-400/35 shadow-[0_4px_12px_rgba(16,185,129,0.25)] hover:shadow-[0_6px_18px_rgba(16,185,129,0.35)] text-white hover:scale-108 active:scale-95 transition flex items-center justify-center cursor-pointer"
              aria-label="Прийняти"
            >
              <Phone size={22} />
            </button>
            <span className="text-[10px] text-white/50 font-light tracking-wide">Прийняти</span>
          </div>
        </div>
      ) : (
        <div className="flex gap-7 items-end justify-center w-full mt-2">
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={toggleMute}
              disabled={status !== "ongoing"}
              className={`w-13 h-13 rounded-full border transition-all flex items-center justify-center cursor-pointer shadow-md ${
                isMuted
                  ? "bg-white text-gray-900 border-white"
                  : "bg-white/25 hover:bg-white/35 border-white/40 text-white"
              } disabled:opacity-40 disabled:cursor-not-allowed hover:scale-107 active:scale-95`}
              aria-label={isMuted ? "Увімкнути мікрофон" : "Вимкнути мікрофон"}
            >
              {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
            </button>
            <span className="text-[10px] text-white/50 font-light tracking-wide">Мікрофон</span>
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={endCall}
              className="w-15 h-15 rounded-full bg-gradient-to-br from-rose-500 to-rose-600 border border-rose-400/30 shadow-[0_4px_12px_rgba(244,63,94,0.25)] hover:shadow-[0_6px_18px_rgba(244,63,94,0.35)] text-white hover:scale-108 active:scale-95 transition flex items-center justify-center cursor-pointer"
              aria-label="Завершити"
            >
              <PhoneOff size={24} />
            </button>
            <span className="text-[10px] text-white/50 font-light tracking-wide">Завершити</span>
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsSpeakerActive(!isSpeakerActive)}
              disabled={status !== "ongoing"}
              className={`w-13 h-13 rounded-full border transition-all flex items-center justify-center cursor-pointer shadow-md ${
                isSpeakerActive
                  ? "bg-white text-gray-900 border-white"
                  : "bg-white/25 hover:bg-white/35 border-white/40 text-white"
              } disabled:opacity-40 disabled:cursor-not-allowed hover:scale-107 active:scale-95`}
              aria-label="Динамік"
            >
              <Volume2 size={20} className={isSpeakerActive ? "" : "opacity-75"} />
            </button>
            <span className="text-[10px] text-white/50 font-light tracking-wide">Динамік</span>
          </div>
        </div>
      )}
    </>
  );
}

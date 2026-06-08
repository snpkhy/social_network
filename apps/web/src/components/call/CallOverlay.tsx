"use client";

import { useEffect, useState } from "react";
import { Mic, MicOff, Phone, PhoneOff } from "lucide-react";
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

export default function CallOverlay() {
  const { status, peer, isMuted, acceptCall, rejectCall, endCall, toggleMute } =
    useCall();

  const [elapsed, setElapsed] = useState(0);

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

  if (status === "idle" || !peer) {
    return null;
  }

  const initials = initialsFromUsername(peer.username);
  const colorClass = getAvatarColorClass(peer.username);

  let subtitle = "";
  if (status === "incoming") subtitle = "Вхідний дзвінок…";
  else if (status === "dialing") subtitle = "Дзвінок…";
  else if (status === "ongoing") subtitle = formatDuration(elapsed);

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/70 backdrop-blur-md">
      <div className="w-[min(90vw,420px)] rounded-3xl bg-white/10 border border-white/20 backdrop-blur-2xl shadow-2xl p-8 flex flex-col items-center text-white">
        {peer.avatarUrl ? (
          <img
            src={peer.avatarUrl}
            alt={peer.username}
            className="w-28 h-28 rounded-full object-cover shadow-xl border-2 border-white/20"
          />
        ) : (
          <div
            className={`w-28 h-28 ${colorClass} rounded-full flex items-center justify-center text-3xl font-semibold shadow-xl`}
          >
            {initials}
          </div>
        )}

        <h2 className="mt-6 text-2xl font-semibold">{peer.username}</h2>
        <p className="mt-2 text-sm text-white/70">{subtitle}</p>

        <div className="mt-10 flex items-center justify-center gap-6">
          {status === "incoming" ? (
            <>
              <button
                type="button"
                onClick={rejectCall}
                className="w-16 h-16 rounded-full bg-rose-500 hover:bg-rose-600 transition flex items-center justify-center shadow-lg"
                aria-label="Відхилити"
              >
                <PhoneOff size={26} />
              </button>
              <button
                type="button"
                onClick={acceptCall}
                className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-600 transition flex items-center justify-center shadow-lg"
                aria-label="Прийняти"
              >
                <Phone size={26} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleMute}
                disabled={status !== "ongoing"}
                className={`w-14 h-14 rounded-full transition flex items-center justify-center shadow-lg ${
                  isMuted
                    ? "bg-white text-gray-900"
                    : "bg-white/20 hover:bg-white/30"
                } disabled:opacity-40 disabled:cursor-not-allowed`}
                aria-label={isMuted ? "Увімкнути мікрофон" : "Вимкнути мікрофон"}
              >
                {isMuted ? <MicOff size={22} /> : <Mic size={22} />}
              </button>
              <button
                type="button"
                onClick={endCall}
                className="w-16 h-16 rounded-full bg-rose-500 hover:bg-rose-600 transition flex items-center justify-center shadow-lg"
                aria-label="Завершити"
              >
                <PhoneOff size={26} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

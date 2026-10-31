"use client";

import { useEffect, useState, useRef } from "react";
import { Mic, MicOff, Phone, PhoneOff, Video as VideoIcon, VideoOff, Volume2 } from "lucide-react";
import { useCall } from "@/components/call/CallProvider";
import { getAvatarColorClass } from "@/lib/avatarColors";
import { initialsFromUsername } from "@/lib/userDisplay";
import { resolveUploadUrl } from "@/lib/uploads";
import { formatDuration } from "@/lib/duration";

export default function VideoCallModal() {
  const {
    status,
    peer,
    isMuted,
    isCameraOff,
    localStream,
    remoteStream,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
    elapsed,
  } = useCall();

  const [isSpeakerActive, setIsSpeakerActive] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  // Bind local stream
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, status]);

  // Bind remote stream
  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, status]);

  if (!peer) return null;

  const initials = initialsFromUsername(peer.username);
  const colorClass = getAvatarColorClass(peer.username);

  let subtitle = "";
  if (status === "incoming") subtitle = "Вхідний відеодзвінок…";
  else if (status === "dialing") subtitle = "Відеодзвінок…";
  else if (status === "ongoing") subtitle = formatDuration(elapsed);

  // If ongoing, show the camera interface
  if (status === "ongoing") {
    return (
      <div className="w-full flex flex-col items-center">
        {/* Header bar */}
        <div className="w-full flex items-center justify-between mb-4 z-10">
          <div className="flex flex-col">
            <span className="text-sm font-semibold tracking-wide">{peer.username}</span>
            <span className="text-xs text-white/60 font-light">{subtitle}</span>
          </div>
          <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
        </div>

        {/* Video feed viewport */}
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black/40 border border-white/10 shadow-inner">
          {/* Remote video track */}
          {remoteStream ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/50">
              <div className={`w-16 h-16 rounded-full flex items-center justify-center text-2xl font-semibold border border-white/20 overflow-hidden ${colorClass}`}>
                {peer.avatarUrl?.trim() ? (
                  <img src={resolveUploadUrl(peer.avatarUrl.trim())} alt="" className="w-full h-full object-cover" />
                ) : (
                  initials
                )}
              </div>
              <span className="text-xs tracking-wider font-light">Встановлення відеозв'язку...</span>
            </div>
          )}

          {/* Local camera preview overlay (Picture-in-Picture) */}
          {localStream && (
            <div className="absolute bottom-3 right-3 w-[120px] aspect-video rounded-lg overflow-hidden bg-black/80 border border-white/20 shadow-md">
              {isCameraOff ? (
                <div className="w-full h-full flex items-center justify-center bg-gray-900 text-white/40">
                  <VideoOff size={16} />
                </div>
              ) : (
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex gap-6 items-end justify-center w-full mt-5 z-10">
          {/* Mute button */}
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={toggleMute}
              className={`w-12 h-12 rounded-full border transition-all flex items-center justify-center cursor-pointer shadow-md ${
                isMuted
                  ? "bg-purple-950 text-white border-purple-950"
                  : "bg-purple-950/10 hover:bg-purple-950/20 border-purple-950/15 text-purple-950"
              } hover:scale-107 active:scale-95`}
              aria-label={isMuted ? "Увімкнути мікрофон" : "Вимкнути мікрофон"}
            >
              {isMuted ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
            <span className="text-[10px] text-purple-950/50 font-light">Звук</span>
          </div>

          {/* End Call */}
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={endCall}
              className="w-14 h-14 rounded-full bg-gradient-to-br from-rose-500 to-rose-600 border border-rose-400/30 shadow-[0_4px_12px_rgba(244,63,94,0.25)] hover:shadow-[0_6px_18px_rgba(244,63,94,0.35)] text-white hover:scale-108 active:scale-95 transition flex items-center justify-center cursor-pointer"
              aria-label="Завершити"
            >
              <PhoneOff size={22} />
            </button>
            <span className="text-[10px] text-purple-950/50 font-light">Завершити</span>
          </div>

          {/* Camera toggle */}
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={toggleCamera}
              className={`w-12 h-12 rounded-full border transition-all flex items-center justify-center cursor-pointer shadow-md ${
                isCameraOff
                  ? "bg-purple-950 text-white border-purple-950"
                  : "bg-purple-950/10 hover:bg-purple-950/20 border-purple-950/15 text-purple-950"
              } hover:scale-107 active:scale-95`}
              aria-label="Перемкнути камеру"
            >
              {isCameraOff ? <VideoOff size={18} /> : <VideoIcon size={18} />}
            </button>
            <span className="text-[10px] text-purple-950/50 font-light">Камера</span>
          </div>

          {/* Speaker toggle */}
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsSpeakerActive(!isSpeakerActive)}
              className={`w-12 h-12 rounded-full border transition-all flex items-center justify-center cursor-pointer shadow-md ${
                isSpeakerActive
                  ? "bg-purple-950 text-white border-purple-950"
                  : "bg-purple-950/10 hover:bg-purple-950/20 border-purple-950/15 text-purple-950"
              } hover:scale-107 active:scale-95`}
              aria-label="Динамік"
            >
              <Volume2 size={18} className={isSpeakerActive ? "" : "opacity-75"} />
            </button>
            <span className="text-[10px] text-purple-950/50 font-light">Динамік</span>
          </div>
        </div>
      </div>
    );
  }

  // Pre-call layout (incoming, dialing)
  return (
    <>
      {/* Rotating Conic Avatar Ring Wrapper */}
      <div className="relative mt-2 mb-4 shrink-0">
        {/* Rotating Conic Avatar Ring */}
        <div className="relative p-[3px] rounded-full overflow-hidden">
          <div className="absolute inset-0 bg-[conic-gradient(from_0deg,rgba(168,85,247,0.75)_0deg,rgba(236,72,153,0.6)_120deg,rgba(139,92,246,0.65)_240deg,rgba(168,85,247,0.75)_360deg)] animate-spin-conic" />
          <div
            className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center text-3xl font-semibold shadow-inner border-[2px] border-purple-950/30 overflow-hidden ${colorClass}`}
          >
            {peer.avatarUrl?.trim() ? (
              <img src={resolveUploadUrl(peer.avatarUrl.trim())} alt="" className="w-full h-full object-cover" />
            ) : (
              initials
            )}
          </div>
        </div>
        {/* Online Indicator */}
        <div className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white/90 z-20 shadow-sm" />
      </div>

      {/* Username */}
      <h2 className="text-xl font-medium tracking-wide drop-shadow-sm">{peer.username}</h2>

      {/* Status Row */}
      <div className="flex items-center gap-2 mt-1.5 mb-4">
        <div className="w-1.5 h-1.5 rounded-full bg-purple-950/80 animate-pulse-dot" />
        <span className="text-xs text-purple-950/70 tracking-wide font-light">{subtitle}</span>
      </div>

      {/* Local preview screen if dialing */}
      {status === "dialing" && localStream && (
        <div className="w-full aspect-video rounded-xl overflow-hidden bg-black/40 border border-white/10 mb-4 shadow-inner">
          {isCameraOff ? (
            <div className="w-full h-full flex items-center justify-center text-white/40">
              <VideoOff size={24} />
            </div>
          ) : (
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          )}
        </div>
      )}

      {/* Divider */}
      <div className="w-full h-[0.5px] bg-purple-950/20 my-4" />

      {/* Pre-call Buttons */}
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
            <span className="text-[10px] text-purple-950/50 font-light tracking-wide">Відхилити</span>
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
            <span className="text-[10px] text-purple-950/50 font-light tracking-wide">Прийняти</span>
          </div>
        </div>
      ) : (
        <div className="flex gap-7 items-end justify-center w-full mt-2">
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={toggleCamera}
              className={`w-13 h-13 rounded-full border transition-all flex items-center justify-center cursor-pointer shadow-md ${
                isCameraOff
                  ? "bg-purple-950 text-white border-purple-950"
                  : "bg-purple-950/10 hover:bg-purple-950/20 border-purple-950/15 text-purple-950"
              } hover:scale-107 active:scale-95`}
              aria-label="Камера"
            >
              {isCameraOff ? <VideoOff size={20} /> : <VideoIcon size={20} />}
            </button>
            <span className="text-[10px] text-purple-950/50 font-light">Камера</span>
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={endCall}
              className="w-15 h-15 rounded-full bg-gradient-to-br from-rose-500 to-rose-600 border border-rose-400/30 shadow-[0_4px_12px_rgba(244,63,94,0.25)] hover:shadow-[0_6px_18px_rgba(244,63,94,0.35)] text-white hover:scale-108 active:scale-95 transition flex items-center justify-center cursor-pointer"
              aria-label="Скасувати виклик"
            >
              <PhoneOff size={24} />
            </button>
            <span className="text-[10px] text-purple-950/50 font-light">Скасувати</span>
          </div>
        </div>
      )}
    </>
  );
}

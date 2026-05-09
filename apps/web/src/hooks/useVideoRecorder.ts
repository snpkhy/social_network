"use client";

import { useCallback, useRef, useState } from "react";

const MAX_DURATION_MS = 60_000; // Telegram-style 60s cap
const FRAME_SIZE = 480; // recorded frame side, scaled down by canvas

export interface UseVideoRecorderReturn {
  isRecording: boolean;
  durationMs: number;
  stream: MediaStream | null;
  videoBlob: Blob | null;
  startRecording: (facingMode?: "user" | "environment") => Promise<void>;
  stopRecording: () => Promise<Blob | null>;
  cancelRecording: () => void;
  switchCamera: () => Promise<void>;
}

export function useVideoRecorder(): UseVideoRecorderReturn {
  const [isRecording, setIsRecording] = useState(false);
  const [durationMs, setDurationMs] = useState(0);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const tickRef = useRef<NodeJS.Timeout | null>(null);
  const stopResolverRef = useRef<((blob: Blob | null) => void) | null>(null);
  const cancelDuringStartRef = useRef(false);
  const facingModeRef = useRef<"user" | "environment">("user");

  const cleanup = useCallback(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        /* noop */
      }
    }
    if (mediaRecorderRef.current?.stream) {
      mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setStream(null);
  }, []);

  const pickMimeType = (): string => {
    if (typeof MediaRecorder.isTypeSupported !== "function") {
      return "video/webm";
    }
    const candidates = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
      "video/mp4",
    ];
    for (const m of candidates) {
      if (MediaRecorder.isTypeSupported(m)) return m;
    }
    return "video/webm";
  };

  const startRecording = useCallback(
    async (facingMode: "user" | "environment" = "user") => {
      cancelDuringStartRef.current = false;
      facingModeRef.current = facingMode;
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: FRAME_SIZE },
            height: { ideal: FRAME_SIZE },
          },
          audio: true,
        });

        if (cancelDuringStartRef.current) {
          cancelDuringStartRef.current = false;
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }

        const mimeType = pickMimeType();
        const recorder = new MediaRecorder(mediaStream, {
          mimeType,
          videoBitsPerSecond: 800_000,
          audioBitsPerSecond: 64_000,
        });

        mediaRecorderRef.current = recorder;
        setStream(mediaStream);
        chunksRef.current = [];
        stopResolverRef.current = null;

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };

        recorder.onstop = () => {
          let blob: Blob | null = null;
          if (chunksRef.current.length > 0) {
            blob = new Blob(chunksRef.current, { type: mimeType });
            setVideoBlob(blob);
          }
          if (stopResolverRef.current) {
            stopResolverRef.current(blob);
            stopResolverRef.current = null;
          }
        };

        recorder.start(250);
        startedAtRef.current = Date.now();
        setIsRecording(true);
        setDurationMs(0);
        setVideoBlob(null);

        tickRef.current = setInterval(() => {
          const elapsed = Date.now() - startedAtRef.current;
          setDurationMs(elapsed);
          if (elapsed >= MAX_DURATION_MS) {
            cleanup();
          }
        }, 100);
      } catch (err) {
        console.error("Failed to start video recorder:", err);
      }
    },
    [cleanup],
  );

  const stopRecording = useCallback((): Promise<Blob | null> => {
    return new Promise((resolve) => {
      if (
        !mediaRecorderRef.current ||
        mediaRecorderRef.current.state === "inactive"
      ) {
        cleanup();
        resolve(null);
        return;
      }
      stopResolverRef.current = resolve;
      cleanup();
    });
  }, [cleanup]);

  const cancelRecording = useCallback(() => {
    chunksRef.current = [];
    cancelDuringStartRef.current = true;
    if (stopResolverRef.current) {
      stopResolverRef.current(null);
      stopResolverRef.current = null;
    }
    cleanup();
    setVideoBlob(null);
    setDurationMs(0);
  }, [cleanup]);

  const switchCamera = useCallback(async () => {
    const next: "user" | "environment" =
      facingModeRef.current === "user" ? "environment" : "user";
    cancelRecording();
    await startRecording(next);
  }, [cancelRecording, startRecording]);

  return {
    isRecording,
    durationMs,
    stream,
    videoBlob,
    startRecording,
    stopRecording,
    cancelRecording,
    switchCamera,
  };
}

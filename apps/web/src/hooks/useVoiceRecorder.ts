"use client";

import { useState, useRef, useCallback } from "react";

export interface VoiceRecorderReturn {
  isRecording: boolean;
  durationMs: number;
  startRecording: () => Promise<void>;
  stopRecording: () => Promise<Blob | null>;
  cancelRecording: () => void;
  audioBlob: Blob | null;
  stream: MediaStream | null;
}

export function useVoiceRecorder(): VoiceRecorderReturn {
  const [isRecording, setIsRecording] = useState(false);
  const [durationMs, setDurationMs] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  // True while getUserMedia is in flight; flipped on cancel so the post-await
  // setup can bail out instead of starting an orphan MediaRecorder.
  const cancelDuringStartRef = useRef(false);

  // Додаємо ref для збереження resolve-функції промісу зупинки
  const onStopResolverRef = useRef<((blob: Blob | null) => void) | null>(null);

  const cleanup = useCallback(() => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setStream(null);
  }, []);

  const startRecording = useCallback(async () => {
    cancelDuringStartRef.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (cancelDuringStartRef.current) {
        // User released the mic before getUserMedia resolved.
        cancelDuringStartRef.current = false;
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      let mimeType = "audio/webm;codecs=opus";
      if (typeof MediaRecorder.isTypeSupported === "function") {
        if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
          mimeType = "audio/webm;codecs=opus";
        } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
          mimeType = "audio/mp4"; // Safari fallback
        } else if (MediaRecorder.isTypeSupported("audio/webm")) {
          mimeType = "audio/webm";
        } else if (MediaRecorder.isTypeSupported("audio/ogg;codecs=opus")) {
          mimeType = "audio/ogg;codecs=opus";
        }
      }

      const mediaRecorder = new MediaRecorder(stream, { mimeType });

      mediaRecorderRef.current = mediaRecorder;
      streamRef.current = stream;
      setStream(stream);
      audioChunksRef.current = [];
      onStopResolverRef.current = null;

      const actualMimeType = mediaRecorder.mimeType || mimeType;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        let blob: Blob | null = null;
        if (audioChunksRef.current.length > 0) {
          blob = new Blob(audioChunksRef.current, { type: actualMimeType });
          setAudioBlob(blob);
        }
        
        // Викликаємо resolve промісу з `stopRecording`, якщо хтось на нього чекає
        if (onStopResolverRef.current) {
          onStopResolverRef.current(blob);
          onStopResolverRef.current = null;
        }
      };

      if (actualMimeType.includes("mp4")) {
        mediaRecorder.start(); // Safari fallback
      } else {
        mediaRecorder.start(100); // collect 100ms chunks of data
      }
      startTimeRef.current = Date.now();
      setIsRecording(true);
      setDurationMs(0);
      setAudioBlob(null);

      timerIntervalRef.current = setInterval(() => {
        const elapsed = Date.now() - startTimeRef.current;
        setDurationMs(elapsed);
        if (elapsed >= 120000) { // Limit to 2 minutes
          // Якщо запис зупиняється через ліміт часу, він не поверне blob напряму в Promise,
          // але state оновиться.
          cleanup();
        }
      }, 100);

    } catch (err) {
      console.error("Failed to start voice recorder:", err);
      // E.g., user denied microphone access
    }
  }, [cleanup]);

  const stopRecording = useCallback((): Promise<Blob | null> => {
    return new Promise((resolve) => {
      // Якщо немає активного запису, одразу повертаємо null
      if (!mediaRecorderRef.current || mediaRecorderRef.current.state === "inactive") {
        cleanup();
        resolve(null);
        return;
      }
      
      const mimeType = mediaRecorderRef.current.mimeType || "audio/webm";

      // Fallback, якщо onstop не спрацює (Safari edge case)
      const timeoutId = setTimeout(() => {
        if (onStopResolverRef.current) {
          let blob: Blob | null = null;
          if (audioChunksRef.current.length > 0) {
            blob = new Blob(audioChunksRef.current, { type: mimeType });
            setAudioBlob(blob);
          }
          onStopResolverRef.current(blob);
          onStopResolverRef.current = null;
        }
      }, 1000);

      const resolveAndClear = (blob: Blob | null) => {
        clearTimeout(timeoutId);
        resolve(blob);
      };

      // Зберігаємо resolve, який буде викликаний у `mediaRecorder.onstop`
      onStopResolverRef.current = resolveAndClear;
      cleanup(); // Цей виклик синхронно зробить mediaRecorder.stop(), що запустить onstop асинхронно
    });
  }, [cleanup]);

  const cancelRecording = useCallback(() => {
    audioChunksRef.current = []; // Clear chunks so blob is not generated/usable
    // If startRecording is still awaiting getUserMedia, mark cancel so the
    // continuation discards the stream instead of starting a recorder.
    cancelDuringStartRef.current = true;

    // Якщо хтось чекав на результат у Promise, повертаємо null
    if (onStopResolverRef.current) {
      onStopResolverRef.current(null);
      onStopResolverRef.current = null;
    }

    cleanup();
    setAudioBlob(null);
    setDurationMs(0);
  }, [cleanup]);

  return {
    isRecording,
    durationMs,
    startRecording,
    stopRecording,
    cancelRecording,
    audioBlob,
    stream,
  };
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const MAX_VIDEO_DURATION_MS = 60_000;
const FRAME_SIZE = 480;

export interface UseVideoRecorderOptions {
  /** Викликається, коли запис зупинився сам, досягнувши ліміту тривалості. */
  onMaxDurationReached?: (blob: Blob | null) => void;
}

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

export function useVideoRecorder(
  options?: UseVideoRecorderOptions,
): UseVideoRecorderReturn {
  const [isRecording, setIsRecording] = useState(false);
  const [durationMs, setDurationMs] = useState(0);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const tickRef = useRef<NodeJS.Timeout | null>(null);
  const cancelDuringStartRef = useRef(false);
  const facingModeRef = useRef<"user" | "environment">("user");
  // Спільний проміс зупинки: повторний stop повертає той самий результат
  const stopPromiseRef = useRef<Promise<Blob | null> | null>(null);
  const onMaxDurationRef = useRef(options?.onMaxDurationReached);
  // startRecording is created once, but its max-duration timer must call the
  // latest stopRecordingInternal (declared further down).
  const stopRecordingInternalRef = useRef<() => Promise<Blob | null>>(
    () => Promise.resolve(null),
  );

  useEffect(() => {
    onMaxDurationRef.current = options?.onMaxDurationReached;
  });

  // Зупиняє тільки таймер і стан — треки НЕ чіпає
  const stopTimer = useCallback(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
    setIsRecording(false);
  }, []);

  // Повний cleanup — тільки для cancel/unmount
  const teardown = useCallback(() => {
    stopTimer();
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      try { mediaRecorderRef.current.stop(); } catch { /* noop */ }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setStream(null);
  }, [stopTimer]);

  const pickMimeType = (): string => {
    if (typeof MediaRecorder.isTypeSupported !== "function") return "video/webm";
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
          // User released the button before getUserMedia resolved.
          cancelDuringStartRef.current = false;
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }

        const mimeType = pickMimeType();
        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(mediaStream, {
            mimeType,
            videoBitsPerSecond: 800_000,
            audioBitsPerSecond: 64_000,
          });
        } catch {
          recorder = new MediaRecorder(mediaStream);
        }

        mediaRecorderRef.current = recorder;
        streamRef.current = mediaStream;
        setStream(mediaStream);
        chunksRef.current = [];

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
        };

        // Safari (mp4) не любить timeslice — пише одним шматком на stop()
        const isMp4 = (recorder.mimeType || mimeType).includes("mp4");
        if (isMp4) {
          recorder.start();
        } else {
          recorder.start(250);
        }

        startedAtRef.current = Date.now();
        setIsRecording(true);
        setDurationMs(0);
        setVideoBlob(null);

        tickRef.current = setInterval(() => {
          const elapsed = Date.now() - startedAtRef.current;
          setDurationMs(elapsed);
          if (elapsed >= MAX_VIDEO_DURATION_MS) {
            // auto-stop через stopRecording, щоб дані зберіглись
            void stopRecordingInternalRef.current().then((blob) => {
              onMaxDurationRef.current?.(blob);
            });
          }
        }, 100);
      } catch (err) {
        console.error("Failed to start video recorder:", err);
      }
    },
    [],
  );

  // Внутрішній stop — зупиняє треки тільки після того, як onstop зібрав дані
  const stopRecordingInternal = useCallback((): Promise<Blob | null> => {
    // Зупинка вже триває (напр. реліз кнопки одночасно з 60s-лімітом) —
    // повертаємо той самий проміс, щоб обидва виклики отримали блоб.
    if (stopPromiseRef.current) {
      return stopPromiseRef.current;
    }

    const promise = new Promise<Blob | null>((resolve) => {
      const recorder = mediaRecorderRef.current;

      if (!recorder || recorder.state === "inactive") {
        teardown();
        resolve(null);
        return;
      }

      stopTimer();

      const mimeType = recorder.mimeType || "video/webm";

      let finalized = false;

      const finalize = () => {
        if (finalized) return;
        finalized = true;
        clearTimeout(timeoutId);
        // Зупиняємо треки тут — після того, як всі chunks зібрані
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        mediaRecorderRef.current = null;
        setStream(null);

        const blob =
          chunksRef.current.length > 0
            ? new Blob(chunksRef.current, { type: mimeType })
            : null;

        if (blob) setVideoBlob(blob);
        resolve(blob);
      };

      recorder.onstop = finalize;

      // Fallback, якщо onstop не спрацює (Safari edge case)
      const timeoutId = setTimeout(finalize, 2000);

      try {
        recorder.stop(); // тригерить фінальний ondataavailable → onstop
      } catch {
        finalize();
      }
    });

    stopPromiseRef.current = promise;
    void promise.finally(() => {
      stopPromiseRef.current = null;
    });
    return promise;
  }, [stopTimer, teardown]);

  useEffect(() => {
    stopRecordingInternalRef.current = stopRecordingInternal;
  }, [stopRecordingInternal]);

  const stopRecording = useCallback(
    () => stopRecordingInternal(),
    [stopRecordingInternal],
  );

  const cancelRecording = useCallback(() => {
    chunksRef.current = [];
    cancelDuringStartRef.current = true;
    teardown();
    setVideoBlob(null);
    setDurationMs(0);
  }, [teardown]);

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

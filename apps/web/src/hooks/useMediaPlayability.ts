"use client";

import { useState } from "react";
import type { SyntheticEvent } from "react";
import { canPlayMediaType, isUnsupportedMediaError } from "@/lib/recordingFormat";

/**
 * "Can't play on this device" state for a voice/video note: notes are E2EE,
 * so a WebM note can never be converted for iOS — show it instead of
 * failing silently. Known up front from `canPlayType` when the container
 * was sniffed after decryption, otherwise from the media `error` event or
 * a `NotSupportedError` from `play()` (iOS Safari ignores `preload`).
 */
export function useMediaPlayability(mediaUrl: string | null, mimeType: string | null) {
  // URL, який браузер не зміг декодувати
  const [undecodableUrl, setUndecodableUrl] = useState<string | null>(null);

  const cannotPlay =
    mediaUrl !== null &&
    (undecodableUrl === mediaUrl ||
      (mimeType !== null && canPlayMediaType(mimeType) === false));

  const handleMediaError = (e: SyntheticEvent<HTMLMediaElement>) => {
    if (isUnsupportedMediaError(e.currentTarget.error)) {
      setUndecodableUrl(mediaUrl);
    }
  };

  const play = (media: HTMLMediaElement) => {
    media.play().catch((err: unknown) => {
      if (err instanceof DOMException && err.name === "NotSupportedError") {
        setUndecodableUrl(mediaUrl);
      } else {
        console.error(err);
      }
    });
  };

  return { cannotPlay, handleMediaError, play };
}

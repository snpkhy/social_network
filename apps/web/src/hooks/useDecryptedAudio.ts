"use client";

import { useState, useEffect } from "react";
import { decryptAudioMessage } from "../lib/audioCrypto";

interface UseDecryptedAudioReturn {
  audioUrl: string | null;
  isLoading: boolean;
  error: Error | null;
}

/**
 * A hook to automatically fetch, decrypt, and manage an audio blob URL.
 * It will clean up the URL when the component unmounts or parameters change.
 */
export function useDecryptedAudio(
  encryptedUrl: string | null | undefined,
  key: CryptoKey | null | undefined,
  ivHex: string | null | undefined,
  mimeType: string = "audio/webm"
): UseDecryptedAudioReturn {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let isMounted = true;
    let revokeObjectUrl: (() => void) | null = null;

    async function loadAudio() {
      // Якщо немає URL, нічого не робимо
      if (!encryptedUrl) {
        setAudioUrl(null);
        return;
      }

      // Якщо немає ключа або IV, вважаємо, що це незашифроване аудіо (старе повідомлення)
      if (!key || !ivHex) {
        setAudioUrl(encryptedUrl);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const { url, revokeUrl } = await decryptAudioMessage(
          encryptedUrl,
          key,
          ivHex,
          mimeType
        );

        if (isMounted) {
          setAudioUrl(url);
          revokeObjectUrl = revokeUrl;
        } else {
          // Якщо компонент розмонтувався доки йшло дешифрування, одразу звільняємо пам'ять
          revokeUrl();
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error ? err : new Error("Failed to decrypt audio")
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadAudio();

    // Cleanup функція: викликається при розмонтуванні або коли змінюються залежності
    return () => {
      isMounted = false;
      if (revokeObjectUrl) {
        revokeObjectUrl();
      }
    };
  }, [encryptedUrl, key, ivHex, mimeType]);

  return { audioUrl, isLoading, error };
}

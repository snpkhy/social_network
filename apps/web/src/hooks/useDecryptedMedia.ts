"use client";

import { useState, useEffect } from "react";
import { decryptMediaMessage } from "../lib/audioCrypto";
import { resolveChatKey } from "../lib/e2ee";
import { resolveUploadUrl } from "../lib/uploads";

interface UseDecryptedMediaOptions {
  chatId: string;
  /** Key version the message was encrypted with (0 / undefined = plaintext). */
  keyVersion: number | null | undefined;
  currentUserId: string | undefined;
  /** Mime type to assume when magic-byte sniffing fails. */
  fallbackMimeType?: string;
}

interface UseDecryptedMediaReturn {
  mediaUrl: string | null;
  /** Container sniffed after decryption; null for plaintext / optimistic blobs. */
  mimeType: string | null;
  isLoading: boolean;
  error: Error | null;
}

/**
 * Fetches and decrypts an E2EE media message (voice/video) into a playable
 * object URL. The chat key is resolved per message via its keyVersion, so
 * messages encrypted with older keys keep working after rotation.
 * Plaintext media (no IV / keyVersion) is passed through untouched —
 * this covers legacy messages and optimistic local blob previews.
 */
export function useDecryptedMedia(
  encryptedUrl: string | null | undefined,
  ivHex: string | null | undefined,
  { chatId, keyVersion, currentUserId, fallbackMimeType = "audio/webm" }: UseDecryptedMediaOptions,
): UseDecryptedMediaReturn {
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let isMounted = true;
    let revokeObjectUrl: (() => void) | null = null;

    async function loadMedia() {
      // Якщо немає URL, нічого не робимо
      if (!encryptedUrl) {
        setMediaUrl(null);
        setMimeType(null);
        return;
      }

      const sourceUrl = resolveUploadUrl(encryptedUrl);

      // Незашифроване медіа: старі повідомлення або локальний optimistic blob
      if (!ivHex || !keyVersion || keyVersion <= 0 || !currentUserId) {
        setMediaUrl(sourceUrl);
        setMimeType(null);
        setError(null);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const key = await resolveChatKey(chatId, keyVersion, currentUserId);
        const { url, mimeType: sniffedMimeType, revokeUrl } = await decryptMediaMessage(
          sourceUrl,
          key,
          ivHex,
          fallbackMimeType,
        );

        if (isMounted) {
          setMediaUrl(url);
          setMimeType(sniffedMimeType);
          revokeObjectUrl = revokeUrl;
        } else {
          // Якщо компонент розмонтувався доки йшло дешифрування, одразу звільняємо пам'ять
          revokeUrl();
        }
      } catch (err) {
        if (isMounted) {
          setMediaUrl(null);
          setMimeType(null);
          setError(
            err instanceof Error ? err : new Error("Failed to decrypt media"),
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadMedia();

    // Cleanup функція: викликається при розмонтуванні або коли змінюються залежності
    return () => {
      isMounted = false;
      if (revokeObjectUrl) {
        revokeObjectUrl();
      }
    };
  }, [encryptedUrl, ivHex, chatId, keyVersion, currentUserId, fallbackMimeType]);

  return { mediaUrl, mimeType, isLoading, error };
}

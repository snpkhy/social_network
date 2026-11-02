/**
 * Voice and round-video notes on web: Blob in, encrypted Blob out; fetch,
 * decrypt and an object URL for playback. The crypto itself (AES-GCM, hex IV,
 * no additional data) is `encryptMediaBytes` / `decryptMediaBytes` in
 * `@repo/client-core`.
 */

import {
  decryptMediaBytes,
  encryptMediaBytes,
  sniffMediaMime,
} from "@repo/client-core";
import { webCrypto } from "@/lib/webCrypto";

/**
 * Encrypts a recorded voice/video Blob with the chat key.
 * @returns The encrypted Blob (application/octet-stream) and the IV as hex.
 */
export async function encryptMediaMessage(
  mediaBlob: Blob,
  key: CryptoKey,
): Promise<{ encryptedBlob: Blob; ivHex: string }> {
  try {
    const { ciphertext, ivHex } = await encryptMediaBytes(
      webCrypto,
      new Uint8Array(await mediaBlob.arrayBuffer()),
      key,
    );
    // Зашифровані дані втрачають свій оригінальний формат (напр., audio/webm),
    // тому відправляємо як application/octet-stream
    const encryptedBlob = new Blob([ciphertext], {
      type: "application/octet-stream",
    });
    return { encryptedBlob, ivHex };
  } catch (error) {
    console.error("Помилка при шифруванні медіа:", error);
    throw new Error("Не вдалося зашифрувати повідомлення.");
  }
}

/**
 * Fetches, decrypts, and converts an encrypted media message into a usable URL.
 * @param fallbackMimeType - The mime type to assume when sniffing fails.
 * @returns A local object URL, the sniffed mime type and a function to revoke the URL.
 */
export async function decryptMediaMessage(
  url: string,
  key: CryptoKey,
  ivHex: string,
  fallbackMimeType: string = "audio/webm",
): Promise<{ url: string; mimeType: string; revokeUrl: () => void }> {
  try {
    const response = await fetch(url, { credentials: "include" });
    if (!response.ok) {
      throw new Error(`Не вдалося завантажити файл: ${response.statusText}`);
    }
    const plaintext = await decryptMediaBytes(
      webCrypto,
      new Uint8Array(await response.arrayBuffer()),
      key,
      ivHex,
    );

    // Реальний формат за магічними байтами (webm/mp4/ogg)
    const mimeType = sniffMediaMime(plaintext, fallbackMimeType);
    const objectUrl = URL.createObjectURL(
      new Blob([plaintext], { type: mimeType }),
    );

    return {
      url: objectUrl,
      mimeType,
      revokeUrl: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    console.error("Помилка при дешифруванні медіа:", error);
    throw new Error(
      "Не вдалося розшифрувати повідомлення. Можливо, невірний ключ або IV.",
    );
  }
}

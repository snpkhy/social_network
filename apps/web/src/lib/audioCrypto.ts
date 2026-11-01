/**
 * Utility functions for end-to-end encryption (E2EE) of media messages
 * (voice & round video notes) using AES-GCM and the Web Crypto API.
 */

// Helper to convert an ArrayBuffer to a Hex String
function arrayBufferToHex(buffer: ArrayBuffer): string {
  const byteArray = new Uint8Array(buffer);
  return Array.from(byteArray)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Helper to convert a Hex String to an ArrayBuffer
function hexToArrayBuffer(hexString: string): ArrayBuffer {
  const bytes = new Uint8Array(Math.ceil(hexString.length / 2));
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hexString.substring(i * 2, i * 2 + 2), 16);
  }
  return bytes.buffer;
}

/**
 * Detects the real container format of decrypted media by its magic bytes.
 * MediaRecorder produces WebM (Chrome/Firefox) or MP4 (Safari); the encrypted
 * blob is stored as application/octet-stream, so after decryption we need to
 * restore a mime type the <audio>/<video> element will accept.
 */
export function sniffMediaMime(
  buffer: ArrayBuffer,
  fallback: string,
): string {
  const bytes = new Uint8Array(buffer.slice(0, 12));
  const isVideo = fallback.startsWith("video/");

  // EBML header — WebM / Matroska: 1A 45 DF A3
  if (
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    return isVideo ? "video/webm" : "audio/webm";
  }

  // ISO BMFF (MP4/M4A): "ftyp" at offset 4
  if (
    bytes[4] === 0x66 && // f
    bytes[5] === 0x74 && // t
    bytes[6] === 0x79 && // y
    bytes[7] === 0x70 // p
  ) {
    return isVideo ? "video/mp4" : "audio/mp4";
  }

  // Ogg: "OggS"
  if (
    bytes[0] === 0x4f &&
    bytes[1] === 0x67 &&
    bytes[2] === 0x67 &&
    bytes[3] === 0x53
  ) {
    return isVideo ? "video/ogg" : "audio/ogg";
  }

  return fallback;
}

/**
 * Imports a raw string/hex key and returns a CryptoKey for AES-GCM.
 * @param hexKey - The 256-bit (32 byte) key represented as a hex string.
 * @returns A promise that resolves to a CryptoKey.
 */
export async function importKey(hexKey: string): Promise<CryptoKey> {
  try {
    const keyBuffer = hexToArrayBuffer(hexKey);
    // Для AES-GCM зазвичай використовується ключ 256 біт (32 байти)
    return await crypto.subtle.importKey(
      "raw", // Формат ключа (сирі байти)
      keyBuffer, // Ключ у вигляді ArrayBuffer
      { name: "AES-GCM" }, // Алгоритм, для якого призначений ключ
      false, // Ключ не можна експортувати (безпека)
      ["encrypt", "decrypt"] // Дозволені операції з цим ключем
    );
  } catch (error) {
    console.error("Помилка при імпорті ключа:", error);
    throw new Error("Не вдалося імпортувати ключ кімнати.");
  }
}

/**
 * 1. Encryption (Відправка)
 * Encrypts a media Blob (voice or video) using the provided CryptoKey.
 * @param mediaBlob - The recorded media as a Blob.
 * @param key - The CryptoKey for the room.
 * @returns An object containing the encrypted Blob and the IV used (as a hex string).
 */
export async function encryptMediaMessage(
  mediaBlob: Blob,
  key: CryptoKey
): Promise<{ encryptedBlob: Blob; ivHex: string }> {
  try {
    // 1. Конвертуємо Blob у ArrayBuffer
    const arrayBuffer = await mediaBlob.arrayBuffer();

    // 2. Генеруємо випадковий IV (Initialization Vector) довжиною 12 байт (рекомендовано для AES-GCM)
    const iv = crypto.getRandomValues(new Uint8Array(12));

    // 3. Виконуємо шифрування
    const encryptedBuffer = await crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv: iv,
      },
      key, // Ключ
      arrayBuffer // Дані для шифрування
    );

    // 4. Результат упаковуємо у новий Blob.
    // Зашифровані дані втрачають свій оригінальний формат (напр., audio/webm), тому відправляємо як application/octet-stream
    const encryptedBlob = new Blob([encryptedBuffer], { type: "application/octet-stream" });

    // IV переводимо в hex-рядок для зручної передачі (або збереження у БД)
    const ivHex = arrayBufferToHex(iv.buffer);

    return { encryptedBlob, ivHex };
  } catch (error) {
    console.error("Помилка при шифруванні медіа:", error);
    throw new Error("Не вдалося зашифрувати повідомлення.");
  }
}

/**
 * 2. Decryption (Отримання)
 * Fetches, decrypts, and converts an encrypted media message into a usable URL.
 * @param url - The URL to fetch the encrypted file from.
 * @param key - The CryptoKey for the room.
 * @param ivHex - The IV used during encryption, represented as a hex string.
 * @param fallbackMimeType - The mime type to assume when sniffing fails (defaults to audio/webm).
 * @returns An object containing a local URL string, the sniffed mime type and a function to revoke the URL.
 */
export async function decryptMediaMessage(
  url: string,
  key: CryptoKey,
  ivHex: string,
  fallbackMimeType: string = "audio/webm"
): Promise<{ url: string; mimeType: string; revokeUrl: () => void }> {
  try {
    // 1. Виконуємо фоновий fetch для отримання зашифрованого ArrayBuffer
    const response = await fetch(url, { credentials: "include" });
    if (!response.ok) {
      throw new Error(`Не вдалося завантажити файл: ${response.statusText}`);
    }
    const encryptedBuffer = await response.arrayBuffer();

    // 2. Відновлюємо IV з hex-рядка назад в ArrayBuffer -> Uint8Array
    const iv = new Uint8Array(hexToArrayBuffer(ivHex));

    // 3. Розшифровуємо дані
    const decryptedBuffer = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: iv,
      },
      key, // Ключ
      encryptedBuffer // Зашифровані байти
    );

    // 4. Визначаємо реальний формат за магічними байтами (webm/mp4/ogg)
    const mimeType = sniffMediaMime(decryptedBuffer, fallbackMimeType);
    const decryptedBlob = new Blob([decryptedBuffer], { type: mimeType });

    // 5. Генеруємо локальне посилання для використання у тегах <audio>/<video>
    const objectUrl = URL.createObjectURL(decryptedBlob);

    // 6. Повертаємо об'єкт з URL та функцією очищення
    return {
      url: objectUrl,
      mimeType,
      revokeUrl: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    console.error("Помилка при дешифруванні медіа:", error);
    throw new Error("Не вдалося розшифрувати повідомлення. Можливо, невірний ключ або IV.");
  }
}

/**
 * Utility functions for end-to-end encryption (E2EE) of audio messages
 * using AES-GCM and the Web Crypto API.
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
 * Encrypts an audio Blob using the provided CryptoKey.
 * @param audioBlob - The recorded audio as a Blob.
 * @param key - The CryptoKey for the room.
 * @returns An object containing the FormData to send and the IV used (as a hex string).
 */
export async function encryptAudioMessage(
  audioBlob: Blob,
  key: CryptoKey
): Promise<{ formData: FormData; ivHex: string }> {
  try {
    // 1. Конвертуємо Blob у ArrayBuffer
    const arrayBuffer = await audioBlob.arrayBuffer();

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

    // 5. Підготовуємо FormData для відправки на бекенд
    const formData = new FormData();
    formData.append("file", encryptedBlob, "encrypted_audio.bin");

    // IV переводимо в hex-рядок для зручної передачі (або збереження у БД)
    const ivHex = arrayBufferToHex(iv.buffer);

    return { formData, ivHex };
  } catch (error) {
    console.error("Помилка при шифруванні аудіо:", error);
    throw new Error("Не вдалося зашифрувати повідомлення.");
  }
}

/**
 * 2. Decryption (Отримання)
 * Fetches, decrypts, and converts an encrypted audio message into a usable URL.
 * @param url - The URL to fetch the encrypted file from.
 * @param key - The CryptoKey for the room.
 * @param ivHex - The IV used during encryption, represented as a hex string.
 * @param mimeType - The mime type of the decrypted audio (defaults to audio/webm).
 * @returns An object containing a local URL string and a function to revoke the URL.
 */
export async function decryptAudioMessage(
  url: string,
  key: CryptoKey,
  ivHex: string,
  mimeType: string = "audio/webm"
): Promise<{ url: string; revokeUrl: () => void }> {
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

    // 4. З розшифрованих байтів створюємо новий Blob з оригінальним mime-type (переданим через параметр)
    const decryptedBlob = new Blob([decryptedBuffer], { type: mimeType });

    // 5. Генеруємо локальне посилання для використання у тегу <audio>
    const objectUrl = URL.createObjectURL(decryptedBlob);

    // 6. Повертаємо об'єкт з URL та функцією очищення
    return {
      url: objectUrl,
      revokeUrl: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    console.error("Помилка при дешифруванні аудіо:", error);
    throw new Error("Не вдалося розшифрувати повідомлення. Можливо, невірний ключ або IV.");
  }
}

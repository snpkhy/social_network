// Voice and round-video notes: AES-GCM with the chat key, 12-byte IV sent as
// hex, no additional data. Frozen wire format (plan §3.9) — deliberately not
// the text format (base64 IV + AAD); changing either breaks every stored note.

import type { CryptoProvider } from "./adapters";
import { bytesToHex, hexToBytes } from "./encoding";

export async function encryptMediaBytes(
  crypto: CryptoProvider,
  plaintext: Uint8Array<ArrayBuffer>,
  key: CryptoKey,
): Promise<{ ciphertext: Uint8Array<ArrayBuffer>; ivHex: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plaintext,
  );
  return { ciphertext: new Uint8Array(ciphertext), ivHex: bytesToHex(iv) };
}

export async function decryptMediaBytes(
  crypto: CryptoProvider,
  ciphertext: Uint8Array<ArrayBuffer>,
  key: CryptoKey,
  ivHex: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: hexToBytes(ivHex) },
    key,
    ciphertext,
  );
  return new Uint8Array(plaintext);
}

/**
 * Detects the real container format of decrypted media by its magic bytes.
 * Recorders produce WebM (Chrome/Firefox) or MP4 (Safari, phones); the encrypted
 * upload is stored as application/octet-stream, so after decryption the player
 * needs a mime type back.
 */
export function sniffMediaMime(bytes: Uint8Array, fallback: string): string {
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

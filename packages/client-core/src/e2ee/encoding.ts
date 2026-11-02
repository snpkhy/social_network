// Byte helpers for the E2EE wire formats. `btoa` / `atob` / `TextEncoder` exist
// in browsers, Node and Hermes (spike P3), so no polyfills are needed.

export const utf8Encoder = new TextEncoder();
export const utf8Decoder = new TextDecoder();

export function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/** Same parsing as the web code that wrote the stored media IVs (no validation). */
export function hexToBytes(hex: string) {
  const bytes = new Uint8Array(Math.ceil(hex.length / 2));
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = parseInt(hex.substring(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

/** A copy backed by its own `ArrayBuffer`, as WebCrypto's `BufferSource` typing wants. */
export function toArrayBuffer(bytes: Uint8Array) {
  return Uint8Array.from(bytes).buffer;
}

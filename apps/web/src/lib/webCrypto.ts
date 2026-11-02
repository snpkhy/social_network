// `window.crypto` as the `@repo/client-core` crypto provider. Checked on use,
// not on import: the modules that use it are also evaluated during SSR.

import { EncryptionSetupError, type CryptoProvider } from "@repo/client-core";

export function unsupportedCryptoError() {
  return new EncryptionSetupError(
    "unsupported",
    "Цей браузер не підтримує потрібні Web Crypto API для E2E-шифрування.",
  );
}

export const webCrypto: CryptoProvider = {
  get subtle() {
    if (typeof window === "undefined" || !window.crypto?.subtle) {
      throw unsupportedCryptoError();
    }
    return window.crypto.subtle;
  },
  getRandomValues: (array) => window.crypto.getRandomValues(array),
};

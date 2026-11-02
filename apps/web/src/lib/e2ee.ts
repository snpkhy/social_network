"use client";

// Web wiring of the E2EE core from `@repo/client-core`: `window.crypto` as the
// crypto provider, `localStorage` as the identity store, `api` for the calls.
// One instance (and one set of key caches) per tab.

import {
  createChatEncryption,
  createWebStorageKeyStore,
} from "@repo/client-core";
import { api } from "@/lib/api";
import { unsupportedCryptoError, webCrypto } from "@/lib/webCrypto";
import type { Chat } from "@/types/chat";

export {
  EncryptionSetupError,
  isChatRekeyRequiredError,
  withRekeyRetry,
} from "@repo/client-core";

const chatEncryption = createChatEncryption<Chat>({
  crypto: webCrypto,
  // Identity reads and writes need both, as before the move.
  keyStore: createWebStorageKeyStore(() => {
    if (
      typeof window === "undefined" ||
      !window.crypto?.subtle ||
      !window.localStorage
    ) {
      throw unsupportedCryptoError();
    }
    return window.localStorage;
  }),
  api,
});

export const {
  ensureUserEncryptionIdentity,
  primeChatEncryption,
  updateCachedChatKeyEnvelope,
  resetChatEncryptionCaches,
  getCachedChat,
  encryptMessagePayload,
  decryptMessagePayload,
  ensureChatKey,
  resolveChatKey,
} = chatEncryption;

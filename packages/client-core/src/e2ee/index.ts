// E2EE core: identity, chat keys, text and media crypto. Platforms pass in a
// `CryptoProvider`, an `IdentityKeyStore` and the API calls (see `adapters.ts`).

export * from "./adapters";
export {
  buildMessageAAD,
  createChatEncryption,
  type ChatEncryption,
  type ChatEncryptionDeps,
  type ChatKeyResult,
  type EncryptedMessagePayload,
  type EncryptionAwareUser,
  type EncryptOptions,
} from "./chatEncryption";
export {
  EncryptionSetupError,
  isChatRekeyRequiredError,
  withRekeyRetry,
} from "./errors";
export {
  decryptMediaBytes,
  encryptMediaBytes,
  sniffMediaMime,
} from "./mediaCrypto";
export {
  createWebStorageKeyStore,
  WEB_IDENTITY_STORAGE_PREFIX,
  webIdentityStorageKey,
  type WebIdentityStorage,
} from "./webStorageKeyStore";

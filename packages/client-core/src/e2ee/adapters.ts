// What a platform passes into the E2EE core. Web: `window.crypto` and
// `localStorage` (`createWebStorageKeyStore`). Phones: `react-native-quick-crypto`'s
// `subtle` / `getRandomValues` and a SecureStore-wrapped file (spikes P3, P5).

/**
 * WebCrypto as the platform provides it. `CryptoKey`s it returns are opaque
 * handles: only ever passed back to the same provider, never inspected.
 * `getRandomValues` must be a CSPRNG (it makes every IV) — never a
 * `Math.random` polyfill.
 */
export interface CryptoProvider {
  readonly subtle: SubtleCrypto;
  getRandomValues(array: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer>;
}

export const IDENTITY_ALGORITHM = "RSA-OAEP-3072-SHA-256" as const;

/**
 * The identity as stored on a device — the exact JSON web keeps in
 * `localStorage` (format frozen, plan §3.9). Fingerprint = SHA-256 of the SPKI, hex.
 */
export interface StoredIdentityRecord {
  algorithm: typeof IDENTITY_ALGORITHM;
  fingerprint: string;
  privateKeyJwk: JsonWebKey;
  /** base64 SPKI */
  publicKeySpki: string;
}

/** `legacy`: a key this device had before a restore (plan §4.6 flow 2, S5b). */
export type IdentitySlot = "current" | "legacy";

/**
 * Where a device keeps its identity. `getIdentity` resolves `null` when the
 * device has none; a rejection is a transient failure, never "no identity".
 * The difference matters: `null` makes today's core generate and upload a new
 * identity, so a store that maps a read error (e.g. a locked Keychain) to
 * `null` would replace the user's key and lose their history on that device.
 */
export interface IdentityKeyStore {
  getIdentity(
    userId: string,
    slot?: IdentitySlot,
  ): Promise<StoredIdentityRecord | null>;
  setIdentity(
    userId: string,
    record: StoredIdentityRecord,
    slot?: IdentitySlot,
  ): Promise<void>;
  deleteIdentity(userId: string, slot?: IdentitySlot): Promise<void>;
}

export interface E2eeChatUser {
  username: string;
  encryptionPublicKey?: string | null | undefined;
  encryptionPublicKeyAlgorithm?: string | null | undefined;
  encryptionKeyFingerprint?: string | null | undefined;
}

export interface E2eeChatMember {
  userId: string;
  user: E2eeChatUser;
}

/** The caller's wrapped chat key in a chat response (`myChatKey`). */
export interface E2eeChatKeyEnvelope {
  keyVersion: number;
  wrappedKey: string;
  algorithm: string;
  recipientKeyFingerprint?: string | null | undefined;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

/** One of the caller's envelopes from `GET /chats/:chatId/key-envelopes`. */
export interface E2eeKeyEnvelopeListItem {
  keyVersion: number;
  wrappedKey: string;
  recipientKeyFingerprint: string | null;
}

/** The fields of a chat response the E2EE core reads. */
export interface E2eeChat {
  id: string;
  members: E2eeChatMember[];
  activeKeyVersion?: number | undefined;
  /** Set by the API: some member cannot open the active key version. */
  rekeyRequired?: boolean | undefined;
  myChatKey?: E2eeChatKeyEnvelope | null | undefined;
}

/** The fields of a message the E2EE core reads and fills in. */
export interface E2eeMessage {
  chatId: string;
  text?: string | undefined;
  mediaUrl?: string | undefined;
  encryptedPayload?: string | null | undefined;
  encryptionIv?: string | null | undefined;
  keyVersion?: number | undefined;
  decryptionError?: string | null | undefined;
}

export interface ChatKeySyncRequest {
  keyVersion: number;
  algorithm: "AES-GCM-256";
  wrappedKeys: Array<{
    userId: string;
    wrappedKey: string;
    recipientKeyFingerprint?: string;
  }>;
}

/**
 * The API calls the core makes. Failed calls reject with an axios-shaped
 * error (`error.response.status`, `error.response.data.code`).
 */
export interface ChatEncryptionApi<C extends E2eeChat> {
  updateMyEncryptionKey(body: {
    publicKey: string;
    algorithm: string;
    fingerprint: string;
  }): Promise<unknown>;
  getChat(chatId: string): Promise<C>;
  getChatKeyEnvelopes(chatId: string): Promise<E2eeKeyEnvelopeListItem[]>;
  syncChatEncryption(chatId: string, body: ChatKeySyncRequest): Promise<C>;
}

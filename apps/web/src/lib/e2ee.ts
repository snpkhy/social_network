"use client";

import { api } from "@/lib/api";
import type {
  Chat,
  ChatKeyEnvelope,
  Message,
  MyChatKeyEnvelope,
} from "@/types/chat";

type EncryptionAwareUser = {
  id: string;
  encryptionPublicKey?: string | null;
  encryptionPublicKeyAlgorithm?: string | null;
  encryptionKeyFingerprint?: string | null;
};

type StoredIdentityRecord = {
  algorithm: "RSA-OAEP-3072-SHA-256";
  fingerprint: string;
  privateKeyJwk: JsonWebKey;
  publicKeySpki: string;
};

type LocalIdentity = {
  algorithm: "RSA-OAEP-3072-SHA-256";
  fingerprint: string;
  privateKey: CryptoKey;
  publicKey: CryptoKey;
  publicKeySpki: string;
};

type ChatKeyResult = {
  chat: Chat;
  key: CryptoKey;
  keyVersion: number;
};

type EncryptOptions = {
  /**
   * The API answered `409 chat_rekey_required`: ignore the cached chat, reload
   * it (members' current keys, `rekeyRequired`) and re-key if the API says so.
   */
  forceRekey?: boolean;
};

const LOCAL_IDENTITY_PREFIX = "social-network:e2ee:identity:v1:";
const KEY_WRAP_ALGORITHM = "RSA-OAEP-3072-SHA-256" as const;
const CHAT_KEY_ALGORITHM = "AES-GCM-256" as const;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const localIdentityCache = new Map<string, Promise<LocalIdentity>>();
const CHAT_REKEY_REQUIRED = "chat_rekey_required";
const chatMetaCache = new Map<string, Chat>();
// Unwrapped chat keys by `${chatId}:${keyVersion}`; a promise, so parallel
// decrypts of one history page unwrap each version once.
const chatKeyCache = new Map<string, Promise<CryptoKey>>();
// The caller's wrapped envelopes by `${chatId}:${keyVersion}` — from chat
// responses (`myChatKey`, newest only) and `GET /chats/:id/key-envelopes` (all).
const envelopeCache = new Map<string, Pick<ChatKeyEnvelope, "keyVersion" | "wrappedKey">>();
// Highest version returned by the last envelope list load, per chat.
const loadedEnvelopeVersion = new Map<string, number>();
const envelopeLoads = new Map<string, Promise<void>>();

export class EncryptionSetupError extends Error {
  constructor(
    public readonly code:
      | "unsupported"
      | "missing_local_key"
      | "key_mismatch"
      | "member_missing_key"
      | "missing_chat_key",
    message: string,
  ) {
    super(message);
    this.name = "EncryptionSetupError";
  }
}

export async function ensureUserEncryptionIdentity(user: EncryptionAwareUser) {
  const localRecord = loadStoredIdentityRecord(user.id);

  // New device / incognito: no local key but server has one.
  // Generate a fresh key pair — old messages won't be decryptable,
  // but new messaging will work (standard E2EE "new device" behaviour).
  const identity = localRecord
    ? await importStoredIdentity(user.id, localRecord)
    : await generateAndStoreIdentity(user.id);

  if (
    !user.encryptionPublicKey ||
    !user.encryptionKeyFingerprint ||
    user.encryptionPublicKeyAlgorithm !== KEY_WRAP_ALGORITHM ||
    user.encryptionPublicKey !== identity.publicKeySpki
  ) {
    await api.updateMyEncryptionKey({
      publicKey: identity.publicKeySpki,
      algorithm: identity.algorithm,
      fingerprint: identity.fingerprint,
    });
  }

  return {
    fingerprint: identity.fingerprint,
    publicKey: identity.publicKeySpki,
  };
}

export function primeChatEncryption(chats: Chat | Chat[]) {
  const items = Array.isArray(chats) ? chats : [chats];
  for (const chat of items) {
    const existing = chatMetaCache.get(chat.id);
    // A copy from React state can predate a re-key this tab already knows
    // about; it must not take the chat back to the older key version.
    if (
      existing &&
      (existing.activeKeyVersion ?? 0) > (chat.activeKeyVersion ?? 0)
    ) {
      chatMetaCache.set(chat.id, {
        ...chat,
        activeKeyVersion: existing.activeKeyVersion ?? 0,
        myChatKey: existing.myChatKey ?? null,
        rekeyRequired: existing.rekeyRequired ?? false,
      });
    } else {
      chatMetaCache.set(chat.id, chat);
    }
    rememberEnvelope(chat.id, chat.myChatKey);
  }
}

export function updateCachedChatKeyEnvelope(update: {
  chatId: string;
  activeKeyVersion: number;
  rekeyRequired?: boolean;
  myChatKey: ChatKeyEnvelope;
}) {
  rememberEnvelope(update.chatId, update.myChatKey);
  const existing = chatMetaCache.get(update.chatId);
  // Events and sync responses can arrive out of order; keep the newest version.
  if ((existing?.activeKeyVersion ?? 0) > update.activeKeyVersion) {
    return;
  }
  chatMetaCache.set(update.chatId, {
    ...(existing ?? { id: update.chatId, members: [] }),
    activeKeyVersion: update.activeKeyVersion,
    rekeyRequired: update.rekeyRequired ?? false,
    myChatKey: update.myChatKey,
  });
}

/**
 * Drops every cached chat key and envelope. Called on logout: the caches are
 * per tab, not per user, and the next account may be a member of the same chats.
 */
export function resetChatEncryptionCaches() {
  chatMetaCache.clear();
  chatKeyCache.clear();
  envelopeCache.clear();
  loadedEnvelopeVersion.clear();
  envelopeLoads.clear();
}

/** True for the API's `409 chat_rekey_required` (REST). */
export function isChatRekeyRequiredError(error: unknown) {
  const response = (
    error as {
      response?: { status?: number; data?: { code?: unknown } };
    } | null
  )?.response;
  return (
    response?.status === 409 && response.data?.code === CHAT_REKEY_REQUIRED
  );
}

/**
 * Runs an encrypted write and, if the API refuses it with
 * `409 chat_rekey_required`, runs it once more with `forceRekey`.
 */
export async function withRekeyRetry<T>(
  write: (forceRekey: boolean) => Promise<T>,
): Promise<T> {
  try {
    return await write(false);
  } catch (error) {
    if (!isChatRekeyRequiredError(error)) {
      throw error;
    }
    return write(true);
  }
}

export function getCachedChat(chatId: string) {
  return chatMetaCache.get(chatId);
}

export async function encryptMessagePayload(
  chat: Chat,
  currentUserId: string,
  text: string,
  mediaUrl?: string,
  options?: EncryptOptions,
) {
  const {
    chat: updatedChat,
    key,
    keyVersion,
  } = await ensureChatKey(chat, currentUserId, options);
  const payload = encoder.encode(JSON.stringify({ text, mediaUrl }));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      additionalData: buildMessageAAD(updatedChat.id, keyVersion),
    },
    key,
    payload,
  );

  return {
    chat: updatedChat,
    keyVersion,
    encryptedPayload: bytesToBase64(new Uint8Array(ciphertext)),
    encryptionIv: bytesToBase64(iv),
    encryptionVersion: 1,
  };
}

export async function decryptMessagePayload(
  chatOrId: Chat | string,
  message: Message,
  currentUserId: string,
) {
  if (
    !message.encryptedPayload ||
    !message.encryptionIv ||
    !message.keyVersion ||
    message.keyVersion <= 0
  ) {
    return message;
  }

  try {
    const key = await resolveChatKey(
      chatOrId,
      message.keyVersion,
      currentUserId,
    );
    const decrypted = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: base64ToBytes(message.encryptionIv),
        additionalData: buildMessageAAD(message.chatId, message.keyVersion),
      },
      key,
      base64ToBytes(message.encryptedPayload),
    );
    const payload = JSON.parse(decoder.decode(new Uint8Array(decrypted))) as {
      text?: string;
      mediaUrl?: string;
    };

    return {
      ...message,
      ...(payload.text !== undefined ? { text: payload.text } : {}),
      ...(payload.mediaUrl !== undefined ? { mediaUrl: payload.mediaUrl } : {}),
      decryptionError: null,
    };
  } catch (error) {
    console.error("Failed to decrypt message", error);
    return {
      ...message,
      text: message.text ?? "[Не вдалося розшифрувати повідомлення]",
      decryptionError: "decrypt_failed",
    };
  }
}

export async function ensureChatKey(
  chat: Chat,
  currentUserId: string,
  options?: EncryptOptions,
): Promise<ChatKeyResult> {
  const currentChat = options?.forceRekey
    ? await refreshChatMeta(chat.id)
    : await resolveChatMeta(chat);
  const activeKeyVersion = currentChat.activeKeyVersion ?? 0;

  // `rekeyRequired`: a member has no envelope for the active version, or it
  // was wrapped for a key they replaced — encrypting with it would lock them out.
  if (activeKeyVersion > 0 && !currentChat.rekeyRequired) {
    try {
      const key = await resolveChatKey(
        currentChat,
        activeKeyVersion,
        currentUserId,
      );
      return {
        chat: currentChat,
        key,
        keyVersion: activeKeyVersion,
      };
    } catch (error) {
      if (
        error instanceof EncryptionSetupError &&
        (error.code === "missing_chat_key" || error.code === "key_mismatch")
      ) {
        // Key is missing or was wrapped for a different device key — regenerate.
      } else {
        throw error;
      }
    }
  }

  return createAndSyncChatKey(currentChat, currentUserId);
}

async function createAndSyncChatKey(
  chat: Chat,
  currentUserId: string,
  isRetry = false,
): Promise<ChatKeyResult> {
  const identity = await getLocalIdentity(currentUserId);
  const members = chat.members ?? [];
  const missingKeyMember = members.find(
    (member) => !member.user.encryptionPublicKey,
  );

  if (missingKeyMember) {
    throw new EncryptionSetupError(
      "member_missing_key",
      `Користувач ${missingKeyMember.user.username} ще не має ключа для E2E-шифрування.`,
    );
  }

  const chatKey = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
  const rawChatKey = new Uint8Array(
    await crypto.subtle.exportKey("raw", chatKey),
  );
  const keyVersion = (chat.activeKeyVersion ?? 0) + 1;

  const wrappedKeys = await Promise.all(
    members.map(async (member) => {
      const publicKey = member.user.encryptionPublicKey as string;
      // Stated from the key actually used, not copied from the server: the
      // API refuses the sync if it is not the member's current fingerprint.
      const recipientKeyFingerprint = await sha256Hex(base64ToBytes(publicKey));
      if (
        member.user.encryptionKeyFingerprint &&
        member.user.encryptionKeyFingerprint !== recipientKeyFingerprint
      ) {
        throw new EncryptionSetupError(
          "key_mismatch",
          `Ключ користувача ${member.user.username} не збігається з його відбитком.`,
        );
      }

      return {
        userId: member.userId,
        wrappedKey: await wrapChatKeyForMember(rawChatKey, publicKey),
        recipientKeyFingerprint,
      };
    }),
  );

  let updatedChat: Chat;
  try {
    updatedChat = (await api.syncChatEncryption(chat.id, {
      keyVersion,
      algorithm: CHAT_KEY_ALGORITHM,
      wrappedKeys,
    })) as Chat;
  } catch (error) {
    if (isRetry || !isKeySyncConflict(error)) {
      throw error;
    }

    // Another member re-keyed first (400, version taken) or a member changed
    // keys after this chat was loaded (409): reload members' keys, then use
    // the new version if it is complete, or re-key once more.
    const freshChat = await refreshChatMeta(chat.id);
    const freshVersion = freshChat.activeKeyVersion ?? 0;
    if (freshVersion > 0 && !freshChat.rekeyRequired) {
      try {
        const key = await resolveChatKey(
          freshChat,
          freshVersion,
          currentUserId,
        );
        return { chat: freshChat, key, keyVersion: freshVersion };
      } catch (resolveError) {
        // Not readable for this browser — fall through to a new version.
        if (
          !(resolveError instanceof EncryptionSetupError) ||
          (resolveError.code !== "missing_chat_key" &&
            resolveError.code !== "key_mismatch")
        ) {
          throw resolveError;
        }
      }
    }
    return createAndSyncChatKey(freshChat, currentUserId, true);
  }

  primeChatEncryption(updatedChat);
  chatKeyCache.set(
    getChatKeyCacheId(chat.id, keyVersion),
    Promise.resolve(chatKey),
  );

  if (updatedChat.myChatKey?.keyVersion === keyVersion) {
    updateCachedChatKeyEnvelope({
      chatId: updatedChat.id,
      activeKeyVersion: updatedChat.activeKeyVersion ?? keyVersion,
      rekeyRequired: updatedChat.rekeyRequired ?? false,
      myChatKey: updatedChat.myChatKey,
    });
  } else {
    updateCachedChatKeyEnvelope({
      chatId: updatedChat.id,
      activeKeyVersion: updatedChat.activeKeyVersion ?? keyVersion,
      rekeyRequired: updatedChat.rekeyRequired ?? false,
      myChatKey: {
        keyVersion,
        wrappedKey: await wrapChatKeyForMember(
          rawChatKey,
          identity.publicKeySpki,
        ),
        algorithm: CHAT_KEY_ALGORITHM,
        createdByUserId: currentUserId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
  }

  return {
    chat: updatedChat,
    key: chatKey,
    keyVersion,
  };
}

export async function resolveChatKey(
  chatOrId: Chat | string,
  keyVersion: number,
  currentUserId: string,
) {
  const chatId = typeof chatOrId === "string" ? chatOrId : chatOrId.id;
  const cacheId = getChatKeyCacheId(chatId, keyVersion);
  const cached = chatKeyCache.get(cacheId);
  if (cached) {
    return cached;
  }

  const promise = unwrapChatKey(chatOrId, keyVersion, currentUserId);
  chatKeyCache.set(cacheId, promise);
  promise.catch(() => {
    if (chatKeyCache.get(cacheId) === promise) {
      chatKeyCache.delete(cacheId);
    }
  });
  return promise;
}

async function unwrapChatKey(
  chatOrId: Chat | string,
  keyVersion: number,
  currentUserId: string,
) {
  const envelope = await findMyEnvelope(chatOrId, keyVersion);

  if (!envelope) {
    throw new EncryptionSetupError(
      "missing_chat_key",
      "Для цього чату немає локально доступного ключа розшифрування.",
    );
  }

  const identity = await getLocalIdentity(currentUserId);
  const wrappedKey = base64ToBytes(envelope.wrappedKey);

  let rawKey: ArrayBuffer;
  try {
    rawKey = await crypto.subtle.decrypt(
      { name: "RSA-OAEP" },
      identity.privateKey,
      wrappedKey,
    );
  } catch {
    throw new EncryptionSetupError(
      "key_mismatch",
      "Ключ чату був зашифрований для іншого пристрою/ключа.",
    );
  }

  return crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
}

/**
 * The caller's envelope for one key version. Chat responses carry only the
 * newest one, so older versions come from `GET /chats/:id/key-envelopes`,
 * loaded once per chat and again only for a version newer than that load.
 */
async function findMyEnvelope(chatOrId: Chat | string, keyVersion: number) {
  const chatId = typeof chatOrId === "string" ? chatOrId : chatOrId.id;
  const cacheId = getChatKeyCacheId(chatId, keyVersion);
  const known = envelopeCache.get(cacheId);
  if (known) {
    return known;
  }

  const chat = await resolveChatMeta(chatOrId);
  if (chat.myChatKey?.keyVersion === keyVersion) {
    return chat.myChatKey;
  }

  const loadedUpTo = loadedEnvelopeVersion.get(chatId);
  if (
    loadedUpTo === undefined ||
    (keyVersion > loadedUpTo && keyVersion <= (chat.activeKeyVersion ?? 0))
  ) {
    await loadMyEnvelopes(chatId);
  }

  return envelopeCache.get(cacheId) ?? null;
}

function loadMyEnvelopes(chatId: string) {
  const inFlight = envelopeLoads.get(chatId);
  if (inFlight) {
    return inFlight;
  }

  const promise = api
    .getChatKeyEnvelopes(chatId)
    .then((envelopes: MyChatKeyEnvelope[]) => {
      let highest = 0;
      for (const envelope of envelopes) {
        rememberEnvelope(chatId, envelope);
        highest = Math.max(highest, envelope.keyVersion);
      }
      loadedEnvelopeVersion.set(chatId, highest);
    })
    .finally(() => {
      envelopeLoads.delete(chatId);
    });

  envelopeLoads.set(chatId, promise);
  return promise;
}

function rememberEnvelope(
  chatId: string,
  envelope: Pick<ChatKeyEnvelope, "keyVersion" | "wrappedKey"> | null | undefined,
) {
  if (envelope?.wrappedKey && envelope.keyVersion > 0) {
    envelopeCache.set(getChatKeyCacheId(chatId, envelope.keyVersion), {
      keyVersion: envelope.keyVersion,
      wrappedKey: envelope.wrappedKey,
    });
  }
}

function isKeySyncConflict(error: unknown) {
  const status = (error as { response?: { status?: number } } | null)
    ?.response?.status;
  return status === 400 || isChatRekeyRequiredError(error);
}

async function resolveChatMeta(chatOrId: Chat | string) {
  const chatId = typeof chatOrId === "string" ? chatOrId : chatOrId.id;
  if (typeof chatOrId !== "string") {
    primeChatEncryption(chatOrId);
  }
  const cached = chatMetaCache.get(chatId);
  const needsRefresh =
    !cached ||
    ((cached.activeKeyVersion ?? 0) > 0 &&
      cached.myChatKey?.keyVersion !== cached.activeKeyVersion);

  if (!needsRefresh) {
    return cached;
  }

  return refreshChatMeta(chatId);
}

/** Server state wins: members' current public keys and `rekeyRequired`. */
async function refreshChatMeta(chatId: string) {
  const refreshed = (await api.getChat(chatId)) as Chat;
  chatMetaCache.set(refreshed.id, refreshed);
  rememberEnvelope(refreshed.id, refreshed.myChatKey);
  return refreshed;
}

async function wrapChatKeyForMember(
  rawChatKey: Uint8Array,
  publicKeySpki: string,
) {
  const publicKey = await crypto.subtle.importKey(
    "spki",
    base64ToBytes(publicKeySpki),
    {
      name: "RSA-OAEP",
      hash: "SHA-256",
    },
    false,
    ["encrypt"],
  );
  const wrapped = await crypto.subtle.encrypt(
    { name: "RSA-OAEP" },
    publicKey,
    toArrayBuffer(rawChatKey),
  );

  return bytesToBase64(new Uint8Array(wrapped));
}

async function getLocalIdentity(userId: string) {
  const stored = loadStoredIdentityRecord(userId);
  if (!stored) {
    throw new EncryptionSetupError(
      "missing_local_key",
      "Локальний ключ цього браузера не знайдено.",
    );
  }

  return importStoredIdentity(userId, stored);
}

async function importStoredIdentity(
  userId: string,
  record: StoredIdentityRecord,
): Promise<LocalIdentity> {
  const cached = localIdentityCache.get(userId);
  if (cached) {
    return cached;
  }

  assertCryptoSupport();

  const promise = Promise.all([
    crypto.subtle.importKey(
      "jwk",
      record.privateKeyJwk,
      {
        name: "RSA-OAEP",
        hash: "SHA-256",
      },
      false,
      ["decrypt"],
    ),
    crypto.subtle.importKey(
      "spki",
      base64ToBytes(record.publicKeySpki),
      {
        name: "RSA-OAEP",
        hash: "SHA-256",
      },
      true,
      ["encrypt"],
    ),
  ]).then(([privateKey, publicKey]) => ({
    algorithm: record.algorithm,
    fingerprint: record.fingerprint,
    privateKey,
    publicKey,
    publicKeySpki: record.publicKeySpki,
  }));

  localIdentityCache.set(userId, promise);
  return promise;
}

async function generateAndStoreIdentity(
  userId: string,
): Promise<LocalIdentity> {
  assertCryptoSupport();

  const keyPair = (await crypto.subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 3072,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"],
  )) as CryptoKeyPair;

  const [publicKeySpki, privateKeyJwk] = await Promise.all([
    crypto.subtle
      .exportKey("spki", keyPair.publicKey)
      .then((value) => bytesToBase64(new Uint8Array(value))),
    crypto.subtle.exportKey("jwk", keyPair.privateKey),
  ]);
  const fingerprint = await sha256Hex(base64ToBytes(publicKeySpki));
  const record: StoredIdentityRecord = {
    algorithm: KEY_WRAP_ALGORITHM,
    fingerprint,
    privateKeyJwk,
    publicKeySpki,
  };

  localStorage.setItem(
    getLocalIdentityStorageKey(userId),
    JSON.stringify(record),
  );

  const identity: LocalIdentity = {
    algorithm: record.algorithm,
    fingerprint,
    privateKey: keyPair.privateKey,
    publicKey: keyPair.publicKey,
    publicKeySpki,
  };

  localIdentityCache.set(userId, Promise.resolve(identity));
  return identity;
}

function loadStoredIdentityRecord(userId: string): StoredIdentityRecord | null {
  assertCryptoSupport();

  const raw = localStorage.getItem(getLocalIdentityStorageKey(userId));
  if (!raw) {
    return null;
  }

  return JSON.parse(raw) as StoredIdentityRecord;
}

function getLocalIdentityStorageKey(userId: string) {
  return `${LOCAL_IDENTITY_PREFIX}${userId}`;
}

function getChatKeyCacheId(chatId: string, keyVersion: number) {
  return `${chatId}:${keyVersion}`;
}

function buildMessageAAD(chatId: string, keyVersion: number) {
  return encoder.encode(`social-network:e2ee:${chatId}:${keyVersion}:v1`);
}

async function sha256Hex(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest("SHA-256", toArrayBuffer(bytes));
  return Array.from(new Uint8Array(digest))
    .map((part) => part.toString(16).padStart(2, "0"))
    .join("");
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array) {
  return Uint8Array.from(bytes).buffer;
}

function assertCryptoSupport() {
  if (
    typeof window === "undefined" ||
    !window.crypto?.subtle ||
    !window.localStorage
  ) {
    throw new EncryptionSetupError(
      "unsupported",
      "Цей браузер не підтримує потрібні Web Crypto API для E2E-шифрування.",
    );
  }
}

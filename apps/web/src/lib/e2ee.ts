"use client";

import { api } from "@/lib/api";
import type { Chat, ChatKeyEnvelope, Message } from "@/types/chat";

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

const LOCAL_IDENTITY_PREFIX = "social-network:e2ee:identity:v1:";
const KEY_WRAP_ALGORITHM = "RSA-OAEP-3072-SHA-256" as const;
const CHAT_KEY_ALGORITHM = "AES-GCM-256" as const;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const localIdentityCache = new Map<string, Promise<LocalIdentity>>();
const chatMetaCache = new Map<string, Chat>();
const chatKeyCache = new Map<string, CryptoKey>();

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
    chatMetaCache.set(chat.id, chat);
  }
}

export function updateCachedChatKeyEnvelope(update: {
  chatId: string;
  activeKeyVersion: number;
  myChatKey: ChatKeyEnvelope;
}) {
  const existing = chatMetaCache.get(update.chatId);
  chatMetaCache.set(update.chatId, {
    ...(existing ?? { id: update.chatId, members: [] }),
    activeKeyVersion: update.activeKeyVersion,
    myChatKey: update.myChatKey,
  });
}

export function getCachedChat(chatId: string) {
  return chatMetaCache.get(chatId);
}

export async function encryptMessagePayload(
  chat: Chat,
  currentUserId: string,
  text: string,
  mediaUrl?: string,
) {
  const {
    chat: updatedChat,
    key,
    keyVersion,
  } = await ensureChatKey(chat, currentUserId);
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
): Promise<ChatKeyResult> {
  const currentChat = await resolveChatMeta(chat);
  const activeKeyVersion = currentChat.activeKeyVersion ?? 0;

  if (activeKeyVersion > 0) {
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
    members.map(async (member) => ({
      userId: member.userId,
      wrappedKey: await wrapChatKeyForMember(
        rawChatKey,
        member.user.encryptionPublicKey as string,
      ),
    })),
  );

  const updatedChat = (await api.syncChatEncryption(chat.id, {
    keyVersion,
    algorithm: CHAT_KEY_ALGORITHM,
    wrappedKeys,
  })) as Chat;

  primeChatEncryption(updatedChat);
  chatKeyCache.set(getChatKeyCacheId(chat.id, keyVersion), chatKey);

  if (updatedChat.myChatKey?.keyVersion === keyVersion) {
    updateCachedChatKeyEnvelope({
      chatId: updatedChat.id,
      activeKeyVersion: updatedChat.activeKeyVersion ?? keyVersion,
      myChatKey: updatedChat.myChatKey,
    });
  } else {
    updateCachedChatKeyEnvelope({
      chatId: updatedChat.id,
      activeKeyVersion: updatedChat.activeKeyVersion ?? keyVersion,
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

  let chat = await resolveChatMeta(chatOrId);

  if (chat.myChatKey?.keyVersion !== keyVersion) {
    chat = await resolveChatMeta(chatId);
  }

  const envelope =
    chat.myChatKey?.keyVersion === keyVersion ? chat.myChatKey : null;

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
    chatKeyCache.delete(cacheId);
    throw new EncryptionSetupError(
      "key_mismatch",
      "Ключ чату був зашифрований для іншого пристрою/ключа.",
    );
  }

  const chatKey = await crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );

  chatKeyCache.set(cacheId, chatKey);
  return chatKey;
}

async function resolveChatMeta(chatOrId: Chat | string) {
  const chatId = typeof chatOrId === "string" ? chatOrId : chatOrId.id;
  const cached =
    chatMetaCache.get(chatId) ??
    (typeof chatOrId === "string" ? undefined : chatOrId);
  const needsRefresh =
    !cached ||
    ((cached.activeKeyVersion ?? 0) > 0 &&
      cached.myChatKey?.keyVersion !== cached.activeKeyVersion);

  if (!needsRefresh) {
    if (typeof chatOrId !== "string") {
      primeChatEncryption(chatOrId);
    }
    return cached;
  }

  const refreshed = (await api.getChat(chatId)) as Chat;
  primeChatEncryption(refreshed);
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

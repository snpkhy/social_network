// Test vectors: `__fixtures__/web-v1.json` was made by the web code
// (`apps/web/src/lib/{e2ee,audioCrypto}.ts`) before it moved here. The core must
// read everything that code wrote, and what the core writes must open with a
// plain WebCrypto reference of the frozen formats (plan §3.9). Test keys only.

import { afterEach, describe, expect, it, vi } from "vitest";

import fixture from "./__fixtures__/web-v1.json";
import {
  IDENTITY_ALGORITHM,
  type ChatEncryptionApi,
  type CryptoProvider,
  type E2eeChat,
  type E2eeKeyEnvelopeListItem,
  type StoredIdentityRecord,
} from "./adapters";
import { createChatEncryption } from "./chatEncryption";
import { base64ToBytes, bytesToHex, hexToBytes } from "./encoding";
import {
  decryptMediaBytes,
  encryptMediaBytes,
  sniffMediaMime,
} from "./mediaCrypto";
import {
  createWebStorageKeyStore,
  type WebIdentityStorage,
} from "./webStorageKeyStore";

const { subtle } = globalThis.crypto;
const nodeCrypto: CryptoProvider = {
  subtle,
  getRandomValues: (array) => globalThis.crypto.getRandomValues(array),
};

const identityRecord = fixture.identityRecord as StoredIdentityRecord;
const peerIdentityRecord = fixture.peerIdentityRecord as StoredIdentityRecord;

function memoryStorage(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries));
  const storage: WebIdentityStorage = {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
  return { map, storage };
}

/** Today's `localStorage` as the web left it: one identity entry. */
function storageWithFixtureIdentity() {
  return memoryStorage({
    [fixture.identityStorageKey]: JSON.stringify(fixture.identityRecord),
  });
}

function members(): E2eeChat["members"] {
  return [
    {
      userId: fixture.userId,
      user: {
        username: "alice",
        encryptionPublicKey: identityRecord.publicKeySpki,
        encryptionPublicKeyAlgorithm: IDENTITY_ALGORITHM,
        encryptionKeyFingerprint: identityRecord.fingerprint,
      },
    },
    {
      userId: fixture.peerUserId,
      user: {
        username: "bob",
        encryptionPublicKey: peerIdentityRecord.publicKeySpki,
        encryptionPublicKeyAlgorithm: IDENTITY_ALGORITHM,
        encryptionKeyFingerprint: peerIdentityRecord.fingerprint,
      },
    },
  ];
}

const myEnvelopes = fixture.envelopes.filter(
  (envelope) => envelope.userId === fixture.userId,
);
const activeKeyVersion = Math.max(...myEnvelopes.map((e) => e.keyVersion));

/** The chat as the API returns it: only the newest envelope (`myChatKey`). */
function fixtureChat(overrides: Partial<E2eeChat> = {}): E2eeChat {
  const newest = myEnvelopes.find((e) => e.keyVersion === activeKeyVersion)!;
  return {
    id: fixture.chatId,
    members: members(),
    activeKeyVersion,
    rekeyRequired: false,
    myChatKey: {
      keyVersion: newest.keyVersion,
      wrappedKey: newest.wrappedKey,
      algorithm: "AES-GCM-256",
      recipientKeyFingerprint: newest.recipientKeyFingerprint,
      createdByUserId: fixture.userId,
      createdAt: fixture.createdAt,
      updatedAt: fixture.createdAt,
    },
    ...overrides,
  };
}

function fakeApi(chat: E2eeChat = fixtureChat()) {
  return {
    updateMyEncryptionKey: vi.fn(async () => undefined),
    getChat: vi.fn(async () => chat),
    getChatKeyEnvelopes: vi.fn(async (): Promise<E2eeKeyEnvelopeListItem[]> =>
      myEnvelopes.map(
        ({ keyVersion, wrappedKey, recipientKeyFingerprint }) => ({
          keyVersion,
          wrappedKey,
          recipientKeyFingerprint,
        }),
      ),
    ),
    syncChatEncryption: vi.fn<
      ChatEncryptionApi<E2eeChat>["syncChatEncryption"]
    >(async () => chat),
  } satisfies ChatEncryptionApi<E2eeChat>;
}

function createCore(
  api = fakeApi(),
  storage = storageWithFixtureIdentity().storage,
) {
  return createChatEncryption({
    crypto: nodeCrypto,
    keyStore: createWebStorageKeyStore(() => storage),
    api,
  });
}

// Independent reference of the frozen formats, straight on WebCrypto.
const reference = {
  async importPrivateKey(record: StoredIdentityRecord) {
    return subtle.importKey(
      "jwk",
      record.privateKeyJwk,
      { name: "RSA-OAEP", hash: "SHA-256" },
      false,
      ["decrypt"],
    );
  },
  async unwrapChatKey(record: StoredIdentityRecord, wrappedKey: string) {
    const raw = await subtle.decrypt(
      { name: "RSA-OAEP" },
      await this.importPrivateKey(record),
      base64ToBytes(wrappedKey),
    );
    return bytesToHex(new Uint8Array(raw));
  },
  async aesKey(rawHex: string) {
    return subtle.importKey("raw", hexToBytes(rawHex), "AES-GCM", false, [
      "encrypt",
      "decrypt",
    ]);
  },
  aad(chatId: string, keyVersion: number) {
    return new TextEncoder().encode(
      `social-network:e2ee:${chatId}:${keyVersion}:v1`,
    );
  },
  async decryptText(
    rawHex: string,
    chatId: string,
    keyVersion: number,
    encryptedPayload: string,
    encryptionIv: string,
  ) {
    const plaintext = await subtle.decrypt(
      {
        name: "AES-GCM",
        iv: base64ToBytes(encryptionIv),
        additionalData: this.aad(chatId, keyVersion),
      },
      await this.aesKey(rawHex),
      base64ToBytes(encryptedPayload),
    );
    return JSON.parse(new TextDecoder().decode(plaintext)) as {
      text?: string;
      mediaUrl?: string;
    };
  },
  async decryptMedia(
    rawHex: string,
    ivHex: string,
    ciphertext: Uint8Array<ArrayBuffer>,
  ) {
    const plaintext = await subtle.decrypt(
      { name: "AES-GCM", iv: hexToBytes(ivHex) },
      await this.aesKey(rawHex),
      ciphertext,
    );
    return new Uint8Array(plaintext);
  },
  async sha256Hex(bytes: Uint8Array<ArrayBuffer>) {
    return bytesToHex(new Uint8Array(await subtle.digest("SHA-256", bytes)));
  },
};

const rawKeys = fixture.rawChatKeysHex as Record<string, string>;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("fixtures themselves", () => {
  it("unwrap with the reference to the recorded raw chat keys", async () => {
    for (const envelope of fixture.envelopes) {
      const record =
        envelope.userId === fixture.userId
          ? identityRecord
          : peerIdentityRecord;
      await expect(
        reference.unwrapChatKey(record, envelope.wrappedKey),
      ).resolves.toBe(rawKeys[String(envelope.keyVersion)]);
    }
  });

  it("have the fingerprint = SHA-256 of the SPKI", async () => {
    await expect(
      reference.sha256Hex(base64ToBytes(identityRecord.publicKeySpki)),
    ).resolves.toBe(identityRecord.fingerprint);
  });
});

describe("web identity store", () => {
  it("reads the identity under today's localStorage key and JSON", async () => {
    const { storage } = storageWithFixtureIdentity();
    const store = createWebStorageKeyStore(() => storage);

    await expect(store.getIdentity(fixture.userId)).resolves.toEqual(
      fixture.identityRecord,
    );
    await expect(store.getIdentity(fixture.peerUserId)).resolves.toBeNull();
  });

  it("writes and deletes the same entry", async () => {
    const { map, storage } = memoryStorage();
    const store = createWebStorageKeyStore(() => storage);

    await store.setIdentity(fixture.userId, identityRecord, "current");
    expect(JSON.parse(map.get(fixture.identityStorageKey)!)).toEqual(
      fixture.identityRecord,
    );

    await store.deleteIdentity(fixture.userId);
    expect(map.size).toBe(0);
  });

  it("does not store the legacy slot yet (S5b)", async () => {
    const store = createWebStorageKeyStore(() => memoryStorage().storage);
    await expect(store.getIdentity(fixture.userId, "legacy")).rejects.toThrow();
  });
});

describe("reading what today's web wrote", () => {
  it("decrypts text messages of every key version", async () => {
    const api = fakeApi();
    const core = createCore(api);
    const chat = fixtureChat();
    core.primeChatEncryption(chat);

    const decrypted = await Promise.all(
      fixture.messages.map((message) =>
        core.decryptMessagePayload(
          chat,
          {
            chatId: fixture.chatId,
            encryptedPayload: message.encryptedPayload,
            encryptionIv: message.encryptionIv,
            keyVersion: message.keyVersion,
          },
          fixture.userId,
        ),
      ),
    );

    expect(new Set(fixture.messages.map((m) => m.keyVersion)).size).toBe(2);
    decrypted.forEach((message, index) => {
      const expected = fixture.messages[index]!;
      expect(message.decryptionError).toBeNull();
      expect(message.text).toBe(expected.text);
      expect(message.mediaUrl).toBe(expected.mediaUrl);
    });
    // The older version came from the envelope list, loaded once.
    expect(api.getChatKeyEnvelopes).toHaveBeenCalledTimes(1);
  });

  it("decrypts voice notes and restores their container type", async () => {
    const core = createCore();
    core.primeChatEncryption(fixtureChat());

    for (const note of fixture.media) {
      const key = await core.resolveChatKey(
        fixture.chatId,
        note.keyVersion,
        fixture.userId,
      );
      const plaintext = await decryptMediaBytes(
        nodeCrypto,
        base64ToBytes(note.ciphertextBase64),
        key,
        note.ivHex,
      );
      expect(plaintext).toEqual(base64ToBytes(note.plaintextBase64));
      expect(sniffMediaMime(plaintext, "audio/webm")).toBe(
        note.name === "mp4" ? "audio/mp4" : "audio/webm",
      );
    }
  });

  it("rejects a message bound to another key version (additional data)", async () => {
    const core = createCore();
    core.primeChatEncryption(fixtureChat());
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const v2Message = fixture.messages.find((m) => m.keyVersion === 2)!;
    const v1Message = fixture.messages.find((m) => m.keyVersion === 1)!;

    const result = await core.decryptMessagePayload(
      fixture.chatId,
      {
        chatId: fixture.chatId,
        // v2 ciphertext presented as v1: right IV, wrong key and AAD.
        encryptedPayload: v2Message.encryptedPayload,
        encryptionIv: v2Message.encryptionIv,
        keyVersion: v1Message.keyVersion,
      },
      fixture.userId,
    );

    expect(result.decryptionError).toBe("decrypt_failed");
  });
});

describe("what the core writes opens with the reference", () => {
  it("encrypts text with a base64 IV and the chat/version additional data", async () => {
    const core = createCore();
    const chat = fixtureChat();

    const out = await core.encryptMessagePayload(
      chat,
      fixture.userId,
      "Привіт 👋🏽",
      "/uploads/media/x.jpg",
    );

    expect(out.keyVersion).toBe(activeKeyVersion);
    expect(out.encryptionVersion).toBe(1);
    expect(base64ToBytes(out.encryptionIv)).toHaveLength(12);
    await expect(
      reference.decryptText(
        rawKeys[String(out.keyVersion)]!,
        fixture.chatId,
        out.keyVersion,
        out.encryptedPayload,
        out.encryptionIv,
      ),
    ).resolves.toEqual({ text: "Привіт 👋🏽", mediaUrl: "/uploads/media/x.jpg" });
  });

  it("encrypts media with a hex IV and no additional data", async () => {
    const core = createCore();
    core.primeChatEncryption(fixtureChat());
    const key = await core.resolveChatKey(fixture.chatId, 1, fixture.userId);
    const plaintext = base64ToBytes(fixture.media[0]!.plaintextBase64);

    const { ciphertext, ivHex } = await encryptMediaBytes(
      nodeCrypto,
      plaintext,
      key,
    );

    expect(ivHex).toMatch(/^[0-9a-f]{24}$/);
    await expect(
      reference.decryptMedia(rawKeys["1"]!, ivHex, ciphertext),
    ).resolves.toEqual(plaintext);
  });

  it("wraps a new chat key for every member's public key", async () => {
    const api = fakeApi();
    const core = createCore(api);
    api.syncChatEncryption.mockImplementation(async (_chatId, body) => {
      const mine = body.wrappedKeys.find(
        (item) => item.userId === fixture.userId,
      )!;
      const synced = fixtureChat({
        activeKeyVersion: body.keyVersion,
        myChatKey: {
          keyVersion: body.keyVersion,
          wrappedKey: mine.wrappedKey,
          algorithm: body.algorithm,
          recipientKeyFingerprint: mine.recipientKeyFingerprint ?? null,
          createdByUserId: fixture.userId,
          createdAt: fixture.createdAt,
          updatedAt: fixture.createdAt,
        },
      });
      api.getChat.mockResolvedValue(synced);
      return synced;
    });

    const result = await core.ensureChatKey(
      fixtureChat({ rekeyRequired: true }),
      fixture.userId,
    );

    expect(result.keyVersion).toBe(activeKeyVersion + 1);
    const body = api.syncChatEncryption.mock.calls[0]![1];
    expect(body.algorithm).toBe("AES-GCM-256");
    expect(body.keyVersion).toBe(activeKeyVersion + 1);

    const unwrapped = await Promise.all(
      body.wrappedKeys.map(async (item) => {
        const record =
          item.userId === fixture.userId ? identityRecord : peerIdentityRecord;
        expect(item.recipientKeyFingerprint).toBe(record.fingerprint);
        return reference.unwrapChatKey(record, item.wrappedKey);
      }),
    );
    expect(unwrapped).toHaveLength(2);
    expect(unwrapped[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(unwrapped[1]).toBe(unwrapped[0]);

    // The key the core encrypts with is the one it wrapped.
    const out = await core.encryptMessagePayload(
      result.chat,
      fixture.userId,
      "after re-key",
    );
    expect(out.keyVersion).toBe(activeKeyVersion + 1);
    await expect(
      reference.decryptText(
        unwrapped[0]!,
        fixture.chatId,
        out.keyVersion,
        out.encryptedPayload,
        out.encryptionIv,
      ),
    ).resolves.toEqual({ text: "after re-key" });
  });
});

describe("identity", () => {
  it("uploads the local public key when the server holds another one", async () => {
    const api = fakeApi();
    const core = createCore(api);

    await core.ensureUserEncryptionIdentity({
      id: fixture.userId,
      encryptionPublicKey: peerIdentityRecord.publicKeySpki,
      encryptionPublicKeyAlgorithm: IDENTITY_ALGORITHM,
      encryptionKeyFingerprint: peerIdentityRecord.fingerprint,
    });

    expect(api.updateMyEncryptionKey).toHaveBeenCalledWith({
      publicKey: identityRecord.publicKeySpki,
      algorithm: IDENTITY_ALGORITHM,
      fingerprint: identityRecord.fingerprint,
    });
  });

  it("keeps a stored identity that matches the server", async () => {
    const api = fakeApi();
    const core = createCore(api);

    const identity = await core.ensureUserEncryptionIdentity({
      id: fixture.userId,
      encryptionPublicKey: identityRecord.publicKeySpki,
      encryptionPublicKeyAlgorithm: IDENTITY_ALGORITHM,
      encryptionKeyFingerprint: identityRecord.fingerprint,
    });

    expect(identity).toEqual({
      fingerprint: identityRecord.fingerprint,
      publicKey: identityRecord.publicKeySpki,
    });
    expect(api.updateMyEncryptionKey).not.toHaveBeenCalled();
  });

  it("generates a web-shaped record when the device has none", async () => {
    const api = fakeApi();
    const { map, storage } = memoryStorage();
    const core = createCore(api, storage);

    const identity = await core.ensureUserEncryptionIdentity({
      id: fixture.userId,
    });

    const stored = JSON.parse(
      map.get(fixture.identityStorageKey)!,
    ) as StoredIdentityRecord;
    expect(Object.keys(stored).sort()).toEqual(
      Object.keys(fixture.identityRecord).sort(),
    );
    expect(Object.keys(stored.privateKeyJwk).sort()).toEqual(
      Object.keys(fixture.identityRecord.privateKeyJwk).sort(),
    );
    expect(stored.algorithm).toBe(IDENTITY_ALGORITHM);
    expect(stored.publicKeySpki).toBe(identity.publicKey);
    await expect(
      reference.sha256Hex(base64ToBytes(stored.publicKeySpki)),
    ).resolves.toBe(stored.fingerprint);
    await expect(reference.importPrivateKey(stored)).resolves.toBeTruthy();
    expect(api.updateMyEncryptionKey).toHaveBeenCalledWith({
      publicKey: stored.publicKeySpki,
      algorithm: IDENTITY_ALGORITHM,
      fingerprint: stored.fingerprint,
    });
  }, 30_000);
});

describe("chat key caches", () => {
  const envelopeOf = (keyVersion: number) =>
    myEnvelopes.find((e) => e.keyVersion === keyVersion)!;
  const messageOf = (keyVersion: number) => {
    const message = fixture.messages.find((m) => m.keyVersion === keyVersion)!;
    return {
      expectedText: message.text,
      message: {
        chatId: fixture.chatId,
        encryptedPayload: message.encryptedPayload,
        encryptionIv: message.encryptionIv,
        keyVersion: message.keyVersion,
      },
    };
  };
  const chatAt = (keyVersion: number, wrappedKey: string) =>
    fixtureChat({
      activeKeyVersion: keyVersion,
      myChatKey: {
        keyVersion,
        wrappedKey,
        algorithm: "AES-GCM-256",
        createdByUserId: fixture.userId,
        createdAt: fixture.createdAt,
        updatedAt: fixture.createdAt,
      },
    });

  it("resetChatEncryptionCaches drops unwrapped keys (logout)", async () => {
    const api = fakeApi();
    const core = createCore(api);
    const { message, expectedText } = messageOf(1);

    core.primeChatEncryption(fixtureChat());
    await core.decryptMessagePayload(fixture.chatId, message, fixture.userId);
    core.resetChatEncryptionCaches();
    core.primeChatEncryption(fixtureChat());
    const again = await core.decryptMessagePayload(
      fixture.chatId,
      message,
      fixture.userId,
    );

    expect(again.text).toBe(expectedText);
    expect(api.getChatKeyEnvelopes).toHaveBeenCalledTimes(2);
  });

  it("keeps the newest key version when updates arrive out of order", () => {
    const core = createCore();
    const update = (keyVersion: number) => ({
      chatId: fixture.chatId,
      activeKeyVersion: keyVersion,
      myChatKey: chatAt(keyVersion, `wrapped-${keyVersion}`).myChatKey!,
    });

    core.updateCachedChatKeyEnvelope(update(3));
    core.updateCachedChatKeyEnvelope(update(2));

    expect(core.getCachedChat(fixture.chatId)?.activeKeyVersion).toBe(3);
    expect(core.getCachedChat(fixture.chatId)?.myChatKey?.keyVersion).toBe(3);
  });

  it("reloads the envelope list for a version newer than the last load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const api = fakeApi();
    api.getChatKeyEnvelopes.mockResolvedValueOnce([
      { ...envelopeOf(1), recipientKeyFingerprint: null },
    ]);
    const core = createCore(api);
    const { message, expectedText } = messageOf(2);

    // The list is loaded while the chat is at v1: v2 is not in it yet.
    core.primeChatEncryption(chatAt(1, envelopeOf(1).wrappedKey));
    const early = await core.decryptMessagePayload(
      fixture.chatId,
      message,
      fixture.userId,
    );
    expect(early.decryptionError).toBe("decrypt_failed");

    // The chat moved on to v3; v2 is neither in `myChatKey` nor in the cache.
    core.primeChatEncryption(chatAt(3, "unused"));
    const later = await core.decryptMessagePayload(
      fixture.chatId,
      message,
      fixture.userId,
    );

    expect(later.text).toBe(expectedText);
    expect(api.getChatKeyEnvelopes).toHaveBeenCalledTimes(2);
  });

  it("retries a key whose first unwrap failed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const api = fakeApi();
    api.getChatKeyEnvelopes.mockRejectedValueOnce(new Error("network"));
    const core = createCore(api);
    const { message, expectedText } = messageOf(1);
    core.primeChatEncryption(fixtureChat());

    const failed = await core.decryptMessagePayload(
      fixture.chatId,
      message,
      fixture.userId,
    );
    const retried = await core.decryptMessagePayload(
      fixture.chatId,
      message,
      fixture.userId,
    );

    expect(failed.decryptionError).toBe("decrypt_failed");
    expect(retried.text).toBe(expectedText);
  });
});

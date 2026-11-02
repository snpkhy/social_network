import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chat, Message } from '@repo/client-core';

// Fake API that keeps chat key envelopes like the server does: one row per
// (member, keyVersion), the chat response carries only the newest one.
const server = vi.hoisted(() => {
  type Envelope = {
    userId: string;
    keyVersion: number;
    wrappedKey: string;
    recipientKeyFingerprint: string | null;
  };
  const state = {
    chatId: 'chat-1',
    activeKeyVersion: 0,
    envelopes: [] as Envelope[],
    users: {} as Record<string, { publicKey: string; fingerprint: string }>,
    // Called once with the sync body before it is applied; return a status to fail it.
    failNextSync: null as null | number,
  };

  const members = () =>
    Object.entries(state.users).map(([userId, key]) => ({
      userId,
      user: {
        id: userId,
        username: userId,
        encryptionPublicKey: key.publicKey,
        encryptionPublicKeyAlgorithm: 'RSA-OAEP-3072-SHA-256',
        encryptionKeyFingerprint: key.fingerprint,
      },
    }));

  const chatFor = (userId: string) => {
    const active = state.envelopes.filter(
      (envelope) => envelope.keyVersion === state.activeKeyVersion,
    );
    const mine = active.find((envelope) => envelope.userId === userId);
    const rekeyRequired =
      state.activeKeyVersion === 0 ||
      Object.entries(state.users).some(([memberId, key]) => {
        const envelope = active.find((item) => item.userId === memberId);
        return (
          !envelope ||
          envelope.recipientKeyFingerprint === null ||
          envelope.recipientKeyFingerprint !== key.fingerprint
        );
      });

    return {
      id: state.chatId,
      members: members(),
      activeKeyVersion: state.activeKeyVersion,
      rekeyRequired,
      myChatKey: mine
        ? {
            keyVersion: mine.keyVersion,
            wrappedKey: mine.wrappedKey,
            algorithm: 'AES-GCM-256',
            recipientKeyFingerprint: mine.recipientKeyFingerprint,
            createdByUserId: userId,
            createdAt: '2026-11-01T00:00:00.000Z',
            updatedAt: '2026-11-01T00:00:00.000Z',
          }
        : null,
    };
  };

  return { state, chatFor, me: 'alice' };
});

const api = vi.hoisted(() => ({
  updateMyEncryptionKey: vi.fn(),
  getChat: vi.fn(),
  getChatKeyEnvelopes: vi.fn(),
  syncChatEncryption: vi.fn(),
}));

vi.mock('@/lib/api', () => ({ api }));

function httpError(status: number, code?: string) {
  return Object.assign(new Error(`HTTP ${status}`), {
    response: { status, data: code ? { code } : {} },
  });
}

async function loadE2ee() {
  vi.resetModules();
  return import('../e2ee');
}

type PublicKeyRecord = { publicKey: string; fingerprint: string };

// Bob's public keys: v1 and the one after he "opens a new browser".
const bobKeys: PublicKeyRecord[] = [];

async function generatePublicKeyRecord(): Promise<PublicKeyRecord> {
  const pair = (await crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 3072,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt'],
  )) as CryptoKeyPair;
  const spki = new Uint8Array(
    await crypto.subtle.exportKey('spki', pair.publicKey),
  );
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', spki));
  return {
    publicKey: btoa(String.fromCharCode(...spki)),
    fingerprint: Array.from(digest)
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join(''),
  };
}

async function setUpIdentity(e2ee: Awaited<ReturnType<typeof loadE2ee>>) {
  const identity = await e2ee.ensureUserEncryptionIdentity({ id: server.me });
  server.state.users[server.me] = {
    publicKey: identity.publicKey,
    fingerprint: identity.fingerprint,
  };
  server.state.users.bob = { ...bobKeys[0]! };
}

function replaceBobKey() {
  server.state.users.bob = { ...bobKeys[1]! };
}

describe('e2ee chat keys', () => {
  beforeAll(async () => {
    bobKeys.push(await generatePublicKeyRecord(), await generatePublicKeyRecord());
  }, 30_000);

  beforeEach(() => {
    localStorage.clear();
    Object.assign(server.state, {
      activeKeyVersion: 0,
      envelopes: [],
      users: {},
      failNextSync: null,
    });

    api.updateMyEncryptionKey.mockResolvedValue(undefined);
    api.getChat.mockImplementation(async () => server.chatFor(server.me));
    api.getChatKeyEnvelopes.mockImplementation(async () =>
      server.state.envelopes
        .filter((envelope) => envelope.userId === server.me)
        .sort((left, right) => left.keyVersion - right.keyVersion)
        .map(({ keyVersion, wrappedKey, recipientKeyFingerprint }) => ({
          keyVersion,
          wrappedKey,
          recipientKeyFingerprint,
        })),
    );
    api.syncChatEncryption.mockImplementation(
      async (
        _chatId: string,
        body: {
          keyVersion: number;
          wrappedKeys: Array<{
            userId: string;
            wrappedKey: string;
            recipientKeyFingerprint?: string;
          }>;
        },
      ) => {
        if (server.state.failNextSync) {
          const status = server.state.failNextSync;
          server.state.failNextSync = null;
          throw httpError(
            status,
            status === 409 ? 'chat_rekey_required' : undefined,
          );
        }
        server.state.activeKeyVersion = body.keyVersion;
        for (const item of body.wrappedKeys) {
          server.state.envelopes.push({
            userId: item.userId,
            keyVersion: body.keyVersion,
            wrappedKey: item.wrappedKey,
            recipientKeyFingerprint: item.recipientKeyFingerprint ?? null,
          });
        }
        return server.chatFor(server.me);
      },
    );
  });

  it('reads messages of older key versions after a reload', async () => {
    let e2ee = await loadE2ee();
    await setUpIdentity(e2ee);

    const chatV0 = server.chatFor(server.me) as Chat;
    const first = await e2ee.encryptMessagePayload(chatV0, server.me, 'first');
    expect(first.keyVersion).toBe(1);

    // Bob replaces his key: the API now asks for a new version.
    replaceBobKey();
    const chatStale = server.chatFor(server.me) as Chat;
    expect(chatStale.rekeyRequired).toBe(true);
    const second = await e2ee.encryptMessagePayload(
      chatStale,
      server.me,
      'second',
    );
    expect(second.keyVersion).toBe(2);

    // Reload: in-memory caches are gone, the chat carries only version 2.
    e2ee = await loadE2ee();
    const reloadedChat = server.chatFor(server.me) as Chat;
    expect(reloadedChat.myChatKey?.keyVersion).toBe(2);
    e2ee.primeChatEncryption(reloadedChat);

    const toMessage = (
      id: string,
      payload: typeof first,
    ): Message => ({
      id,
      chatId: server.state.chatId,
      senderId: server.me,
      encryptedPayload: payload.encryptedPayload,
      encryptionIv: payload.encryptionIv,
      encryptionVersion: payload.encryptionVersion,
      keyVersion: payload.keyVersion,
      createdAt: '2026-11-01T00:00:00.000Z',
    });

    const [oldMessage, newMessage, oldAgain] = await Promise.all([
      e2ee.decryptMessagePayload(reloadedChat, toMessage('m1', first), server.me),
      e2ee.decryptMessagePayload(reloadedChat, toMessage('m2', second), server.me),
      e2ee.decryptMessagePayload(reloadedChat, toMessage('m3', first), server.me),
    ]);

    expect(oldMessage.text).toBe('first');
    expect(oldMessage.decryptionError).toBeNull();
    expect(newMessage.text).toBe('second');
    expect(oldAgain.text).toBe('first');
    // One envelope list load for the whole page of messages.
    expect(api.getChatKeyEnvelopes).toHaveBeenCalledTimes(1);
  });

  it('re-keys when the chat says rekeyRequired, stating each recipient fingerprint', async () => {
    const e2ee = await loadE2ee();
    await setUpIdentity(e2ee);
    await e2ee.ensureChatKey(server.chatFor(server.me) as Chat, server.me);

    // Legacy envelopes have no fingerprint: the API flags the chat.
    for (const envelope of server.state.envelopes) {
      envelope.recipientKeyFingerprint = null;
    }
    api.syncChatEncryption.mockClear();

    const result = await e2ee.ensureChatKey(
      server.chatFor(server.me) as Chat,
      server.me,
    );

    expect(result.keyVersion).toBe(2);
    expect(api.syncChatEncryption).toHaveBeenCalledWith(
      server.state.chatId,
      expect.objectContaining({
        keyVersion: 2,
        wrappedKeys: expect.arrayContaining([
          expect.objectContaining({
            userId: 'bob',
            recipientKeyFingerprint: bobKeys[0]!.fingerprint,
          }),
          expect.objectContaining({
            userId: server.me,
            recipientKeyFingerprint: server.state.users[server.me]!.fingerprint,
          }),
        ]),
      }),
    );
  });

  it('keeps using a current key without re-keying', async () => {
    const e2ee = await loadE2ee();
    await setUpIdentity(e2ee);
    await e2ee.ensureChatKey(server.chatFor(server.me) as Chat, server.me);
    api.syncChatEncryption.mockClear();

    const result = await e2ee.ensureChatKey(
      server.chatFor(server.me) as Chat,
      server.me,
    );

    expect(result.keyVersion).toBe(1);
    expect(api.syncChatEncryption).not.toHaveBeenCalled();
  });

  it('forceRekey (after 409) reloads the chat and creates a new version for the new key', async () => {
    const e2ee = await loadE2ee();
    await setUpIdentity(e2ee);
    const staleChat = server.chatFor(server.me) as Chat;
    await e2ee.ensureChatKey(staleChat, server.me);
    const cachedChat = server.chatFor(server.me) as Chat;

    // Bob changed keys; this tab still holds a chat without rekeyRequired.
    replaceBobKey();
    api.getChat.mockClear();

    const result = await e2ee.ensureChatKey(cachedChat, server.me, {
      forceRekey: true,
    });

    expect(api.getChat).toHaveBeenCalled();
    expect(result.keyVersion).toBe(2);
    expect(
      server.state.envelopes.find(
        (envelope) => envelope.userId === 'bob' && envelope.keyVersion === 2,
      )?.recipientKeyFingerprint,
    ).toBe(bobKeys[1]!.fingerprint);
  });

  it('retries a sync rejected with 409 once, with reloaded member keys', async () => {
    const e2ee = await loadE2ee();
    await setUpIdentity(e2ee);
    server.state.failNextSync = 409;

    const result = await e2ee.ensureChatKey(
      server.chatFor(server.me) as Chat,
      server.me,
    );

    expect(result.keyVersion).toBe(1);
    expect(api.syncChatEncryption).toHaveBeenCalledTimes(2);
    expect(api.getChat).toHaveBeenCalled();
  });

  it('after losing a re-key race (400) uses the version the other member created', async () => {
    const e2ee = await loadE2ee();
    await setUpIdentity(e2ee);
    await e2ee.ensureChatKey(server.chatFor(server.me) as Chat, server.me);
    const staleChat = server.chatFor(server.me) as Chat;

    // Bob re-keys to v2 first; this tab still thinks v1 needs a re-key.
    for (const envelope of server.state.envelopes) {
      envelope.recipientKeyFingerprint = null;
    }
    const legacyChat = server.chatFor(server.me) as Chat;
    api.syncChatEncryption.mockImplementationOnce(async (_id, body) => {
      // Someone else's sync landed in between: store theirs, refuse ours.
      server.state.activeKeyVersion = body.keyVersion;
      for (const item of body.wrappedKeys) {
        server.state.envelopes.push({
          userId: item.userId,
          keyVersion: body.keyVersion,
          wrappedKey: item.wrappedKey,
          recipientKeyFingerprint: item.recipientKeyFingerprint ?? null,
        });
      }
      throw httpError(400);
    });

    const result = await e2ee.ensureChatKey(
      { ...legacyChat, members: staleChat.members },
      server.me,
    );

    expect(result.keyVersion).toBe(2);
    expect(api.syncChatEncryption).toHaveBeenCalledTimes(2);
  });

  it('gives up after a second sync conflict', async () => {
    const e2ee = await loadE2ee();
    await setUpIdentity(e2ee);
    api.syncChatEncryption.mockRejectedValue(
      httpError(409, 'chat_rekey_required'),
    );

    await expect(
      e2ee.ensureChatKey(server.chatFor(server.me) as Chat, server.me),
    ).rejects.toMatchObject({ response: { status: 409 } });
    expect(api.syncChatEncryption).toHaveBeenCalledTimes(2);
  });

  it('refuses to wrap for a member whose public key does not match their fingerprint', async () => {
    const e2ee = await loadE2ee();
    await setUpIdentity(e2ee);
    server.state.users.bob = {
      publicKey: bobKeys[1]!.publicKey,
      fingerprint: bobKeys[0]!.fingerprint,
    };

    await expect(
      e2ee.ensureChatKey(server.chatFor(server.me) as Chat, server.me),
    ).rejects.toMatchObject({ code: 'key_mismatch' });
    expect(api.syncChatEncryption).not.toHaveBeenCalled();
  });

  it('does not let a stale chat copy from React state undo a newer key version', async () => {
    const e2ee = await loadE2ee();
    await setUpIdentity(e2ee);
    const chatV0 = server.chatFor(server.me) as Chat;
    await e2ee.ensureChatKey(chatV0, server.me);

    e2ee.primeChatEncryption(chatV0);

    expect(e2ee.getCachedChat(server.state.chatId)?.activeKeyVersion).toBe(1);
  });

  it('withRekeyRetry runs the write once more with forceRekey on 409 only', async () => {
    const e2ee = await loadE2ee();
    const write = vi
      .fn()
      .mockRejectedValueOnce(httpError(409, 'chat_rekey_required'))
      .mockResolvedValueOnce('saved');

    await expect(e2ee.withRekeyRetry(write)).resolves.toBe('saved');
    expect(write.mock.calls).toEqual([[false], [true]]);

    const failing = vi.fn().mockRejectedValue(httpError(500));
    await expect(e2ee.withRekeyRetry(failing)).rejects.toMatchObject({
      response: { status: 500 },
    });
    expect(failing).toHaveBeenCalledTimes(1);

    const stale = vi
      .fn()
      .mockRejectedValue(httpError(409, 'chat_rekey_required'));
    await expect(e2ee.withRekeyRetry(stale)).rejects.toBeTruthy();
    expect(stale).toHaveBeenCalledTimes(2);
  });

  it('recognises the API chat_rekey_required error only', async () => {
    const e2ee = await loadE2ee();

    expect(
      e2ee.isChatRekeyRequiredError(httpError(409, 'chat_rekey_required')),
    ).toBe(true);
    expect(e2ee.isChatRekeyRequiredError(httpError(409))).toBe(false);
    expect(e2ee.isChatRekeyRequiredError(httpError(400))).toBe(false);
    expect(e2ee.isChatRekeyRequiredError(new Error('x'))).toBe(false);
  });
});

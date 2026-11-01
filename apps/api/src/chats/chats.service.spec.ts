import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ChatsService } from './chats.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { RealtimeService } from 'src/realtime/realtime.service';
import { ChatRekeyRequiredException } from './chat-rekey-required.exception';

describe('ChatsService', () => {
  let service: ChatsService;
  let prisma: {
    chat: {
      findMany: jest.Mock;
      create: jest.Mock;
      findFirst: jest.Mock;
      findManyWithInclude?: jest.Mock;
    };
    chatMember: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      updateMany: jest.Mock;
    };
    chatKeyEnvelope: {
      findMany: jest.Mock;
      createMany: jest.Mock;
    };
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };
  let tx: {
    chat: { updateMany: jest.Mock };
    chatKeyEnvelope: { createMany: jest.Mock };
  };
  let realtimeService: {
    emitChatKeyUpdated: jest.Mock;
  };

  beforeEach(async () => {
    tx = {
      chat: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      chatKeyEnvelope: { createMany: jest.fn() },
    };
    prisma = {
      chat: {
        findMany: jest.fn(),
        create: jest.fn(),
        findFirst: jest.fn(),
      },
      chatMember: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        updateMany: jest.fn(),
      },
      chatKeyEnvelope: {
        findMany: jest.fn().mockResolvedValue([]),
        createMany: jest.fn(),
      },
      $queryRaw: jest.fn(),
      $transaction: jest.fn(async (callback: (tx: any) => Promise<unknown>) =>
        callback(tx),
      ),
    };
    realtimeService = {
      emitChatKeyUpdated: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatsService,
        { provide: PrismaService, useValue: prisma },
        { provide: RealtimeService, useValue: realtimeService },
      ],
    }).compile();

    service = module.get<ChatsService>(ChatsService);
  });

  it('ignores malformed direct chats and creates a new exact pair chat', async () => {
    prisma.chat.findMany.mockResolvedValue([
      {
        id: 'bad-chat',
        type: 'DIRECT',
        activeKeyVersion: 0,
        createdAt: new Date('2026-03-31T12:00:00.000Z'),
        keyEnvelopes: [],
        messages: [],
        members: [
          { userId: 'user-a', user: { id: 'user-a', username: 'A' } },
          { userId: 'user-b', user: { id: 'user-b', username: 'B' } },
          { userId: 'user-c', user: { id: 'user-c', username: 'C' } },
        ],
      },
    ]);
    prisma.chat.create.mockResolvedValue({
      id: 'new-chat',
      type: 'DIRECT',
      activeKeyVersion: 0,
      createdAt: new Date('2026-03-31T12:01:00.000Z'),
      keyEnvelopes: [],
      messages: [],
      members: [
        { userId: 'user-a', user: { id: 'user-a', username: 'A' } },
        { userId: 'user-b', user: { id: 'user-b', username: 'B' } },
      ],
    });

    const result = await service.getOrCreateDirectChat('user-a', 'user-b');

    expect(prisma.chat.create).toHaveBeenCalled();
    expect(result).toEqual(
      expect.objectContaining({
        created: true,
        chat: expect.objectContaining({
          id: 'new-chat',
          members: expect.arrayContaining([
            expect.objectContaining({ userId: 'user-a' }),
            expect.objectContaining({ userId: 'user-b' }),
          ]),
        }),
      }),
    );
  });

  it('throws when the user is not a chat member', async () => {
    prisma.chatMember.findFirst.mockResolvedValue(null);

    await expect(
      service.assertMember('chat-1', 'user-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('loads chats with unread counts and chat key envelope metadata', async () => {
    prisma.chat.findMany.mockResolvedValue([
      {
        id: 'chat-1',
        type: 'DIRECT',
        activeKeyVersion: 2,
        createdAt: new Date('2026-03-31T10:00:00.000Z'),
        members: [{ userId: 'user-1' }, { userId: 'user-2' }],
        messages: [],
        keyEnvelopes: [
          {
            keyVersion: 2,
            wrappedKey: 'wrapped-key',
            algorithm: 'AES-GCM-256',
            createdByUserId: 'user-1',
            createdAt: new Date('2026-03-31T09:59:00.000Z'),
            updatedAt: new Date('2026-03-31T09:59:00.000Z'),
          },
        ],
      },
    ]);
    prisma.$queryRaw.mockResolvedValue([
      {
        chatId: 'chat-1',
        unreadCount: 3,
      },
    ]);

    const result = await service.getUserChats('user-1');

    expect(prisma.chat.findMany).toHaveBeenCalled();
    expect(result).toEqual([
      expect.objectContaining({
        id: 'chat-1',
        unreadCount: 3,
        activeKeyVersion: 2,
        myChatKey: expect.objectContaining({
          keyVersion: 2,
          wrappedKey: 'wrapped-key',
        }),
      }),
    ]);
  });

  it('throws when marking a chat as read for a non-member', async () => {
    prisma.chatMember.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.markAsRead('chat-1', 'user-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  describe('chat key envelopes (A6a)', () => {
    const member = (userId: string, fingerprint: string | null) => ({
      userId,
      user: {
        id: userId,
        username: userId,
        encryptionKeyFingerprint: fingerprint,
      },
    });
    const chatRow = (activeKeyVersion: number) => ({
      id: 'chat-1',
      type: 'DIRECT',
      activeKeyVersion,
      createdAt: new Date('2026-11-01T10:00:00.000Z'),
      members: [member('user-1', 'fp-1'), member('user-2', 'fp-2')],
      keyEnvelopes: [],
    });

    it("returns all of the caller's envelopes, oldest first", async () => {
      prisma.chatMember.findFirst.mockResolvedValue({ id: 'm-1' });
      prisma.chatKeyEnvelope.findMany.mockResolvedValue([
        { keyVersion: 1, wrappedKey: 'w1', recipientKeyFingerprint: null },
        { keyVersion: 2, wrappedKey: 'w2', recipientKeyFingerprint: 'fp-1' },
      ]);

      const result = await service.getMyChatKeyEnvelopes('chat-1', 'user-1');

      expect(prisma.chatKeyEnvelope.findMany).toHaveBeenCalledWith({
        where: { chatId: 'chat-1', userId: 'user-1' },
        orderBy: { keyVersion: 'asc' },
        select: {
          keyVersion: true,
          wrappedKey: true,
          recipientKeyFingerprint: true,
        },
      });
      expect(result).toHaveLength(2);
    });

    it('refuses the envelope list to a non-member', async () => {
      prisma.chatMember.findFirst.mockResolvedValue(null);

      await expect(
        service.getMyChatKeyEnvelopes('chat-1', 'outsider'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.chatKeyEnvelope.findMany).not.toHaveBeenCalled();
    });

    it.each([
      ['every envelope matches the current keys', ['fp-1', 'fp-2'], false],
      ['an envelope has a null (legacy) fingerprint', ['fp-1', null], true],
      ['a member replaced their key', ['fp-1', 'fp-old'], true],
      ['a member has no envelope', ['fp-1'], true],
    ])('rekeyRequired when %s', async (_label, fingerprints, expected) => {
      prisma.chat.findFirst.mockResolvedValue(chatRow(2));
      prisma.chatKeyEnvelope.findMany.mockResolvedValue(
        fingerprints.map((fingerprint, index) => ({
          chatId: 'chat-1',
          userId: `user-${index + 1}`,
          recipientKeyFingerprint: fingerprint,
        })),
      );

      const chat = await service.getChatById('chat-1', 'user-1');

      expect(chat.rekeyRequired).toBe(expected);
      expect(prisma.chatKeyEnvelope.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { OR: [{ chatId: 'chat-1', keyVersion: 2 }] },
        }),
      );
    });

    it('rekeyRequired for a chat without a key yet, without querying envelopes', async () => {
      prisma.chat.findFirst.mockResolvedValue(chatRow(0));

      const chat = await service.getChatById('chat-1', 'user-1');

      expect(chat.rekeyRequired).toBe(true);
      expect(prisma.chatKeyEnvelope.findMany).not.toHaveBeenCalled();
    });

    describe('assertChatKeyCurrent', () => {
      beforeEach(() => {
        prisma.chatMember.findMany.mockResolvedValue([
          { userId: 'user-1', user: { encryptionKeyFingerprint: 'fp-1' } },
          { userId: 'user-2', user: { encryptionKeyFingerprint: 'fp-2' } },
        ]);
      });

      it('accepts current and null (unknown) fingerprints', async () => {
        prisma.chatKeyEnvelope.findMany.mockResolvedValue([
          { userId: 'user-1', recipientKeyFingerprint: 'fp-1' },
          { userId: 'user-2', recipientKeyFingerprint: null },
        ]);

        await expect(
          service.assertChatKeyCurrent('chat-1', 2),
        ).resolves.toBeUndefined();
      });

      it('rejects an envelope wrapped for a replaced key', async () => {
        prisma.chatKeyEnvelope.findMany.mockResolvedValue([
          { userId: 'user-1', recipientKeyFingerprint: 'fp-1' },
          { userId: 'user-2', recipientKeyFingerprint: 'fp-old' },
        ]);

        await expect(
          service.assertChatKeyCurrent('chat-1', 2),
        ).rejects.toBeInstanceOf(ChatRekeyRequiredException);
      });

      it('rejects a version where a member has no envelope', async () => {
        prisma.chatKeyEnvelope.findMany.mockResolvedValue([
          { userId: 'user-1', recipientKeyFingerprint: 'fp-1' },
        ]);

        await expect(
          service.assertChatKeyCurrent('chat-1', 2),
        ).rejects.toMatchObject({
          status: 409,
          response: expect.objectContaining({ code: 'chat_rekey_required' }),
        });
      });
    });

    describe('syncChatEncryption', () => {
      const dto = (fingerprints: Array<string | undefined>) => ({
        keyVersion: 3,
        algorithm: 'AES-GCM-256',
        wrappedKeys: fingerprints.map((fingerprint, index) => ({
          userId: `user-${index + 1}`,
          wrappedKey: 'w'.repeat(40),
          ...(fingerprint ? { recipientKeyFingerprint: fingerprint } : {}),
        })),
      });

      beforeEach(() => {
        prisma.chat.findFirst
          .mockResolvedValueOnce(chatRow(2))
          .mockResolvedValue(chatRow(3));
      });

      it('stores the fingerprint each envelope was wrapped for', async () => {
        await service.syncChatEncryption(
          'chat-1',
          'user-1',
          dto(['fp-1', 'fp-2']),
        );

        expect(tx.chat.updateMany).toHaveBeenCalledWith({
          where: { id: 'chat-1', activeKeyVersion: 2 },
          data: { activeKeyVersion: 3 },
        });
        expect(tx.chatKeyEnvelope.createMany).toHaveBeenCalledWith({
          data: [
            expect.objectContaining({
              userId: 'user-1',
              recipientKeyFingerprint: 'fp-1',
            }),
            expect.objectContaining({
              userId: 'user-2',
              recipientKeyFingerprint: 'fp-2',
            }),
          ],
        });
        expect(realtimeService.emitChatKeyUpdated).toHaveBeenCalled();
      });

      it("rejects a fingerprint that is no longer the member's key with 409", async () => {
        await expect(
          service.syncChatEncryption(
            'chat-1',
            'user-1',
            dto(['fp-1', 'fp-old']),
          ),
        ).rejects.toBeInstanceOf(ChatRekeyRequiredException);
        expect(prisma.$transaction).not.toHaveBeenCalled();
      });

      it('stores null for envelopes sent without a fingerprint (older web tabs)', async () => {
        prisma.chatKeyEnvelope.findMany.mockResolvedValueOnce([
          {
            userId: 'user-2',
            keyVersion: 3,
            wrappedKey: 'w',
            algorithm: 'AES-GCM-256',
            recipientKeyFingerprint: null,
            createdByUserId: 'user-1',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ]);

        await service.syncChatEncryption(
          'chat-1',
          'user-1',
          dto(['fp-1', undefined]),
        );

        expect(tx.chatKeyEnvelope.createMany).toHaveBeenCalledWith({
          data: [
            expect.objectContaining({ recipientKeyFingerprint: 'fp-1' }),
            expect.objectContaining({ recipientKeyFingerprint: null }),
          ],
        });
        expect(realtimeService.emitChatKeyUpdated).toHaveBeenCalledWith([
          expect.objectContaining({ userId: 'user-2', rekeyRequired: true }),
        ]);
      });

      it('treats an explicit null fingerprint as not stated', async () => {
        const body = dto(['fp-1', 'fp-2']);
        (
          body.wrappedKeys[1] as { recipientKeyFingerprint?: string | null }
        ).recipientKeyFingerprint = null;

        await service.syncChatEncryption('chat-1', 'user-1', body);

        expect(tx.chatKeyEnvelope.createMany).toHaveBeenCalledWith({
          data: [
            expect.objectContaining({ recipientKeyFingerprint: 'fp-1' }),
            expect.objectContaining({ recipientKeyFingerprint: null }),
          ],
        });
      });

      it('refuses a concurrent re-key that lost the version race', async () => {
        tx.chat.updateMany.mockResolvedValue({ count: 0 });

        await expect(
          service.syncChatEncryption('chat-1', 'user-1', dto(['fp-1', 'fp-2'])),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(tx.chatKeyEnvelope.createMany).not.toHaveBeenCalled();
      });
    });
  });
});

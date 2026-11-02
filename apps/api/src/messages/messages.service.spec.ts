import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { MessagesService } from './messages.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { ChatsService } from 'src/chats/chats.service';
import { ChatRekeyRequiredException } from 'src/chats/chat-rekey-required.exception';
import { decodeMessageCursor, encodeMessageCursor } from './message-cursor';

describe('MessagesService', () => {
  let service: MessagesService;
  let prisma: {
    $transaction: jest.Mock;
    message: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    messageReaction: {
      findUnique: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      delete: jest.Mock;
      deleteMany: jest.Mock;
      findMany: jest.Mock;
    };
  };
  let chatsService: {
    assertMember: jest.Mock;
    assertChatKeyCurrent: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(),
      message: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      messageReaction: {
        findUnique: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
        findMany: jest.fn(),
      },
    };
    chatsService = {
      assertMember: jest.fn(),
      assertChatKeyCurrent: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagesService,
        { provide: PrismaService, useValue: prisma },
        { provide: ChatsService, useValue: chatsService },
      ],
    }).compile();

    service = module.get<MessagesService>(MessagesService);
  });

  it('checks membership before reading chat history', async () => {
    prisma.message.findMany.mockResolvedValue([{ id: 'message-1' }]);

    const result = await service.getMessages('chat-1', 'user-1');

    expect(chatsService.assertMember).toHaveBeenCalledWith('chat-1', 'user-1');
    expect(prisma.message.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { chatId: 'chat-1', deletedAt: null },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 51,
      }),
    );
    expect(result).toEqual({
      items: [{ id: 'message-1' }],
      nextCursor: null,
      prevCursor: null,
    });
  });

  it('does not read history when the user is not a member', async () => {
    chatsService.assertMember.mockRejectedValue(
      new ForbiddenException('Access denied'),
    );

    await expect(service.getMessages('chat-1', 'user-2')).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.message.findMany).not.toHaveBeenCalled();
  });

  it('returns a cursor to the oldest item when there are more messages', async () => {
    const createdAt = new Date('2026-11-01T10:00:00.000Z');
    prisma.message.findMany.mockResolvedValue([
      { id: '00000000-0000-4000-8000-000000000003', createdAt },
      { id: '00000000-0000-4000-8000-000000000002', createdAt },
      { id: '00000000-0000-4000-8000-000000000001', createdAt },
    ]);

    const result = await service.getMessages('chat-1', 'user-1', { limit: 2 });

    expect(result.items).toHaveLength(2);
    expect(result.nextCursor).toEqual(expect.any(String));
    expect(decodeMessageCursor(result.nextCursor!)).toEqual({
      createdAt,
      id: '00000000-0000-4000-8000-000000000002',
    });
  });

  it('pages strictly before the (createdAt, id) cursor', async () => {
    const createdAt = new Date('2026-11-01T10:00:00.000Z');
    const id = '00000000-0000-4000-8000-000000000002';
    prisma.message.findMany.mockResolvedValue([]);

    await service.getMessages('chat-1', 'user-1', {
      before: encodeMessageCursor({ createdAt, id }),
      limit: 10,
    });

    expect(prisma.message.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          chatId: 'chat-1',
          deletedAt: null,
          OR: [{ createdAt: { lt: createdAt } }, { createdAt, id: { lt: id } }],
        },
        take: 11,
      }),
    );
  });

  it('points prevCursor of a before page at its newest item', async () => {
    const createdAt = new Date('2026-11-01T10:00:00.000Z');
    const before = encodeMessageCursor({
      createdAt,
      id: '00000000-0000-4000-8000-000000000009',
    });
    prisma.message.findMany.mockResolvedValue([
      { id: '00000000-0000-4000-8000-000000000008', createdAt },
      { id: '00000000-0000-4000-8000-000000000007', createdAt },
    ]);

    const result = await service.getMessages('chat-1', 'user-1', { before });

    expect(decodeMessageCursor(result.prevCursor!)).toEqual({
      createdAt,
      id: '00000000-0000-4000-8000-000000000008',
    });
  });

  it('pages strictly after the (createdAt, id) cursor, newest first', async () => {
    const createdAt = new Date('2026-11-01T10:00:00.000Z');
    const id = '00000000-0000-4000-8000-000000000002';
    prisma.message.findMany.mockResolvedValue([
      { id: '00000000-0000-4000-8000-000000000003', createdAt },
      { id: '00000000-0000-4000-8000-000000000004', createdAt },
      { id: '00000000-0000-4000-8000-000000000005', createdAt },
    ]);

    const result = await service.getMessages('chat-1', 'user-1', {
      after: encodeMessageCursor({ createdAt, id }),
      limit: 2,
    });

    expect(prisma.message.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          chatId: 'chat-1',
          deletedAt: null,
          createdAt: { gte: createdAt },
          OR: [{ createdAt: { gt: createdAt } }, { createdAt, id: { gt: id } }],
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: 3,
      }),
    );
    expect(result.items.map((m) => m.id)).toEqual([
      '00000000-0000-4000-8000-000000000004',
      '00000000-0000-4000-8000-000000000003',
    ]);
    expect(decodeMessageCursor(result.prevCursor!).id).toBe(
      '00000000-0000-4000-8000-000000000004',
    );
    expect(decodeMessageCursor(result.nextCursor!).id).toBe(
      '00000000-0000-4000-8000-000000000003',
    );
  });

  it.each([
    [{ before: 'x', after: 'y' }],
    [{ before: 'x', around: '00000000-0000-4000-8000-000000000001' }],
    [{ after: 'y', around: '00000000-0000-4000-8000-000000000001' }],
  ])('rejects more than one of before/after/around: %j', async (query) => {
    await expect(
      service.getMessages('chat-1', 'user-1', query),
    ).rejects.toThrow(BadRequestException);
    expect(chatsService.assertMember).toHaveBeenCalled();
    expect(prisma.message.findMany).not.toHaveBeenCalled();
  });

  describe('around', () => {
    const createdAt = new Date('2026-11-01T10:00:00.000Z');
    const targetId = '00000000-0000-4000-8000-000000000100';
    const rows = (prefix: string, count: number) =>
      Array.from({ length: count }, (_, index) => ({
        id: `00000000-0000-4000-8000-${prefix}${String(index).padStart(5, '0')}`,
        createdAt,
      }));

    const mockSides = (older: number, newer: number) => {
      prisma.message.findFirst.mockResolvedValue({ id: targetId, createdAt });
      prisma.message.findMany.mockImplementation(
        (args: { orderBy: Array<{ createdAt: string }> }) =>
          Promise.resolve(
            args.orderBy[0].createdAt === 'desc'
              ? rows('0000000', older)
              : rows('1000000', newer),
          ),
      );
    };

    it('returns 404 for a message that is not in this chat or is deleted', async () => {
      prisma.message.findFirst.mockResolvedValue(null);

      await expect(
        service.getMessages('chat-1', 'user-1', { around: targetId }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.message.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: targetId, chatId: 'chat-1', deletedAt: null },
        }),
      );
      expect(prisma.message.findMany).not.toHaveBeenCalled();
    });

    it('does not look up the message for a non-member', async () => {
      chatsService.assertMember.mockRejectedValue(
        new ForbiddenException('Access denied'),
      );

      await expect(
        service.getMessages('chat-1', 'user-2', { around: targetId }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.message.findFirst).not.toHaveBeenCalled();
    });

    it('splits the page around the message with cursors both ways', async () => {
      mockSides(50, 50);

      const result = await service.getMessages('chat-1', 'user-1', {
        around: targetId,
        limit: 10,
      });

      expect(result.items).toHaveLength(10);
      // 4 новіших, ціль, 5 старших.
      expect(result.items[4].id).toBe(targetId);
      expect(decodeMessageCursor(result.prevCursor!).id).toBe(
        result.items[0].id,
      );
      expect(decodeMessageCursor(result.nextCursor!).id).toBe(
        result.items[9].id,
      );
    });

    it('fills from the older side near the newest end', async () => {
      mockSides(50, 2);

      const result = await service.getMessages('chat-1', 'user-1', {
        around: targetId,
        limit: 10,
      });

      expect(result.items).toHaveLength(10);
      expect(result.items[2].id).toBe(targetId);
      expect(result.prevCursor).toBeNull();
      expect(result.nextCursor).toEqual(expect.any(String));
    });

    it('fills from the newer side near the oldest end', async () => {
      mockSides(1, 50);

      const result = await service.getMessages('chat-1', 'user-1', {
        around: targetId,
        limit: 10,
      });

      expect(result.items).toHaveLength(10);
      expect(result.items[8].id).toBe(targetId);
      expect(result.nextCursor).toBeNull();
      expect(result.prevCursor).toEqual(expect.any(String));
    });

    it('returns both cursors null when the whole chat fits', async () => {
      mockSides(3, 3);

      const result = await service.getMessages('chat-1', 'user-1', {
        around: targetId,
        limit: 10,
      });

      expect(result.items).toHaveLength(7);
      expect(result.nextCursor).toBeNull();
      expect(result.prevCursor).toBeNull();
    });
  });

  it.each([
    ['not base64 of a cursor', 'garbage'],
    [
      'a non-uuid id',
      Buffer.from('2026-11-01T10:00:00.000Z|1 OR 1=1').toString('base64url'),
    ],
    [
      'a non-ISO date',
      Buffer.from('yesterday|00000000-0000-4000-8000-000000000002').toString(
        'base64url',
      ),
    ],
  ])('rejects a cursor with %s', async (_label, before) => {
    await expect(
      service.getMessages('chat-1', 'user-1', { before }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.message.findMany).not.toHaveBeenCalled();
  });

  it('rejects empty messages', async () => {
    await expect(
      service.createMessage('chat-1', 'user-1', {
        text: '   ',
        mediaUrl: '   ',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects non-encrypted plaintext sends', async () => {
    await expect(
      service.createMessage('chat-1', 'user-1', {
        text: 'hello',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('accepts encrypted message payloads', async () => {
    prisma.message.create.mockResolvedValue({ id: 'message-enc-1' });

    await service.createMessage('chat-1', 'user-1', {
      encryptedPayload: ' encrypted-ciphertext ',
      encryptionIv: ' iv-value ',
      encryptionVersion: 1,
      keyVersion: 2,
    });

    expect(prisma.message.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          chatId: 'chat-1',
          senderId: 'user-1',
          text: undefined,
          mediaUrl: undefined,
          encryptedPayload: 'encrypted-ciphertext',
          encryptionIv: 'iv-value',
          encryptionVersion: 1,
          keyVersion: 2,
          replyToMessageId: undefined,
        },
      }),
    );
  });

  it('edits message payload for sender', async () => {
    prisma.message.findUnique.mockResolvedValue({
      id: 'message-1',
      chatId: 'chat-1',
      senderId: 'user-1',
      deletedAt: null,
    });
    prisma.message.update.mockResolvedValue({ id: 'message-1' });

    await service.editMessage('message-1', 'user-1', {
      encryptedPayload: ' updated-cipher ',
      encryptionIv: ' updated-iv ',
      encryptionVersion: 1,
      keyVersion: 2,
    });

    expect(chatsService.assertMember).toHaveBeenCalledWith('chat-1', 'user-1');
    expect(prisma.message.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'message-1' },
        data: expect.objectContaining({
          encryptedPayload: 'updated-cipher',
          encryptionIv: 'updated-iv',
          editedAt: expect.any(Date),
        }),
      }),
    );
  });

  it('soft deletes a message', async () => {
    prisma.message.findUnique.mockResolvedValue({
      id: 'message-1',
      chatId: 'chat-1',
      senderId: 'user-1',
      deletedAt: null,
    });
    prisma.$transaction.mockResolvedValue([{}, { id: 'message-1' }]);

    await service.deleteMessage('message-1', 'user-1');

    expect(prisma.messageReaction.deleteMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { messageId: 'message-1' } }),
    );
    expect(prisma.message.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'message-1' },
        data: expect.objectContaining({
          deletedAt: expect.any(Date),
          encryptedPayload: null,
        }),
      }),
    );
  });

  it('adds a reaction when user has not reacted with the emoji yet', async () => {
    prisma.message.findUnique.mockResolvedValue({
      id: 'message-1',
      chatId: 'chat-1',
      deletedAt: null,
    });
    prisma.messageReaction.findUnique.mockResolvedValue(null);
    prisma.messageReaction.count.mockResolvedValue(0);
    prisma.messageReaction.findMany.mockResolvedValue([
      { id: 'reaction-1', emoji: '🔥', userId: 'user-1' },
    ]);

    const result = await service.toggleReaction('message-1', 'user-1', '🔥');

    expect(chatsService.assertMember).toHaveBeenCalledWith('chat-1', 'user-1');
    expect(prisma.messageReaction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          messageId: 'message-1',
          userId: 'user-1',
          emoji: '🔥',
        },
      }),
    );
    expect(result).toEqual({
      chatId: 'chat-1',
      messageId: 'message-1',
      reactions: [{ id: 'reaction-1', emoji: '🔥', userId: 'user-1' }],
    });
  });

  it('removes a reaction when it already exists', async () => {
    prisma.message.findUnique.mockResolvedValue({
      id: 'message-1',
      chatId: 'chat-1',
      deletedAt: null,
    });
    prisma.messageReaction.findUnique.mockResolvedValue({ id: 'reaction-1' });
    prisma.messageReaction.findMany.mockResolvedValue([]);

    await service.toggleReaction('message-1', 'user-1', '🔥');

    expect(prisma.messageReaction.delete).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          messageId_userId_emoji: {
            messageId: 'message-1',
            userId: 'user-1',
            emoji: '🔥',
          },
        },
      }),
    );
  });

  it('rejects adding the 4th reaction for one user on the same message', async () => {
    prisma.message.findUnique.mockResolvedValue({
      id: 'message-1',
      chatId: 'chat-1',
      deletedAt: null,
    });
    prisma.messageReaction.findUnique.mockResolvedValue(null);
    prisma.messageReaction.count.mockResolvedValue(3);

    await expect(
      service.toggleReaction('message-1', 'user-1', '🔥'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.messageReaction.create).not.toHaveBeenCalled();
  });

  it.each([1.5, Number.NaN, '2' as unknown as number])(
    'rejects a non-integer key version %p',
    async (keyVersion) => {
      await expect(
        service.createMessage('chat-1', 'user-1', {
          encryptedPayload: 'cipher',
          encryptionIv: 'iv',
          keyVersion,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(chatsService.assertChatKeyCurrent).not.toHaveBeenCalled();
    },
  );

  it('checks the chat key version before storing a message', async () => {
    prisma.message.create.mockResolvedValue({ id: 'message-enc-1' });

    await service.createMessage('chat-1', 'user-1', {
      encryptedPayload: 'cipher',
      encryptionIv: 'iv',
      keyVersion: 3,
    });

    expect(chatsService.assertChatKeyCurrent).toHaveBeenCalledWith('chat-1', 3);
  });

  it('rejects a send under a stale chat key with 409 chat_rekey_required', async () => {
    chatsService.assertChatKeyCurrent.mockRejectedValue(
      new ChatRekeyRequiredException(),
    );

    await expect(
      service.createMessage('chat-1', 'user-1', {
        encryptedPayload: 'cipher',
        encryptionIv: 'iv',
        keyVersion: 1,
      }),
    ).rejects.toBeInstanceOf(ChatRekeyRequiredException);
    expect(prisma.message.create).not.toHaveBeenCalled();
  });

  it('rejects an edit under a stale chat key', async () => {
    prisma.message.findUnique.mockResolvedValue({
      id: 'message-1',
      chatId: 'chat-1',
      senderId: 'user-1',
      deletedAt: null,
    });
    chatsService.assertChatKeyCurrent.mockRejectedValue(
      new ChatRekeyRequiredException(),
    );

    await expect(
      service.editMessage('message-1', 'user-1', {
        encryptedPayload: 'cipher',
        encryptionIv: 'iv',
        keyVersion: 1,
      }),
    ).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ code: 'chat_rekey_required' }),
    });
    expect(prisma.message.update).not.toHaveBeenCalled();
  });

  it('checks each chat and key version once in a bulk edit', async () => {
    prisma.message.findMany.mockResolvedValueOnce([
      { id: 'm1', chatId: 'chat-1', senderId: 'user-1', deletedAt: null },
      { id: 'm2', chatId: 'chat-1', senderId: 'user-1', deletedAt: null },
    ]);
    chatsService.assertChatKeyCurrent.mockRejectedValue(
      new ChatRekeyRequiredException(),
    );

    await expect(
      service.editMessagesBulk('user-1', [
        {
          messageId: 'm1',
          encryptedPayload: 'a',
          encryptionIv: 'iv',
          keyVersion: 2,
        },
        {
          messageId: 'm2',
          encryptedPayload: 'b',
          encryptionIv: 'iv',
          keyVersion: 2,
        },
      ]),
    ).rejects.toBeInstanceOf(ChatRekeyRequiredException);
    expect(chatsService.assertChatKeyCurrent).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects bulk mutation with duplicate ids', async () => {
    await expect(
      service.deleteMessagesBulk('user-1', ['message-1', 'message-1']),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

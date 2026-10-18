import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { ChatsService } from './chats.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { RealtimeService } from 'src/realtime/realtime.service';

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
  let realtimeService: {
    emitChatKeyUpdated: jest.Mock;
  };

  beforeEach(async () => {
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
        findMany: jest.fn(),
        createMany: jest.fn(),
      },
      $queryRaw: jest.fn(),
      $transaction: jest.fn(async (callback: (tx: any) => Promise<unknown>) =>
        callback({
          chat: {
            update: jest.fn(),
          },
          chatKeyEnvelope: {
            createMany: jest.fn(),
          },
        }),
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
});

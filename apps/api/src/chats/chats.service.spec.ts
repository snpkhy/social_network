import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { ChatsService } from './chats.service';
import { PrismaService } from 'prisma/prisma.service';

describe('ChatsService', () => {
  let service: ChatsService;
  let prisma: {
    chat: {
      findMany: jest.Mock;
      create: jest.Mock;
      findFirst: jest.Mock;
    };
    chatMember: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    message: {
      count: jest.Mock;
    };
    $queryRaw: jest.Mock;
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
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      message: {
        count: jest.fn(),
      },
      $queryRaw: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [ChatsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<ChatsService>(ChatsService);
  });

  it('ignores malformed direct chats and creates a new exact pair chat', async () => {
    prisma.chat.findMany.mockResolvedValue([
      {
        id: 'bad-chat',
        members: [
          { userId: 'user-a' },
          { userId: 'user-b' },
          { userId: 'user-c' },
        ],
      },
    ]);
    prisma.chat.create.mockResolvedValue({
      id: 'new-chat',
      members: [{ userId: 'user-a' }, { userId: 'user-b' }],
    });

    const result = await service.getOrCreateDirectChat('user-a', 'user-b');

    expect(prisma.chat.create).toHaveBeenCalled();
    expect(result).toEqual({
      chat: {
        id: 'new-chat',
        members: [{ userId: 'user-a' }, { userId: 'user-b' }],
      },
      created: true,
    });
  });

  it('throws when the user is not a chat member', async () => {
    prisma.chatMember.findFirst.mockResolvedValue(null);

    await expect(
      service.assertMember('chat-1', 'user-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('loads unread counts for user chats in one aggregated query', async () => {
    prisma.$queryRaw.mockResolvedValue([
      {
        id: 'chat-1',
        type: 'DIRECT',
        createdAt: new Date('2026-03-31T10:00:00.000Z'),
        members: [{ userId: 'user-1' }, { userId: 'user-2' }],
        messages: [],
        unreadCount: 3,
      },
      {
        id: 'chat-2',
        type: 'DIRECT',
        createdAt: new Date('2026-03-31T09:00:00.000Z'),
        members: [{ userId: 'user-1' }, { userId: 'user-3' }],
        messages: [],
        unreadCount: 0,
      },
    ]);

    const result = await service.getUserChats('user-1');

    expect(prisma.$queryRaw).toHaveBeenCalled();
    expect(prisma.chat.findMany).not.toHaveBeenCalled();
    expect(prisma.message.count).not.toHaveBeenCalled();
    expect(result).toEqual([
      expect.objectContaining({ id: 'chat-1', unreadCount: 3 }),
      expect.objectContaining({ id: 'chat-2', unreadCount: 0 }),
    ]);
  });

  it('throws when marking a chat as read for a non-member', async () => {
    prisma.chatMember.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.markAsRead('chat-1', 'user-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

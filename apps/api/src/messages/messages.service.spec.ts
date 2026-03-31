import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { MessagesService } from './messages.service';
import { PrismaService } from 'prisma/prisma.service';
import { ChatsService } from 'src/chats/chats.service';

describe('MessagesService', () => {
  let service: MessagesService;
  let prisma: {
    message: {
      findMany: jest.Mock;
      create: jest.Mock;
    };
  };
  let chatsService: {
    assertMember: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      message: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
    };
    chatsService = {
      assertMember: jest.fn(),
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
      expect.objectContaining({ where: { chatId: 'chat-1' } }),
    );
    expect(result).toEqual([{ id: 'message-1' }]);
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
        },
      }),
    );
  });
});

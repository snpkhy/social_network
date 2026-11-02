import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { MediaMessagesService } from './media-messages.service';
import { MediaStorageService } from './media-storage.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { ChatsService } from 'src/chats/chats.service';

describe('MediaMessagesService', () => {
  let service: MediaMessagesService;
  let prisma: { message: { findUnique: jest.Mock; create: jest.Mock } };
  let mediaStorageService: { storeMedia: jest.Mock };

  const file = {
    buffer: Buffer.from('png'),
    mimetype: 'image/png',
    originalname: 'photo.png',
    size: 3,
  };

  beforeEach(async () => {
    prisma = { message: { findUnique: jest.fn(), create: jest.fn() } };
    mediaStorageService = {
      storeMedia: jest.fn().mockResolvedValue('/uploads/media/chat-1/x.png'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MediaMessagesService,
        { provide: PrismaService, useValue: prisma },
        { provide: ChatsService, useValue: { assertMember: jest.fn() } },
        { provide: MediaStorageService, useValue: mediaStorageService },
      ],
    }).compile();

    service = module.get(MediaMessagesService);
  });

  it('rejects a reply to a message from another chat before storing the file', async () => {
    prisma.message.findUnique.mockResolvedValue({ chatId: 'chat-2' });

    await expect(
      service.createMediaMessage(
        'chat-1',
        'user-1',
        file,
        file.originalname,
        undefined,
        'message-in-chat-2',
      ),
    ).rejects.toThrow(BadRequestException);
    expect(mediaStorageService.storeMedia).not.toHaveBeenCalled();
    expect(prisma.message.create).not.toHaveBeenCalled();
  });

  it('accepts a reply to a message from the same chat', async () => {
    prisma.message.findUnique.mockResolvedValue({ chatId: 'chat-1' });
    prisma.message.create.mockResolvedValue({ id: 'message-2' });

    await service.createMediaMessage(
      'chat-1',
      'user-1',
      file,
      file.originalname,
      undefined,
      'message-1',
    );

    expect(prisma.message.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ replyToMessageId: 'message-1' }),
      }),
    );
  });

  it('broadcasts the encrypted reply preview, so clients can decrypt the quote', async () => {
    prisma.message.findUnique.mockResolvedValue({ chatId: 'chat-1' });
    prisma.message.create.mockResolvedValue({ id: 'message-2' });

    await service.createMediaMessage(
      'chat-1',
      'user-1',
      file,
      file.originalname,
      undefined,
      'message-1',
    );

    expect(prisma.message.create).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          replyToMessage: expect.objectContaining({
            select: expect.objectContaining({
              chatId: true,
              encryptedPayload: true,
              encryptionIv: true,
              encryptionVersion: true,
              keyVersion: true,
            }),
          }),
        }),
      }),
    );
  });
});

import { BadRequestException } from '@nestjs/common';
import { VoiceMessagesService } from './voice-messages.service';
import { VideoMessagesService } from '../video-messages/video-messages.service';
import { ChatRekeyRequiredException } from 'src/chats/chat-rekey-required.exception';
import type { MemoryUploadedFile } from '../users/uploaded-file.type';

// Voice and video notes are encrypted with the chat key, so both refuse a
// stale key version before the file is written to disk.
describe.each([
  [
    'voice',
    (prisma: any, chats: any, storage: any) =>
      new VoiceMessagesService(prisma, chats, storage),
    'storeVoiceMessage',
    'createVoiceMessage',
  ],
  [
    'video',
    (prisma: any, chats: any, storage: any) =>
      new VideoMessagesService(prisma, chats, storage),
    'storeVideoMessage',
    'createVideoMessage',
  ],
] as const)(
  '%s notes and the chat key',
  (_kind, create, storeMethod, createMethod) => {
    const file = { buffer: Buffer.from('x') } as unknown as MemoryUploadedFile;
    let prisma: { message: { create: jest.Mock } };
    let chats: { assertMember: jest.Mock; assertChatKeyCurrent: jest.Mock };
    let storage: Record<string, jest.Mock>;
    let service: any;

    beforeEach(() => {
      prisma = {
        message: { create: jest.fn().mockResolvedValue({ id: 'm' }) },
      };
      chats = { assertMember: jest.fn(), assertChatKeyCurrent: jest.fn() };
      storage = { [storeMethod]: jest.fn().mockResolvedValue('/uploads/x') };
      service = create(prisma, chats, storage);
    });

    it('rejects a stale key version before storing the file', async () => {
      chats.assertChatKeyCurrent.mockRejectedValue(
        new ChatRekeyRequiredException(),
      );

      await expect(
        service[createMethod]('chat-1', 'user-1', file, 1000, 'iv', 1, 2),
      ).rejects.toBeInstanceOf(ChatRekeyRequiredException);
      expect(chats.assertChatKeyCurrent).toHaveBeenCalledWith('chat-1', 2);
      expect(storage[storeMethod]).not.toHaveBeenCalled();
      expect(prisma.message.create).not.toHaveBeenCalled();
    });

    it('rejects an unparseable key version instead of skipping the check', async () => {
      await expect(
        service[createMethod]('chat-1', 'user-1', file, 1000, 'iv', 1, NaN),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(storage[storeMethod]).not.toHaveBeenCalled();
    });

    it('does not check unencrypted notes (keyVersion 0)', async () => {
      await service[createMethod]('chat-1', 'user-1', file, 1000);

      expect(chats.assertChatKeyCurrent).not.toHaveBeenCalled();
      expect(prisma.message.create).toHaveBeenCalled();
    });
  },
);

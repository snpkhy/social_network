import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { ChatsService } from 'src/chats/chats.service';
import { VoiceStorageService } from './voice-storage.service';
import type { MemoryUploadedFile } from '../users/uploaded-file.type';

@Injectable()
export class VoiceMessagesService {
  private readonly senderSelect = {
    id: true,
    username: true,
    avatarUrl: true,
    online: true,
    lastSeen: true,
  } as const;

  private readonly reactionUserSelect = {
    id: true,
    username: true,
    avatarUrl: true,
    online: true,
    lastSeen: true,
  } as const;

  private readonly replyPreviewSelect = {
    id: true,
    senderId: true,
    text: true,
    voiceUrl: true,
    mediaUrl: true,
    videoUrl: true,
    createdAt: true,
    deletedAt: true,
    sender: {
      select: this.senderSelect,
    },
  } as const;

  constructor(
    private readonly prisma: PrismaService,
    private readonly chatsService: ChatsService,
    private readonly voiceStorageService: VoiceStorageService,
  ) {}

  async createVoiceMessage(
    chatId: string,
    senderId: string,
    file: MemoryUploadedFile,
    durationMs: number,
    encryptionIv?: string,
    encryptionVersion?: number,
    keyVersion?: number,
  ) {
    await this.chatsService.assertMember(chatId, senderId);
    // Encrypted notes must use a key every member can still open (photos and
    // files, keyVersion 0, are not encrypted and not checked).
    if (
      keyVersion !== undefined &&
      (!Number.isInteger(keyVersion) || keyVersion < 0)
    ) {
      throw new BadRequestException('Invalid key version');
    }
    if (keyVersion && keyVersion > 0) {
      await this.chatsService.assertChatKeyCurrent(chatId, keyVersion);
    }

    const voiceUrl = await this.voiceStorageService.storeVoiceMessage(
      chatId,
      file,
    );

    return this.prisma.message.create({
      data: {
        chatId,
        senderId,
        voiceUrl,
        voiceDurationMs: durationMs,
        encryptionIv,
        encryptionVersion: encryptionVersion ?? 0,
        keyVersion: keyVersion ?? 0,
      },
      include: {
        sender: {
          select: this.senderSelect,
        },
        reactions: {
          orderBy: { createdAt: 'asc' as const },
          include: {
            user: {
              select: this.reactionUserSelect,
            },
          },
        },
        replyToMessage: {
          select: this.replyPreviewSelect,
        },
      },
    });
  }
}

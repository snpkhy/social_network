import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { ChatsService } from 'src/chats/chats.service';
import { MediaStorageService } from './media-storage.service';
import { isImageMimeType } from 'src/common/utils/mime.utils';
import type { MemoryUploadedFile } from '../users/uploaded-file.type';

/**
 * Responsible solely for creating media-message records in the database.
 *
 * The MIME-type classification (isImageMimeType) has been moved to the
 * shared mime.utils module so this service does not need to know what
 * an "image" looks like at the byte level (SRP fix).
 *
 * The decision on how to populate the `text` field based on file type
 * belongs here because it is a business rule for the messages domain,
 * not a storage concern.
 */
@Injectable()
export class MediaMessagesService {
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
    createdAt: true,
    deletedAt: true,
    sender: {
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        online: true,
        lastSeen: true,
      },
    },
  } as const;

  constructor(
    private readonly prisma: PrismaService,
    private readonly chatsService: ChatsService,
    private readonly mediaStorageService: MediaStorageService,
  ) {}

  async createMediaMessage(
    chatId: string,
    senderId: string,
    file: MemoryUploadedFile,
    originalName: string,
    text?: string,
    replyToMessageId?: string,
  ) {
    await this.chatsService.assertMember(chatId, senderId);
    await this.assertReplyTarget(chatId, replyToMessageId);

    const mediaUrl = await this.mediaStorageService.storeMedia(chatId, file);

    // If text caption is provided by user, save it as the text field.
    // Otherwise, for non-image files we store the original filename.
    // For images without captions, the field remains null.
    const messageText = text
      ? text
      : isImageMimeType(file.mimetype)
        ? null
        : originalName || null;

    return this.prisma.message.create({
      data: {
        chatId,
        senderId,
        mediaUrl,
        text: messageText,
        encryptionVersion: 0,
        keyVersion: 0,
        replyToMessageId: replyToMessageId ?? undefined,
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

  // Як і для текстових повідомлень: відповідь лише на повідомлення цього ж
  // чату, інакше прев'ю відповіді показало б повідомлення з чужого чату.
  private async assertReplyTarget(chatId: string, replyToMessageId?: string) {
    if (!replyToMessageId) {
      return;
    }

    const replyTarget = await this.prisma.message.findUnique({
      where: { id: replyToMessageId },
      select: { chatId: true },
    });

    if (!replyTarget || replyTarget.chatId !== chatId) {
      throw new BadRequestException(
        'Reply target message not found in this chat',
      );
    }
  }
}

import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';

@Injectable()
export class PinnedMessagesService {
  private readonly messageSelect = {
    id: true,
    chatId: true,
    senderId: true,
    text: true,
    mediaUrl: true,
    voiceUrl: true,
    voiceDurationMs: true,
    videoUrl: true,
    videoDurationMs: true,
    encryptedPayload: true,
    encryptionIv: true,
    encryptionVersion: true,
    keyVersion: true,
    createdAt: true,
    deletedAt: true,
    sender: {
      select: {
        id: true,
        username: true,
        avatarUrl: true,
      },
    },
  } as const;

  constructor(private readonly prisma: PrismaService) {}

  async pinMessage(
    chatId: string,
    messageId: string,
    userId: string,
    keepPrevious: boolean,
  ) {
    // Verify user is a member of the chat
    const membership = await this.prisma.chatMember.findUnique({
      where: { chatId_userId: { chatId, userId } },
    });
    if (!membership) {
      throw new ForbiddenException('Not a member of this chat');
    }

    // Verify the message exists and belongs to this chat
    const message = await this.prisma.message.findFirst({
      where: { id: messageId, chatId, deletedAt: null },
    });
    if (!message) {
      throw new NotFoundException('Message not found in this chat');
    }

    // If not keeping previous pins, remove them all
    if (!keepPrevious) {
      await this.prisma.pinnedMessage.deleteMany({
        where: { chatId },
      });
    }

    // Upsert to handle idempotent pin
    await this.prisma.pinnedMessage.upsert({
      where: { chatId_messageId: { chatId, messageId } },
      create: {
        chatId,
        messageId,
        pinnedBy: userId,
      },
      update: {
        pinnedBy: userId,
        pinnedAt: new Date(),
      },
    });

    return this.getPinnedMessages(chatId);
  }

  async unpinMessage(chatId: string, messageId: string, userId: string) {
    // Verify user is a member of the chat
    const membership = await this.prisma.chatMember.findUnique({
      where: { chatId_userId: { chatId, userId } },
    });
    if (!membership) {
      throw new ForbiddenException('Not a member of this chat');
    }

    const pin = await this.prisma.pinnedMessage.findUnique({
      where: { chatId_messageId: { chatId, messageId } },
    });
    if (!pin) {
      throw new NotFoundException('Message is not pinned');
    }

    await this.prisma.pinnedMessage.delete({
      where: { id: pin.id },
    });

    return this.getPinnedMessages(chatId);
  }

  async getPinnedMessages(chatId: string) {
    const pinned = await this.prisma.pinnedMessage.findMany({
      where: { chatId },
      orderBy: { pinnedAt: 'desc' },
      include: {
        message: {
          select: this.messageSelect,
        },
      },
    });

    return pinned.map((pin) => ({
      id: pin.id,
      chatId: pin.chatId,
      messageId: pin.messageId,
      pinnedBy: pin.pinnedBy,
      pinnedAt: pin.pinnedAt,
      message: pin.message,
    }));
  }
}

import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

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
    forEveryone: boolean = true,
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

    const targetForUserId = forEveryone ? null : userId;

    await this.prisma.$transaction(async (tx) => {
      if (!keepPrevious) {
        await tx.pinnedMessage.deleteMany({
          where: {
            chatId,
            forUserId: targetForUserId,
          },
        });
      }

      const existing = await tx.pinnedMessage.findFirst({
        where: {
          chatId,
          messageId,
          forUserId: targetForUserId,
        },
      });

      if (existing) {
        await tx.pinnedMessage.update({
          where: { id: existing.id },
          data: {
            pinnedBy: userId,
            pinnedAt: new Date(),
          },
        });
      } else {
        try {
          await tx.pinnedMessage.create({
            data: {
              chatId,
              messageId,
              pinnedBy: userId,
              forUserId: targetForUserId,
            },
          });
        } catch (error) {
          if (
            typeof error === 'object' &&
            error !== null &&
            'code' in error &&
            (error as { code?: string }).code === 'P2002'
          ) {
            await tx.pinnedMessage.updateMany({
              where: {
                chatId,
                messageId,
                forUserId: targetForUserId,
              },
              data: {
                pinnedBy: userId,
                pinnedAt: new Date(),
              },
            });
          } else {
            throw error;
          }
        }
      }
    });

    return this.getPinnedMessages(chatId, userId);
  }

  async unpinMessage(chatId: string, messageId: string, userId: string) {
    const membership = await this.prisma.chatMember.findUnique({
      where: { chatId_userId: { chatId, userId } },
    });
    if (!membership) {
      throw new ForbiddenException('Not a member of this chat');
    }

    await this.prisma.pinnedMessage.deleteMany({
      where: {
        chatId,
        messageId,
        OR: [{ forUserId: null }, { forUserId: userId }],
      },
    });

    return this.getPinnedMessages(chatId, userId);
  }

  async getPinnedMessages(chatId: string, userId: string) {
    const membership = await this.prisma.chatMember.findUnique({
      where: { chatId_userId: { chatId, userId } },
    });
    if (!membership) {
      throw new ForbiddenException('Not a member of this chat');
    }

    const pinned = await this.prisma.pinnedMessage.findMany({
      where: {
        chatId,
        message: { deletedAt: null },
        OR: [{ forUserId: null }, { forUserId: userId }],
      },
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
      forUserId: pin.forUserId,
      pinnedAt: pin.pinnedAt,
      message: pin.message,
    }));
  }

  async getPinnedMessagesForUsers(chatId: string, userIds: string[]) {
    if (userIds.length === 0) {
      return new Map();
    }

    const pinned = await this.prisma.pinnedMessage.findMany({
      where: {
        chatId,
        message: { deletedAt: null },
        OR: [{ forUserId: null }, { forUserId: { in: userIds } }],
      },
      orderBy: { pinnedAt: 'desc' },
      include: {
        message: {
          select: this.messageSelect,
        },
      },
    });

    const mapped = pinned.map((pin) => ({
      id: pin.id,
      chatId: pin.chatId,
      messageId: pin.messageId,
      pinnedBy: pin.pinnedBy,
      forUserId: pin.forUserId,
      pinnedAt: pin.pinnedAt,
      message: pin.message,
    }));

    const byUser = new Map<string, typeof mapped>();
    for (const userId of userIds) {
      byUser.set(
        userId,
        mapped.filter(
          (pin) => pin.forUserId === null || pin.forUserId === userId,
        ),
      );
    }

    return byUser;
  }
}

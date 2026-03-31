import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { Prisma } from 'src/generated/prisma';

@Injectable()
export class ChatsService {
  private readonly memberUserSelect = {
    id: true,
    username: true,
    avatarUrl: true,
    online: true,
    lastSeen: true,
  } as const;

  constructor(private readonly prisma: PrismaService) {}

  async getOrCreateDirectChat(userAId: string, userBId: string) {
    if (userAId === userBId) {
      throw new BadRequestException('Cannot create chat with yourself');
    }

    const existingChats = await this.prisma.chat.findMany({
      where: {
        type: 'DIRECT',
        AND: [
          { members: { some: { userId: userAId } } },
          { members: { some: { userId: userBId } } },
        ],
      },
      include: {
        members: {
          include: {
            user: {
              select: this.memberUserSelect,
            },
          },
        },
      },
    });

    const existingChat = existingChats.find((chat) => {
      if (chat.members.length !== 2) {
        return false;
      }

      const memberIds = new Set(chat.members.map((member) => member.userId));
      return memberIds.has(userAId) && memberIds.has(userBId);
    });

    if (existingChat) {
      return { chat: existingChat, created: false };
    }

    const newChat = await this.prisma.chat.create({
      data: {
        type: 'DIRECT',
        members: {
          create: [{ userId: userAId }, { userId: userBId }],
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: this.memberUserSelect,
            },
          },
        },
      },
    });

    return { chat: newChat, created: true };
  }

  async getMembership(chatId: string, userId: string) {
    return this.prisma.chatMember.findFirst({
      where: {
        chatId,
        userId,
      },
    });
  }

  async assertMember(chatId: string, userId: string): Promise<void> {
    const member = await this.getMembership(chatId, userId);
    if (!member) {
      throw new ForbiddenException('Access denied');
    }
  }

  async getChatMemberIds(chatId: string): Promise<string[]> {
    const members = await this.prisma.chatMember.findMany({
      where: { chatId },
      select: { userId: true },
    });

    return members.map((member) => member.userId);
  }

  async getUserChats(userId: string) {
    const chats = await this.prisma.chat.findMany({
      where: {
        members: {
          some: {
            userId,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        members: {
          include: {
            user: {
              select: this.memberUserSelect,
            },
          },
        },
        messages: {
          take: 1,
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    });

    return Promise.all(
      chats.map(async (chat) => {
        const member = chat.members.find((m) => m.userId === userId);
        const since = member?.lastReadAt ?? member?.joinedAt ?? new Date(0);
        const unreadCount = await this.prisma.message.count({
          where: {
            chatId: chat.id,
            senderId: { not: userId },
            createdAt: { gt: since },
          },
        });
        return { ...chat, unreadCount };
      }),
    );
  }

  /** Усі непрочитані вхідні повідомлення по чатах користувача (один запит). */
  async getTotalUnreadCount(userId: string): Promise<number> {
    const rows = await this.prisma.$queryRaw<[{ count: bigint }]>(
      Prisma.sql`
        SELECT COUNT(*)::bigint AS count
        FROM "Message" m
        INNER JOIN "ChatMember" cm
          ON cm."chatId" = m."chatId" AND cm."userId" = ${userId}
        WHERE m."senderId" <> ${userId}
          AND m."createdAt" > COALESCE(cm."lastReadAt", cm."joinedAt", TIMESTAMP '1970-01-01')
      `,
    );
    return Number(rows[0]?.count ?? 0);
  }

  async markAsRead(chatId: string, userId: string) {
    return this.prisma.chatMember.update({
      where: {
        chatId_userId: {
          chatId,
          userId,
        },
      },
      data: {
        lastReadAt: new Date(),
      },
    });
  }

  async getChatById(chatId: string, userId: string) {
    const chat = await this.prisma.chat.findFirst({
      where: {
        id: chatId,
        members: {
          some: { userId },
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: this.memberUserSelect,
            },
          },
        },
      },
    });

    if (!chat) {
      throw new ForbiddenException('Access denied');
    }

    return chat;
  }
}

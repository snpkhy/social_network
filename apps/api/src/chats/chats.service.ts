import { BadRequestException, Injectable, ForbiddenException, forwardRef, Inject } from "@nestjs/common";
import { PrismaService } from "prisma/prisma.service";
import { Prisma } from "src/generated/prisma";
import { ChatsGateway } from "./chats.gateway";

@Injectable()
export class ChatsService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => ChatsGateway))
    private chatsGateway: ChatsGateway
  ) { }

  async getOrCreateDirectChat(userAId: string, userBId: string) {
    if (userAId === userBId) {
      throw new BadRequestException('Cannot create chat with yourself');
    }

    const existingChat = await this.prisma.chat.findFirst({
      where: {
        type: 'DIRECT',
        members: {
          every: {
            userId: { in: [userAId, userBId] },
          },
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                avatarUrl: true,
                online: true,
                lastSeen: true,
              },
            },
          },
        },
      },
    });

    if (existingChat) {
      return existingChat;
    }

    const newChat = await this.prisma.chat.create({
      data: {
        type: 'DIRECT',
        members: {
          create: [
            { userId: userAId },
            { userId: userBId },
          ],
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                avatarUrl: true,
                online: true,
                lastSeen: true,
              },
            },
          },
        },
      },
    });

    // Notify both users of the new chat
    [userAId, userBId].forEach(userId => {
      this.chatsGateway.server.to(userId).emit('newChat', newChat);
    });

    return newChat;
  }

  async isMember(chatId: string, userId: string) {
    const member = await this.prisma.chatMember.findFirst({
      where: {
        chatId: chatId,
        userId: userId,
      },
    });
    return member;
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
              select: {
                id: true,
                username: true,
                avatarUrl: true,
                online: true,
                lastSeen: true,
              },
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

  async mardAsRead(chatId: string, userId: string) {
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
    })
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
              select: {
                id: true,
                username: true,
                avatarUrl: true,
                online: true,
                lastSeen: true,
              },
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
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { Prisma } from 'src/generated/prisma';

type TotalUnreadCountRow = {
  count: bigint;
};

type UserChatListRow = {
  id: string;
  type: string;
  createdAt: Date;
  members: unknown;
  messages: unknown;
  unreadCount: number | null;
};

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
    const rows = await this.prisma.$queryRaw<UserChatListRow[]>(
      Prisma.sql`
        SELECT
          c.id,
          c.type,
          c."createdAt",
          COALESCE(members.members, '[]'::json) AS members,
          COALESCE(last_message.messages, '[]'::json) AS messages,
          COALESCE(unread."unreadCount", 0) AS "unreadCount"
        FROM "ChatMember" self_member
        INNER JOIN "Chat" c
          ON c.id = self_member."chatId"
        LEFT JOIN LATERAL (
          SELECT json_agg(
            json_build_object(
              'userId', cm."userId",
              'user', json_build_object(
                'id', u.id,
                'username', u.username,
                'avatarUrl', u."avatarUrl",
                'online', u.online,
                'lastSeen', u."lastSeen"
              )
            )
            ORDER BY cm."joinedAt"
          ) AS members
          FROM "ChatMember" cm
          INNER JOIN "User" u
            ON u.id = cm."userId"
          WHERE cm."chatId" = c.id
        ) members ON true
        LEFT JOIN LATERAL (
          SELECT json_agg(
            json_build_object(
              'id', m.id,
              'chatId', m."chatId",
              'senderId', m."senderId",
              'text', m.text,
              'mediaUrl', m."mediaUrl",
              'createdAt', m."createdAt"
            )
          ) AS messages
          FROM (
            SELECT *
            FROM "Message"
            WHERE "chatId" = c.id
            ORDER BY "createdAt" DESC
            LIMIT 1
          ) m
        ) last_message ON true
        LEFT JOIN LATERAL (
          SELECT COUNT(*)::int AS "unreadCount"
          FROM "Message" m
          WHERE m."chatId" = c.id
            AND m."senderId" <> ${userId}
            AND m."createdAt" > COALESCE(
              self_member."lastReadAt",
              self_member."joinedAt",
              TIMESTAMP '1970-01-01'
            )
        ) unread ON true
        WHERE self_member."userId" = ${userId}
        ORDER BY COALESCE(
          (last_message.messages -> 0 ->> 'createdAt')::timestamp,
          c."createdAt"
        ) DESC
      `,
    );

    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      createdAt: row.createdAt,
      members: Array.isArray(row.members) ? row.members : [],
      messages: Array.isArray(row.messages) ? row.messages : [],
      unreadCount: Number(row.unreadCount ?? 0),
    }));
  }

  /** Усі непрочитані вхідні повідомлення по чатах користувача (один запит). */
  async getTotalUnreadCount(userId: string): Promise<number> {
    const rows = await this.prisma.$queryRaw<TotalUnreadCountRow[]>(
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
    const lastReadAt = new Date();
    const result = await this.prisma.chatMember.updateMany({
      where: {
        chatId,
        userId,
      },
      data: {
        lastReadAt,
      },
    });

    if (result.count === 0) {
      throw new ForbiddenException('Access denied');
    }

    return { chatId, lastReadAt };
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

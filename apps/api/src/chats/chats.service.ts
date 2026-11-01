import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { Prisma } from 'src/generated/prisma';
import { SyncChatEncryptionDto } from './dto/sync-chat-encryption.dto';
import { RealtimeService } from 'src/realtime/realtime.service';
import { ChatRekeyRequiredException } from './chat-rekey-required.exception';

type UnreadCountRow = {
  chatId: string;
  unreadCount: number;
};

type SerializedChatKeyEnvelope = {
  keyVersion: number;
  wrappedKey: string;
  algorithm: string;
  recipientKeyFingerprint: string | null;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
};

type MemberKeyState = {
  userId: string;
  user: { encryptionKeyFingerprint: string | null };
};

type EnvelopeKeyState = {
  userId: string;
  recipientKeyFingerprint: string | null;
};

type ChatKeyState = {
  id: string;
  activeKeyVersion: number;
  members: MemberKeyState[];
};

@Injectable()
export class ChatsService {
  private readonly memberUserSelect = {
    id: true,
    username: true,
    avatarUrl: true,
    online: true,
    lastSeen: true,
    encryptionPublicKey: true,
    encryptionPublicKeyAlgorithm: true,
    encryptionKeyFingerprint: true,
  } as const;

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

  private readonly chatKeyEnvelopeSelect = {
    keyVersion: true,
    wrappedKey: true,
    algorithm: true,
    recipientKeyFingerprint: true,
    createdByUserId: true,
    createdAt: true,
    updatedAt: true,
  } as const;

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeService: RealtimeService,
  ) {}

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
      include: this.getChatInclude(userAId, false),
    });

    const existingChat = existingChats.find((chat) => {
      if (chat.members.length !== 2) {
        return false;
      }

      const memberIds = new Set(chat.members.map((member) => member.userId));
      return memberIds.has(userAId) && memberIds.has(userBId);
    });

    if (existingChat) {
      return {
        chat: await this.serializeChatWithKeyState(existingChat, 0),
        created: false,
      };
    }

    const newChat = await this.prisma.chat.create({
      data: {
        type: 'DIRECT',
        members: {
          create: [{ userId: userAId }, { userId: userBId }],
        },
      },
      include: this.getChatInclude(userAId, false),
    });

    return {
      chat: await this.serializeChatWithKeyState(newChat, 0),
      created: true,
    };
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
    const [chats, unreadRows] = await Promise.all([
      this.prisma.chat.findMany({
        where: {
          members: {
            some: { userId },
          },
        },
        include: this.getChatInclude(userId, true),
      }),
      this.getUnreadCountsByChat(userId),
    ]);

    const unreadByChatId = new Map(
      unreadRows.map((row) => [row.chatId, Number(row.unreadCount)]),
    );
    const rekeyRequiredByChatId = await this.getRekeyRequiredByChatId(
      chats as unknown as ChatKeyState[],
    );

    return [...chats]
      .sort((left, right) => {
        const leftTimestamp =
          left.messages[0]?.createdAt.getTime() ?? left.createdAt.getTime();
        const rightTimestamp =
          right.messages[0]?.createdAt.getTime() ?? right.createdAt.getTime();

        return rightTimestamp - leftTimestamp;
      })
      .map((chat) =>
        this.serializeChat(
          chat,
          unreadByChatId.get(chat.id) ?? 0,
          rekeyRequiredByChatId.get(chat.id) ?? true,
        ),
      );
  }

  async getTotalUnreadCount(userId: string): Promise<number> {
    const rows = await this.prisma.$queryRaw<{ count: bigint }[]>(
      Prisma.sql`
        SELECT COUNT(*)::bigint AS count
        FROM "Message" m
        INNER JOIN "ChatMember" cm
          ON cm."chatId" = m."chatId" AND cm."userId" = ${userId}
        WHERE m."senderId" <> ${userId}
          AND m."deletedAt" IS NULL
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
      include: this.getChatInclude(userId, false),
    });

    if (!chat) {
      throw new ForbiddenException('Access denied');
    }

    return this.serializeChatWithKeyState(chat, 0);
  }

  /** All of the caller's envelopes for the chat, oldest version first. */
  async getMyChatKeyEnvelopes(chatId: string, userId: string) {
    await this.assertMember(chatId, userId);

    return this.prisma.chatKeyEnvelope.findMany({
      where: { chatId, userId },
      orderBy: { keyVersion: 'asc' },
      select: {
        keyVersion: true,
        wrappedKey: true,
        recipientKeyFingerprint: true,
      },
    });
  }

  /**
   * Backstop for encrypted writes: every current member must have an envelope
   * for `keyVersion`, wrapped for their current key. `null` fingerprints
   * (envelopes from before they were tracked) are accepted, so older clients
   * keep sending until they reload.
   */
  async assertChatKeyCurrent(chatId: string, keyVersion: number) {
    const [members, envelopes] = await Promise.all([
      this.prisma.chatMember.findMany({
        where: { chatId },
        select: {
          userId: true,
          user: { select: { encryptionKeyFingerprint: true } },
        },
      }),
      this.prisma.chatKeyEnvelope.findMany({
        where: { chatId, keyVersion },
        select: { userId: true, recipientKeyFingerprint: true },
      }),
    ]);

    const envelopeByUserId = new Map(
      envelopes.map((envelope) => [envelope.userId, envelope]),
    );
    const stale = members.some((member) => {
      const envelope = envelopeByUserId.get(member.userId);
      return (
        !envelope ||
        (envelope.recipientKeyFingerprint !== null &&
          envelope.recipientKeyFingerprint !==
            member.user.encryptionKeyFingerprint)
      );
    });

    if (stale) {
      throw new ChatRekeyRequiredException();
    }
  }

  async syncChatEncryption(
    chatId: string,
    userId: string,
    dto: SyncChatEncryptionDto,
  ) {
    const chat = await this.prisma.chat.findFirst({
      where: {
        id: chatId,
        members: {
          some: { userId },
        },
      },
      select: {
        id: true,
        activeKeyVersion: true,
        members: {
          select: {
            userId: true,
            user: { select: { encryptionKeyFingerprint: true } },
          },
        },
      },
    });

    if (!chat) {
      throw new ForbiddenException('Access denied');
    }

    const expectedKeyVersion = chat.activeKeyVersion + 1;
    if (dto.keyVersion !== expectedKeyVersion) {
      throw new BadRequestException(
        `Expected key version ${expectedKeyVersion}`,
      );
    }

    const memberIds = new Set(chat.members.map((member) => member.userId));
    const wrappedKeyIds = new Set(dto.wrappedKeys.map((item) => item.userId));

    if (
      memberIds.size !== wrappedKeyIds.size ||
      dto.wrappedKeys.some((item) => !memberIds.has(item.userId))
    ) {
      throw new BadRequestException(
        'Wrapped chat keys must match the exact current chat members',
      );
    }

    // The member changed keys after the client loaded their public key.
    const currentFingerprintByUserId = new Map(
      chat.members.map((member) => [
        member.userId,
        member.user.encryptionKeyFingerprint,
      ]),
    );
    if (
      dto.wrappedKeys.some(
        (item) =>
          item.recipientKeyFingerprint !== undefined &&
          item.recipientKeyFingerprint !==
            currentFingerprintByUserId.get(item.userId),
      )
    ) {
      throw new ChatRekeyRequiredException();
    }

    await this.prisma.$transaction(async (tx) => {
      // Conditional on the version read above: two members re-keying at the
      // same time must not both pass (the second would hit the unique index).
      const updated = await tx.chat.updateMany({
        where: { id: chatId, activeKeyVersion: chat.activeKeyVersion },
        data: {
          activeKeyVersion: dto.keyVersion,
        },
      });
      if (updated.count === 0) {
        throw new BadRequestException(
          `Expected key version ${expectedKeyVersion}`,
        );
      }

      await tx.chatKeyEnvelope.createMany({
        data: dto.wrappedKeys.map((item) => ({
          chatId,
          userId: item.userId,
          createdByUserId: userId,
          keyVersion: dto.keyVersion,
          wrappedKey: item.wrappedKey,
          algorithm: dto.algorithm,
          recipientKeyFingerprint: item.recipientKeyFingerprint ?? null,
        })),
      });
    });

    const envelopes = await this.prisma.chatKeyEnvelope.findMany({
      where: {
        chatId,
        keyVersion: dto.keyVersion,
      },
      select: {
        userId: true,
        ...this.chatKeyEnvelopeSelect,
      },
    });

    this.realtimeService.emitChatKeyUpdated(
      envelopes.map((envelope) => ({
        userId: envelope.userId,
        chatId,
        activeKeyVersion: dto.keyVersion,
        // Every stated fingerprint matched above, so only envelopes sent
        // without one (older web tabs) leave the new version incomplete.
        rekeyRequired: dto.wrappedKeys.some(
          (item) => item.recipientKeyFingerprint === undefined,
        ),
        myChatKey: this.serializeChatKeyEnvelope(envelope),
      })),
    );

    return this.getChatById(chatId, userId);
  }

  private getChatInclude(
    userId: string,
    includeLastMessage: boolean,
  ): Prisma.ChatInclude {
    return {
      members: {
        include: {
          user: {
            select: this.memberUserSelect,
          },
        },
      },
      ...(includeLastMessage
        ? {
            messages: {
              where: {
                deletedAt: null,
              },
              orderBy: { createdAt: 'desc' as const },
              take: 1,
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
            },
          }
        : {}),
      keyEnvelopes: {
        where: {
          userId,
        },
        orderBy: {
          keyVersion: 'desc',
        },
        take: 1,
        select: this.chatKeyEnvelopeSelect,
      },
    };
  }

  private async serializeChatWithKeyState(chat: any, unreadCount: number) {
    const rekeyRequiredByChatId = await this.getRekeyRequiredByChatId([
      chat as ChatKeyState,
    ]);
    return this.serializeChat(
      chat,
      unreadCount,
      rekeyRequiredByChatId.get(chat.id) ?? true,
    );
  }

  /**
   * `rekeyRequired` per chat: some member has no envelope for the active
   * version, or it was wrapped for an unknown (`null`) or replaced key.
   * One query for all chats.
   */
  private async getRekeyRequiredByChatId(chats: ChatKeyState[]) {
    const result = new Map<string, boolean>();
    for (const chat of chats) {
      result.set(chat.id, true);
    }

    const keyedChats = chats.filter((chat) => chat.activeKeyVersion > 0);
    if (keyedChats.length === 0) {
      return result;
    }

    const envelopes = await this.prisma.chatKeyEnvelope.findMany({
      where: {
        OR: keyedChats.map((chat) => ({
          chatId: chat.id,
          keyVersion: chat.activeKeyVersion,
        })),
      },
      select: { chatId: true, userId: true, recipientKeyFingerprint: true },
    });

    const envelopesByChatId = new Map<string, EnvelopeKeyState[]>();
    for (const envelope of envelopes) {
      const list = envelopesByChatId.get(envelope.chatId) ?? [];
      list.push(envelope);
      envelopesByChatId.set(envelope.chatId, list);
    }

    for (const chat of keyedChats) {
      result.set(
        chat.id,
        isRekeyRequired(chat.members, envelopesByChatId.get(chat.id) ?? []),
      );
    }

    return result;
  }

  private async getUnreadCountsByChat(userId: string) {
    return this.prisma.$queryRaw<UnreadCountRow[]>(
      Prisma.sql`
        SELECT
          m."chatId" AS "chatId",
          COUNT(*)::int AS "unreadCount"
        FROM "Message" m
        INNER JOIN "ChatMember" cm
          ON cm."chatId" = m."chatId"
        WHERE cm."userId" = ${userId}
          AND m."senderId" <> ${userId}
          AND m."deletedAt" IS NULL
          AND m."createdAt" > COALESCE(
            cm."lastReadAt",
            cm."joinedAt",
            TIMESTAMP '1970-01-01'
          )
        GROUP BY m."chatId"
      `,
    );
  }

  private serializeChatKeyEnvelope(
    envelope: SerializedChatKeyEnvelope | null | undefined,
  ) {
    if (!envelope) {
      return null;
    }

    return {
      keyVersion: envelope.keyVersion,
      wrappedKey: envelope.wrappedKey,
      algorithm: envelope.algorithm,
      recipientKeyFingerprint: envelope.recipientKeyFingerprint,
      createdByUserId: envelope.createdByUserId,
      createdAt: envelope.createdAt,
      updatedAt: envelope.updatedAt,
    };
  }

  private serializeChat(
    chat: any,
    unreadCount: number,
    rekeyRequired: boolean,
  ) {
    return {
      id: chat.id,
      type: chat.type,
      activeKeyVersion: chat.activeKeyVersion,
      rekeyRequired,
      createdAt: chat.createdAt,
      members: chat.members,
      messages: (chat.messages ?? []).map((message: any) => ({
        id: message.id,
        chatId: message.chatId,
        senderId: message.senderId,
        text: message.text,
        mediaUrl: message.mediaUrl,
        voiceUrl: message.voiceUrl,
        voiceDurationMs: message.voiceDurationMs,
        encryptedPayload: message.encryptedPayload,
        encryptionIv: message.encryptionIv,
        encryptionVersion: message.encryptionVersion,
        keyVersion: message.keyVersion,
        replyToMessageId: message.replyToMessageId,
        editedAt: message.editedAt,
        deletedAt: message.deletedAt,
        createdAt: message.createdAt,
        sender: message.sender,
        replyToMessage: message.replyToMessage
          ? {
              id: message.replyToMessage.id,
              senderId: message.replyToMessage.senderId,
              text: message.replyToMessage.text,
              voiceUrl: message.replyToMessage.voiceUrl,
              mediaUrl: message.replyToMessage.mediaUrl,
              createdAt: message.replyToMessage.createdAt,
              deletedAt: message.replyToMessage.deletedAt,
              sender: message.replyToMessage.sender,
            }
          : null,
        reactions: (message.reactions ?? []).map((reaction: any) => ({
          id: reaction.id,
          messageId: reaction.messageId,
          userId: reaction.userId,
          emoji: reaction.emoji,
          createdAt: reaction.createdAt,
          user: reaction.user,
        })),
      })),
      myChatKey: this.serializeChatKeyEnvelope(chat.keyEnvelopes?.[0]),
      unreadCount,
    };
  }
}

function isRekeyRequired(
  members: MemberKeyState[],
  envelopes: EnvelopeKeyState[],
) {
  const envelopeByUserId = new Map(
    envelopes.map((envelope) => [envelope.userId, envelope]),
  );

  return members.some((member) => {
    const fingerprint =
      envelopeByUserId.get(member.userId)?.recipientKeyFingerprint ?? null;
    return (
      fingerprint === null ||
      fingerprint !== member.user.encryptionKeyFingerprint
    );
  });
}

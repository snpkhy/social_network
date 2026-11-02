import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { ChatsService } from 'src/chats/chats.service';
import {
  DEFAULT_MESSAGE_PAGE_SIZE,
  GetMessagesQueryDto,
} from './dto/get-messages-query.dto';
import type { Prisma } from 'src/generated/prisma';
import {
  decodeMessageCursor,
  encodeMessageCursor,
  type MessageCursor,
} from './message-cursor';

type MessageEncryptionPayload = {
  encryptedPayload?: string;
  encryptionIv?: string;
  encryptionVersion?: number;
  keyVersion?: number;
};

type CreateMessagePayload = MessageEncryptionPayload & {
  text?: string;
  mediaUrl?: string;
  replyToMessageId?: string;
};

type EditMessagePayload = MessageEncryptionPayload;

type BulkEditMessagePayloadItem = EditMessagePayload & {
  messageId: string;
};

@Injectable()
export class MessagesService {
  private readonly maxReactionsPerMessagePerUser = 3;
  private readonly maxBulkMessageMutationSize = 100;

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

  // Шифровані поля потрібні, щоб клієнт розшифрував прев'ю відповіді, коли
  // повідомлення-ціль ще не завантажене (історія посторінкова).
  private readonly replyPreviewSelect = {
    id: true,
    chatId: true,
    senderId: true,
    text: true,
    encryptedPayload: true,
    encryptionIv: true,
    encryptionVersion: true,
    keyVersion: true,
    voiceUrl: true,
    mediaUrl: true,
    videoUrl: true,
    createdAt: true,
    deletedAt: true,
    sender: {
      select: this.senderSelect,
    },
  } as const;

  private readonly messageInclude = {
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
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly chatsService: ChatsService,
  ) {}

  // Сторінка історії від найновіших до старіших: `(createdAt desc, id desc)`,
  // `id` розрізняє повідомлення з однаковим `createdAt`.
  async getMessages(
    chatId: string,
    userId: string,
    {
      before,
      after,
      around,
      limit = DEFAULT_MESSAGE_PAGE_SIZE,
    }: GetMessagesQueryDto = {},
  ) {
    await this.chatsService.assertMember(chatId, userId);

    if ([before, after, around].filter(Boolean).length > 1) {
      throw new BadRequestException('Use only one of before, after and around');
    }
    if (around) {
      return this.getMessagesAround(chatId, around, limit);
    }
    if (after) {
      return this.getNewerMessages(chatId, after, limit);
    }

    const cursor = before ? decodeMessageCursor(before) : null;

    const rows = await this.prisma.message.findMany({
      where: {
        chatId,
        deletedAt: null,
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      include: this.messageInclude,
    });

    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const oldest = items[items.length - 1];
    const newest = items[0];

    return {
      items,
      nextCursor: hasMore && oldest ? encodeMessageCursor(oldest) : null,
      // Найновіша сторінка — новіших немає. Сторінка `before` лежить старше
      // за повідомлення курсора, тож новіші є.
      prevCursor: before
        ? newest
          ? encodeMessageCursor(newest)
          : before
        : null,
    };
  }

  // Сторінка новіших за курсор, від найновіших до старіших, як і `before`.
  private async getNewerMessages(chatId: string, after: string, limit: number) {
    const cursor = decodeMessageCursor(after);

    const rows = await this.prisma.message.findMany({
      where: {
        chatId,
        deletedAt: null,
        ...this.newerThan(cursor),
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      include: this.messageInclude,
    });

    const hasMore = rows.length > limit;
    const oldestFirst = hasMore ? rows.slice(0, limit) : rows;
    const newest = oldestFirst[oldestFirst.length - 1];
    const oldest = oldestFirst[0];

    return {
      items: oldestFirst.reverse(),
      // Повідомлення курсора (або старше) лежить перед цією сторінкою.
      nextCursor: oldest ? encodeMessageCursor(oldest) : after,
      prevCursor: hasMore && newest ? encodeMessageCursor(newest) : null,
    };
  }

  // Вікно навколо повідомлення: саме повідомлення, половина сторінки новіших
  // і решта старших. Біля кінця історії недобір з одного боку добирається з
  // іншого. Курсори в обидва боки, `null` — далі повідомлень немає.
  private async getMessagesAround(
    chatId: string,
    messageId: string,
    limit: number,
  ) {
    // Чуже, видалене й неіснуюче повідомлення — однаково 404, щоб не
    // розкривати, що id існує в іншому чаті.
    const target = await this.prisma.message.findFirst({
      where: { id: messageId, chatId, deletedAt: null },
      include: this.messageInclude,
    });
    if (!target) {
      throw new NotFoundException('Message not found');
    }

    // `limit` рядків з кожного боку вистачає і на добір, і на перевірку,
    // чи є щось далі.
    const [olderRows, newerRows] = await Promise.all([
      this.prisma.message.findMany({
        where: { chatId, deletedAt: null, ...this.olderThan(target) },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit,
        include: this.messageInclude,
      }),
      this.prisma.message.findMany({
        where: { chatId, deletedAt: null, ...this.newerThan(target) },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: limit,
        include: this.messageInclude,
      }),
    ]);

    const slots = limit - 1;
    const newerCount = Math.min(
      newerRows.length,
      Math.max(Math.floor(slots / 2), slots - olderRows.length),
    );
    const olderCount = Math.min(olderRows.length, slots - newerCount);

    const items = [
      ...newerRows.slice(0, newerCount).reverse(),
      target,
      ...olderRows.slice(0, olderCount),
    ];
    const newest = items[0];
    const oldest = items[items.length - 1];

    return {
      items,
      nextCursor:
        olderRows.length > olderCount ? encodeMessageCursor(oldest) : null,
      prevCursor:
        newerRows.length > newerCount ? encodeMessageCursor(newest) : null,
    };
  }

  // Межа `createdAt` зайва для результату, але sargable: Postgres обмежує скан
  // індексу (chatId, createdAt, id), а OR лише розбирає рівний createdAt.
  private olderThan(cursor: MessageCursor): Prisma.MessageWhereInput {
    return {
      createdAt: { lte: cursor.createdAt },
      OR: [
        { createdAt: { lt: cursor.createdAt } },
        { createdAt: cursor.createdAt, id: { lt: cursor.id } },
      ],
    };
  }

  private newerThan(cursor: MessageCursor): Prisma.MessageWhereInput {
    return {
      createdAt: { gte: cursor.createdAt },
      OR: [
        { createdAt: { gt: cursor.createdAt } },
        { createdAt: cursor.createdAt, id: { gt: cursor.id } },
      ],
    };
  }

  async createMessage(
    chatId: string,
    senderId: string,
    payload: CreateMessagePayload,
  ) {
    await this.chatsService.assertMember(chatId, senderId);

    const encryptionPayload = this.normalizeEncryptedPayload(payload);
    const replyToMessageId = payload.replyToMessageId?.trim() || undefined;

    await this.assertReplyTarget(chatId, replyToMessageId);
    await this.chatsService.assertChatKeyCurrent(
      chatId,
      encryptionPayload.keyVersion,
    );

    return this.prisma.message.create({
      data: {
        chatId,
        senderId,
        text: undefined,
        mediaUrl: undefined,
        encryptedPayload: encryptionPayload.encryptedPayload,
        encryptionIv: encryptionPayload.encryptionIv,
        encryptionVersion: encryptionPayload.encryptionVersion,
        keyVersion: encryptionPayload.keyVersion,
        replyToMessageId,
      },
      include: this.messageInclude,
    });
  }

  async editMessage(
    messageId: string,
    userId: string,
    payload: EditMessagePayload,
  ) {
    const message = await this.getOwnedMessage(messageId, userId);

    if (message.deletedAt) {
      throw new BadRequestException('Deleted messages cannot be edited');
    }

    const encryptionPayload = this.normalizeEncryptedPayload(payload);
    await this.chatsService.assertChatKeyCurrent(
      message.chatId,
      encryptionPayload.keyVersion,
    );

    return this.prisma.message.update({
      where: { id: messageId },
      data: {
        text: undefined,
        mediaUrl: undefined,
        encryptedPayload: encryptionPayload.encryptedPayload,
        encryptionIv: encryptionPayload.encryptionIv,
        encryptionVersion: encryptionPayload.encryptionVersion,
        keyVersion: encryptionPayload.keyVersion,
        editedAt: new Date(),
      },
      include: this.messageInclude,
    });
  }

  async editMessagesBulk(userId: string, items: BulkEditMessagePayloadItem[]) {
    if (items.length === 0) {
      throw new BadRequestException('At least one message is required');
    }

    if (items.length > this.maxBulkMessageMutationSize) {
      throw new BadRequestException(
        `Bulk limit is ${this.maxBulkMessageMutationSize} messages`,
      );
    }

    const messageIds = items.map((item) => item.messageId);
    this.assertNoDuplicateMessageIds(messageIds);

    const messages = await this.prisma.message.findMany({
      where: {
        id: {
          in: messageIds,
        },
      },
      select: {
        id: true,
        chatId: true,
        senderId: true,
        deletedAt: true,
      },
    });

    if (messages.length !== messageIds.length) {
      throw new NotFoundException('One or more messages were not found');
    }

    const uniqueChatIds = new Set(messages.map((message) => message.chatId));
    for (const chatId of uniqueChatIds) {
      await this.chatsService.assertMember(chatId, userId);
    }

    for (const message of messages) {
      if (message.senderId !== userId) {
        throw new ForbiddenException('Only sender can modify message');
      }

      if (message.deletedAt) {
        throw new BadRequestException('Deleted messages cannot be edited');
      }
    }

    const normalizedItems = items.map((item) => {
      const encryptionPayload = this.normalizeEncryptedPayload(item);
      return {
        ...item,
        ...encryptionPayload,
      };
    });

    const chatIdByMessageId = new Map(
      messages.map((message) => [message.id, message.chatId]),
    );
    const checkedKeys = new Set<string>();
    for (const item of normalizedItems) {
      const chatId = chatIdByMessageId.get(item.messageId) as string;
      const checkKey = `${chatId}:${item.keyVersion}`;
      if (!checkedKeys.has(checkKey)) {
        checkedKeys.add(checkKey);
        await this.chatsService.assertChatKeyCurrent(chatId, item.keyVersion);
      }
    }

    await this.prisma.$transaction(
      normalizedItems.map((item) =>
        this.prisma.message.update({
          where: { id: item.messageId },
          data: {
            text: undefined,
            mediaUrl: undefined,
            encryptedPayload: item.encryptedPayload,
            encryptionIv: item.encryptionIv,
            encryptionVersion: item.encryptionVersion,
            keyVersion: item.keyVersion,
            editedAt: new Date(),
          },
        }),
      ),
    );

    const updatedMessages = await this.prisma.message.findMany({
      where: {
        id: {
          in: messageIds,
        },
      },
      include: this.messageInclude,
    });

    return messageIds
      .map((messageId) =>
        updatedMessages.find((message) => message.id === messageId),
      )
      .filter((message): message is NonNullable<typeof message> =>
        Boolean(message),
      );
  }

  async deleteMessage(messageId: string, userId: string) {
    const message = await this.getOwnedMessage(messageId, userId);

    if (message.deletedAt) {
      return this.prisma.message.findUnique({
        where: { id: messageId },
        include: this.messageInclude,
      });
    }

    const deletedAt = new Date();

    const [, updatedMessage] = await this.prisma.$transaction([
      this.prisma.messageReaction.deleteMany({
        where: {
          messageId,
        },
      }),
      this.prisma.message.update({
        where: { id: messageId },
        data: {
          text: null,
          mediaUrl: null,
          voiceUrl: null,
          voiceDurationMs: null,
          encryptedPayload: null,
          encryptionIv: null,
          encryptionVersion: 0,
          keyVersion: 0,
          editedAt: null,
          deletedAt,
        },
        include: this.messageInclude,
      }),
    ]);

    return updatedMessage;
  }

  /**
   * Allows any member of a DIRECT chat to delete any message in that chat
   * (e.g. deleting the other participant's message).
   * Only available for DIRECT chats — group chats require ownership.
   */
  async deleteMessageForEveryone(messageId: string, userId: string) {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      select: {
        id: true,
        chatId: true,
        senderId: true,
        deletedAt: true,
        chat: {
          select: { type: true },
        },
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    if (message.chat.type !== 'DIRECT') {
      throw new ForbiddenException(
        'deleteMessageForEveryone is only available in direct chats',
      );
    }

    // Ensure the caller is a member of the chat (assertMember throws if not)
    await this.chatsService.assertMember(message.chatId, userId);

    if (message.deletedAt) {
      return this.prisma.message.findUnique({
        where: { id: messageId },
        include: this.messageInclude,
      });
    }

    const deletedAt = new Date();

    const [, updatedMessage] = await this.prisma.$transaction([
      this.prisma.messageReaction.deleteMany({ where: { messageId } }),
      this.prisma.message.update({
        where: { id: messageId },
        data: {
          text: null,
          mediaUrl: null,
          voiceUrl: null,
          voiceDurationMs: null,
          encryptedPayload: null,
          encryptionIv: null,
          encryptionVersion: 0,
          keyVersion: 0,
          editedAt: null,
          deletedAt,
        },
        include: this.messageInclude,
      }),
    ]);

    return updatedMessage;
  }

  async deleteMessagesBulk(userId: string, messageIds: string[]) {
    if (messageIds.length === 0) {
      throw new BadRequestException('At least one message is required');
    }

    if (messageIds.length > this.maxBulkMessageMutationSize) {
      throw new BadRequestException(
        `Bulk limit is ${this.maxBulkMessageMutationSize} messages`,
      );
    }

    this.assertNoDuplicateMessageIds(messageIds);

    const messages = await this.prisma.message.findMany({
      where: {
        id: {
          in: messageIds,
        },
      },
      select: {
        id: true,
        chatId: true,
        senderId: true,
      },
    });

    if (messages.length !== messageIds.length) {
      throw new NotFoundException('One or more messages were not found');
    }

    for (const message of messages) {
      if (message.senderId !== userId) {
        throw new ForbiddenException('Only sender can modify message');
      }
    }

    const uniqueChatIds = new Set(messages.map((message) => message.chatId));
    for (const chatId of uniqueChatIds) {
      await this.chatsService.assertMember(chatId, userId);
    }

    const deletedAt = new Date();

    await this.prisma.$transaction([
      this.prisma.messageReaction.deleteMany({
        where: {
          messageId: {
            in: messageIds,
          },
        },
      }),
      this.prisma.message.updateMany({
        where: {
          id: {
            in: messageIds,
          },
        },
        data: {
          text: null,
          mediaUrl: null,
          voiceUrl: null,
          voiceDurationMs: null,
          encryptedPayload: null,
          encryptionIv: null,
          encryptionVersion: 0,
          keyVersion: 0,
          editedAt: null,
          deletedAt,
        },
      }),
    ]);

    const updatedMessages = await this.prisma.message.findMany({
      where: {
        id: {
          in: messageIds,
        },
      },
      include: this.messageInclude,
    });

    return messageIds
      .map((messageId) =>
        updatedMessages.find((message) => message.id === messageId),
      )
      .filter((message): message is NonNullable<typeof message> =>
        Boolean(message),
      );
  }

  async toggleReaction(messageId: string, userId: string, emoji?: string) {
    const normalizedEmoji = (emoji ?? '').trim();
    if (!normalizedEmoji) {
      throw new BadRequestException('Emoji is required');
    }

    if (normalizedEmoji.length > 24) {
      throw new BadRequestException('Emoji is too long');
    }

    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      select: { id: true, chatId: true, deletedAt: true },
    });

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    await this.chatsService.assertMember(message.chatId, userId);

    if (message.deletedAt) {
      throw new BadRequestException('Cannot react to deleted message');
    }

    const existingReaction = await this.prisma.messageReaction.findUnique({
      where: {
        messageId_userId_emoji: {
          messageId,
          userId,
          emoji: normalizedEmoji,
        },
      },
      select: { id: true },
    });

    if (existingReaction) {
      await this.prisma.messageReaction.delete({
        where: {
          messageId_userId_emoji: {
            messageId,
            userId,
            emoji: normalizedEmoji,
          },
        },
      });
    } else {
      const currentUserReactionsCount = await this.prisma.messageReaction.count(
        {
          where: {
            messageId,
            userId,
          },
        },
      );

      if (currentUserReactionsCount >= this.maxReactionsPerMessagePerUser) {
        throw new BadRequestException(
          `You can add up to ${this.maxReactionsPerMessagePerUser} reactions per message`,
        );
      }

      await this.prisma.messageReaction.create({
        data: {
          messageId,
          userId,
          emoji: normalizedEmoji,
        },
      });
    }

    const reactions = await this.prisma.messageReaction.findMany({
      where: { messageId },
      orderBy: { createdAt: 'asc' },
      include: {
        user: {
          select: this.reactionUserSelect,
        },
      },
    });

    return {
      chatId: message.chatId,
      messageId,
      reactions,
    };
  }

  private normalizeEncryptedPayload(payload: MessageEncryptionPayload) {
    const encryptedPayload = payload.encryptedPayload?.trim() || undefined;
    const encryptionIv = payload.encryptionIv?.trim() || undefined;
    const encryptionVersion = payload.encryptionVersion ?? 1;
    const keyVersion = payload.keyVersion ?? 0;

    if (!encryptedPayload) {
      throw new BadRequestException(
        'Messages must include an end-to-end encrypted payload',
      );
    }

    if (!encryptionIv) {
      throw new BadRequestException('Encrypted messages must include an IV');
    }

    if (!Number.isInteger(keyVersion) || keyVersion <= 0) {
      throw new BadRequestException(
        'Encrypted messages must include a positive key version',
      );
    }

    return {
      encryptedPayload,
      encryptionIv,
      encryptionVersion,
      keyVersion,
    };
  }

  private async assertReplyTarget(chatId: string, replyToMessageId?: string) {
    if (!replyToMessageId) {
      return;
    }

    const replyTarget = await this.prisma.message.findUnique({
      where: { id: replyToMessageId },
      select: { id: true, chatId: true },
    });

    if (!replyTarget || replyTarget.chatId !== chatId) {
      throw new BadRequestException(
        'Reply target message not found in this chat',
      );
    }
  }

  private async getOwnedMessage(messageId: string, userId: string) {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      select: {
        id: true,
        chatId: true,
        senderId: true,
        deletedAt: true,
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    await this.chatsService.assertMember(message.chatId, userId);

    if (message.senderId !== userId) {
      throw new ForbiddenException('Only sender can modify message');
    }

    return message;
  }

  private assertNoDuplicateMessageIds(messageIds: string[]) {
    const uniqueIds = new Set(messageIds);

    if (uniqueIds.size !== messageIds.length) {
      throw new BadRequestException('Duplicate message ids are not allowed');
    }
  }
}

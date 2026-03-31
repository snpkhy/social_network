import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { ChatsService } from 'src/chats/chats.service';

type CreateMessagePayload = {
  text?: string;
  mediaUrl?: string;
  encryptedPayload?: string;
  encryptionIv?: string;
  encryptionVersion?: number;
  keyVersion?: number;
};

@Injectable()
export class MessagesService {
  private readonly senderSelect = {
    id: true,
    username: true,
    avatarUrl: true,
    online: true,
    lastSeen: true,
  } as const;

  constructor(
    private readonly prisma: PrismaService,
    private readonly chatsService: ChatsService,
  ) {}

  async getMessages(chatId: string, userId: string) {
    await this.chatsService.assertMember(chatId, userId);

    return this.prisma.message.findMany({
      where: { chatId },
      orderBy: { createdAt: 'asc' },
      include: {
        sender: {
          select: this.senderSelect,
        },
      },
    });
  }

  async createMessage(
    chatId: string,
    senderId: string,
    payload: CreateMessagePayload,
  ) {
    await this.chatsService.assertMember(chatId, senderId);

    const normalizedEncryptedPayload =
      payload.encryptedPayload?.trim() || undefined;
    const normalizedEncryptionIv = payload.encryptionIv?.trim() || undefined;
    const encryptionVersion = payload.encryptionVersion ?? 1;
    const keyVersion = payload.keyVersion ?? 0;

    if (!normalizedEncryptedPayload) {
      throw new BadRequestException(
        'Messages must include an end-to-end encrypted payload',
      );
    }

    if (!normalizedEncryptionIv) {
      throw new BadRequestException('Encrypted messages must include an IV');
    }

    if (keyVersion <= 0) {
      throw new BadRequestException(
        'Encrypted messages must include a positive key version',
      );
    }

    return this.prisma.message.create({
      data: {
        chatId,
        senderId,
        text: undefined,
        mediaUrl: undefined,
        encryptedPayload: normalizedEncryptedPayload,
        encryptionIv: normalizedEncryptionIv,
        encryptionVersion,
        keyVersion,
      },
      include: {
        sender: {
          select: this.senderSelect,
        },
      },
    });
  }
}

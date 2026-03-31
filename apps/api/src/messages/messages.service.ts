import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { ChatsService } from 'src/chats/chats.service';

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
    text?: string,
    mediaUrl?: string,
  ) {
    await this.chatsService.assertMember(chatId, senderId);

    const normalizedText = text?.trim() || undefined;
    const normalizedMediaUrl = mediaUrl?.trim() || undefined;

    if (!normalizedText && !normalizedMediaUrl) {
      throw new BadRequestException('Message must contain text or media');
    }

    return this.prisma.message.create({
      data: {
        chatId,
        senderId,
        text: normalizedText,
        mediaUrl: normalizedMediaUrl,
      },
      include: {
        sender: {
          select: this.senderSelect,
        },
      },
    });
  }
}

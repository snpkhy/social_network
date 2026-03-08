import { BadRequestException, Injectable, ForbiddenException } from "@nestjs/common";
import { PrismaService } from "prisma/prisma.service";

@Injectable()
export class MessagesService {
    constructor(private prisma: PrismaService) { }

    async getMessages(chatId: string) {
        return this.prisma.message.findMany({
            where: { chatId },
            orderBy: { createdAt: 'asc' },
            include: {
                sender: {
                    select: {
                        id: true,
                        username: true,
                        avatarUrl: true,
                        online: true,
                        lastSeen: true,
                    },
                },
            },
        });
    }

    async createMessage(chatId: string, senderId: string, text?: string, mediaUrl?: string) {
        const member = await this.prisma.chatMember.findUnique({
            where: { chatId_userId: { chatId, userId: senderId } },
        });
        if (!member) {
            throw new ForbiddenException('You are not a member of this chat');
        }
        return this.prisma.message.create({
            data: { chatId, senderId, text, mediaUrl },
            include: {
                sender: {
                    select: {
                        id: true,
                        username: true,
                        avatarUrl: true,
                        online: true,
                        lastSeen: true,
                    },
                },
            },
        });
    }
}
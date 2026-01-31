import { BadRequestException, Injectable, ForbiddenException } from "@nestjs/common";
import { PrismaService } from "prisma/prisma.service";

@Injectable()
export class MessagesService {
    constructor(private prisma: PrismaService) {}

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
                    },
                },
            },
        });
    }

    async createMessage(chatId: string, senderId: string, text?: string, mediaUrl?: string) {
        return this.prisma.message.create({
            data: { chatId, senderId, text, mediaUrl},
            include: {
                sender: {
                    select: {
                        id: true,
                        username: true,
                        avatarUrl: true,
                    },
                },
            },
        });
    }
}
import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService } from "prisma/prisma.service";

@Injectable()
export class ChatsService {
    constructor(private prisma: PrismaService) {}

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
              members: true,
            },
        });

        if (existingChat) {
            return existingChat;
        }

        return this.prisma.chat.create({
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
              members: true,
            },
        });
    }

    
}
import { BadRequestException, Injectable, ForbiddenException } from "@nestjs/common";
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
        return this.prisma.chat.findMany({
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
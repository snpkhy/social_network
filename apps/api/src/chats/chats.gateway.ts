import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  WebSocketGateway,
  SubscribeMessage,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server } from 'socket.io';
import { PrismaService } from 'prisma/prisma.service';
import { SocketAuthService } from 'src/auth/socket-auth.service';
import type { SocketWithUser } from 'src/auth/auth.types';
import { ChatsService } from './chats.service';
import { RealtimeService } from 'src/realtime/realtime.service';

@WebSocketGateway({
  cors: {
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
  },
})
export class ChatsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(ChatsGateway.name);
  private readonly connectedUsers = new Map<string, Set<string>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly socketAuthService: SocketAuthService,
    private readonly chatsService: ChatsService,
    private readonly realtimeService: RealtimeService,
  ) {}

  afterInit(server: Server) {
    this.realtimeService.registerServer(server);
  }

  async handleConnection(client: SocketWithUser) {
    try {
      const user = await this.socketAuthService.authenticate(client);
      const userSockets = this.connectedUsers.get(user.id) ?? new Set<string>();
      const wasOffline = userSockets.size === 0;

      userSockets.add(client.id);
      this.connectedUsers.set(user.id, userSockets);
      await client.join(user.id);

      if (wasOffline) {
        await this.prisma.user.update({
          where: { id: user.id },
          data: { online: true },
        });
        this.realtimeService.emitUserOnline(user.id);
      }
    } catch (error) {
      this.logger.warn(`Rejected socket connection ${client.id}`);
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: SocketWithUser) {
    const userId = client.data.user?.id;
    if (!userId) {
      return;
    }

    this.removeConnection(userId, client.id);
    setTimeout(() => {
      void this.markOfflineIfNeeded(userId);
    }, 2000);
  }

  @SubscribeMessage('joinChat')
  async handleJoinChat(
    @MessageBody() chatId: string,
    @ConnectedSocket() client: SocketWithUser,
  ) {
    const user = await this.socketAuthService.authenticate(client);
    await this.chatsService.assertMember(chatId, user.id);
    await client.join(chatId);
    client.emit('joinedChat', { chatId });
  }

  private removeConnection(userId: string, socketId: string): void {
    const sockets = this.connectedUsers.get(userId);
    if (!sockets) {
      return;
    }

    sockets.delete(socketId);
    if (sockets.size === 0) {
      this.connectedUsers.delete(userId);
    }
  }

  private async markOfflineIfNeeded(userId: string): Promise<void> {
    if (this.connectedUsers.has(userId)) {
      return;
    }

    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: { online: false, lastSeen: new Date() },
      });
      this.realtimeService.emitUserOffline(userId);
    } catch (error) {
      this.logger.error(
        `Failed to mark user ${userId} offline`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}

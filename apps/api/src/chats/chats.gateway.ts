import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { PrismaService } from 'prisma/prisma.service';

@WebSocketGateway({
  cors: {
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
  },
})
export class ChatsGateway implements OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private connectedUsers = new Map<string, string>();

  constructor(private prisma: PrismaService) { }

  @SubscribeMessage('userConnected')
  async handleUserConnected(
    @MessageBody() userId: string,
    @ConnectedSocket() client: Socket,
  ) {
    if (!userId) return;
    this.connectedUsers.set(client.id, userId);

    client.join(userId);

    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: { online: true },
      });
      this.server.emit('userOnline', userId);
    } catch (error) {
    }
  }

  async handleDisconnect(client: Socket) {
    const userId = this.connectedUsers.get(client.id);
    if (userId) {
      this.connectedUsers.delete(client.id);

      setTimeout(async () => {
        const isStillOnline = Array.from(this.connectedUsers.values()).includes(userId);
        if (!isStillOnline) {
          try {
            await this.prisma.user.update({
              where: { id: userId },
              data: { online: false, lastSeen: new Date() },
            });
            this.server.emit('userOffline', userId);
          } catch (error) {
          }
        }
      }, 2000);
    }
  }

  @SubscribeMessage('joinChat')
  handleJoinChat(
    @MessageBody() chatId: string,
    @ConnectedSocket() client: Socket,
  ) {
    client.join(chatId);

    return {
      event: 'joinedChat',
      data: chatId,
    };
  }
}

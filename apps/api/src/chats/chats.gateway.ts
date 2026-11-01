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
import { SocketAuthService } from 'src/auth/socket-auth.service';
import type { SocketWithUser } from 'src/auth/auth.types';
import { ChatsService } from './chats.service';
import { RealtimeService } from 'src/realtime/realtime.service';
import { UserPresenceService } from 'src/realtime/user-presence.service';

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

  constructor(
    private readonly socketAuthService: SocketAuthService,
    private readonly chatsService: ChatsService,
    private readonly realtimeService: RealtimeService,
    private readonly userPresenceService: UserPresenceService,
  ) {}

  afterInit(server: Server) {
    this.realtimeService.registerServer(server);
    this.socketAuthService.protectServer(server);
  }

  async handleConnection(client: SocketWithUser) {
    try {
      const user = await this.socketAuthService.authenticate(client);
      await client.join(user.id);
      await this.userPresenceService.registerConnection(user.id, client.id);
    } catch (error) {
      // Невалідний токен відсікає handshake-middleware; сюди доходять збої join / presence.
      this.logger.error(
        `Failed to set up socket connection ${client.id}`,
        error instanceof Error ? error.stack : undefined,
      );
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: SocketWithUser) {
    const userId = client.data.user?.id;
    if (!userId) {
      return;
    }

    this.userPresenceService.scheduleDisconnect(userId, client.id);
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
}

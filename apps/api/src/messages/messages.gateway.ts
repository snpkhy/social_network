import {
  ConnectedSocket,
  MessageBody,
  OnGatewayInit,
  WebSocketGateway,
  SubscribeMessage,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server } from 'socket.io';
import { MessagesService } from './messages.service';
import { SocketAuthService } from 'src/auth/socket-auth.service';
import type { SocketWithUser } from 'src/auth/auth.types';
import { ChatsService } from 'src/chats/chats.service';
import { RealtimeService } from 'src/realtime/realtime.service';
import {
  CHAT_REKEY_REQUIRED,
  ChatRekeyRequiredException,
} from 'src/chats/chat-rekey-required.exception';

@WebSocketGateway({
  cors: {
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
  },
})
export class MessagesGateway implements OnGatewayInit {
  private readonly logger = new Logger(MessagesGateway.name);

  constructor(
    private readonly messagesService: MessagesService,
    private readonly socketAuthService: SocketAuthService,
    private readonly chatsService: ChatsService,
    private readonly realtimeService: RealtimeService,
  ) {}

  afterInit(server: Server) {
    this.realtimeService.registerServer(server);
    this.socketAuthService.protectServer(server);
  }

  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @MessageBody()
    body: {
      chatId: string;
      text?: string;
      mediaUrl?: string;
      encryptedPayload?: string;
      encryptionIv?: string;
      encryptionVersion?: number;
      keyVersion?: number;
      replyToMessageId?: string;
      tempId?: string;
    },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    if (!body.chatId) return;
    const tempId = typeof body.tempId === 'string' ? body.tempId : undefined;

    try {
      const user = await this.socketAuthService.authenticate(client);
      const message = await this.messagesService.createMessage(
        body.chatId,
        user.id,
        {
          text: body.text,
          mediaUrl: body.mediaUrl,
          encryptedPayload: body.encryptedPayload,
          encryptionIv: body.encryptionIv,
          encryptionVersion: body.encryptionVersion,
          keyVersion: body.keyVersion,
          replyToMessageId: body.replyToMessageId,
        },
      );
      const memberIds = await this.chatsService.getChatMemberIds(body.chatId);
      this.realtimeService.emitNewMessage(body.chatId, memberIds, message);

      return message;
    } catch (error) {
      // Stale chat key is an expected state, not a server error: the client
      // re-keys and resends once.
      if (error instanceof ChatRekeyRequiredException) {
        client.emit('messageSendFailed', {
          chatId: body.chatId,
          tempId,
          code: CHAT_REKEY_REQUIRED,
        });
        return;
      }

      this.logger.error(
        'Failed to send message',
        error instanceof Error ? error.stack : undefined,
      );
      client.emit('messageSendFailed', {
        chatId: body.chatId,
        tempId,
        code: 'send_failed',
      });
    }
  }
}

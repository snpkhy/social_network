import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { MessagesService } from './messages.service';

@WebSocketGateway({
  cors: {
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
  },
})
export class MessagesGateway {
  @WebSocketServer()
  server: Server;

  constructor(private readonly messagesService: MessagesService) { }

  @SubscribeMessage('joinChat')
  handleJoinChat(
    @MessageBody() chatId: string,
    @ConnectedSocket() client: Socket,
  ) {
    if (!chatId) return;

    client.join(chatId);
    client.emit('joinedChat', { chatId, message: 'You joined the room' });
  }

  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @MessageBody()
    body: {
      chatId: string;
      senderId: string;
      text?: string;
      mediaUrl?: string;
    },
    @ConnectedSocket() client: Socket,
  ) {
    if (!body.chatId || !body.senderId) return;

    try {
      const message = await this.messagesService.createMessage(
        body.chatId,
        body.senderId,
        body.text,
        body.mediaUrl,
      );

      this.server.to(body.chatId).emit('newMessage', message);

      return message;
    } catch (error) {
      client.emit('error', { message: 'Failed to send message' });
    }
  }
}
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

  constructor(private readonly messagesService: MessagesService) {}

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
    const message = await this.messagesService.createMessage(body.chatId, body.senderId, body.text, body.mediaUrl);

    this.server.to(body.chatId).emit('newMessage', message);

    return message;
  }
}

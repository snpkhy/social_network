import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { MessagesService } from './messages.service';
import { PrismaService } from 'prisma/prisma.service';

@WebSocketGateway({
  cors: {
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
  },
})
export class MessagesGateway {
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly messagesService: MessagesService,
    private readonly prisma: PrismaService,
  ) { }

  @SubscribeMessage('joinChat')
  handleJoinChat(
    @MessageBody() chatId: string,
    @ConnectedSocket() client: Socket,
  ) {
    if (!chatId) return;

    void client.join(chatId);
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

      // Emit to the specific chat room for users actively looking at it
      this.server.to(body.chatId).emit('newMessage', message);

      // Also emit to all chat members' personal rooms so they get it if they haven't joined the chat room
      const chat = await this.prisma.chat.findUnique({
        where: { id: body.chatId },
        include: { members: true },
      });

      if (chat && chat.members) {
        chat.members.forEach((member) => {
          this.server.to(member.userId).emit('newMessage', message);
        });
      }

      return message;
    } catch (error) {
      console.error(error);
      client.emit('error', { message: 'Failed to send message' });
    }
  }
}
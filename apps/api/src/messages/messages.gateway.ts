import {
    WebSocketGateway,
    WebSocketServer,
    SubscribeMessage,
    MessageBody,
    ConnectedSocket,
  } from '@nestjs/websockets';
  import { Server, Socket } from 'socket.io';
import { Message, User } from 'src/generated/prisma/client';
  
  @WebSocketGateway({
    cors: {
      origin: process.env.CLIENT_URL || '*',
      credentials: true,
    },
  })
  export class MessagesGateway {
    @WebSocketServer()
    server: Server;
  
    @SubscribeMessage('newMessage')
    handleNewMessage(
      @MessageBody() message: Message & { sender: User },
      @ConnectedSocket() client: Socket,
    ) {
        client.join(message.chatId);
        this.server.to(message.chatId).emit('newMessage', message);
    }
  }
  
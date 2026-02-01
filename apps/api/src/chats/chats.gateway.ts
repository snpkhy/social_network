import {
    WebSocketGateway,
    WebSocketServer,
    SubscribeMessage,
    MessageBody,
    ConnectedSocket,
  } from '@nestjs/websockets';
  import { Server, Socket } from 'socket.io';
  
  @WebSocketGateway({
    cors: {
      origin: process.env.CLIENT_URL || '*',
      credentials: true,
    },
  })
  export class ChatsGateway {
    @WebSocketServer()
    server: Server;
  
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
  
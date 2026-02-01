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
  export class MessagesGateway {
    @WebSocketServer()
    server: Server;

    @SubscribeMessage('joinChat')
    handleJoinChat(
      @MessageBody() chatId: string,
      @ConnectedSocket() client: Socket,
    ) {
      if (!chatId) return;
      
      client.join(chatId);
      console.log(`Client ${client.id} joined chat: ${chatId}`);
    
      client.emit('joinedChat', { chatId, message: 'You joined the room' });
    }
  
    @SubscribeMessage('sendMessage')
    handleSendMessage(
      @MessageBody()
      body: {
        chatId: string;
        senderId: string;
        text?: string;
        mediaUrl?: string;
      },
      @ConnectedSocket() client: Socket,
    ) {
      console.log('Backend received:', body);

      const tempMessage = {
        id: 'temp-id-' + Date.now(),
        chatId: body.chatId,
        senderId: body.senderId,
        text: body.text,
        mediaUrl: body.mediaUrl,
        createdAt: new Date(),
      };
  
      this.server.to(body.chatId).emit('newMessage', tempMessage.text);
  
      return tempMessage;
    }
  }
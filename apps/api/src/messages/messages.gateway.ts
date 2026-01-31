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
      origin: '*', // Дозволяємо всім (для тестів через ngrok це важливо)
      credentials: true,
    },
  })
  export class MessagesGateway {
    @WebSocketServer()
    server: Server;
  
    constructor(private readonly messagesService: MessagesService) {}
  
    // --- ДОДАЙТЕ ЦЕЙ МЕТОД ---
    @SubscribeMessage('joinChat')
    handleJoinChat(
      @MessageBody() chatId: string,
      @ConnectedSocket() client: Socket,
    ) {
      // Найважливіший момент: додаємо клієнта в "кімнату" Socket.IO
      client.join(chatId);
      console.log(`Client ${client.id} joined room: ${chatId}`);
      
      // Можна сповістити клієнта, що він успішно приєднався
      client.emit('joinedChat', { chatId, status: 'success' });
    }
    // -------------------------
  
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
      // Зберігаємо в БД
      const message = await this.messagesService.createMessage(
        body.chatId,
        body.senderId,
        body.text,
        body.mediaUrl,
      );
  
      // Відправляємо повідомлення ВСІМ у цій кімнаті (включаючи відправника)
      this.server.to(body.chatId).emit('newMessage', message);
  
      return message;
    }
  }
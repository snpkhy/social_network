import {
    WebSocketGateway,
    WebSocketServer,
    SubscribeMessage,
    MessageBody,
    ConnectedSocket,
  } from '@nestjs/websockets';
  import { Server, Socket } from 'socket.io';
  // import { MessagesService } from './messages.service'; // Можна поки закоментувати
  
  @WebSocketGateway({
    cors: {
      origin: '*', // Дозволяємо всім
      credentials: true,
    },
  })
  export class MessagesGateway {
    @WebSocketServer()
    server: Server;
  
    // constructor(private readonly messagesService: MessagesService) {} // Тимчасово не використовуємо сервіс
  
    // 1. ОБОВ'ЯЗКОВО: Метод щоб клієнт зайшов у кімнату
    @SubscribeMessage('joinChat')
    handleJoinChat(
      @MessageBody() chatId: string,
      @ConnectedSocket() client: Socket,
    ) {
      if (!chatId) return; // Перевірка на пустий ID
      
      client.join(chatId);
      console.log(`Client ${client.id} joined chat: ${chatId}`);
      
      // Сповіщаємо клієнта, що він успішно приєднався
      client.emit('joinedChat', { chatId, message: 'You joined the room' });
    }
  
    // 2. Метод відправки (БЕЗ БАЗИ ДАНИХ)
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
  
      // Створюємо "фейкове" повідомлення прямо тут
      const tempMessage = {
        id: 'temp-id-' + Date.now(), // Генеруємо випадковий ID
        chatId: body.chatId,
        senderId: body.senderId,
        text: body.text,
        mediaUrl: body.mediaUrl,
        createdAt: new Date(),
      };
  
      // Відправляємо повідомлення ВСІМ у цій кімнаті (chatId)
      // to(body.chatId) працює тільки якщо клієнти викликали 'joinChat' раніше
      this.server.to(body.chatId).emit('newMessage', tempMessage);
  
      return tempMessage;
    }
  }
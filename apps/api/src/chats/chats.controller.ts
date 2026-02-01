import { Controller, Get, Post, Body } from '@nestjs/common';
import { ChatsService } from './chats.service';

@Controller('chats')
export class ChatsController {
  constructor(private chatsService: ChatsService) {}

  @Get()
  getMyChats() {
    const userId = 'mock-user-id'; // потім з JWT
    return this.chatsService.getUserChats(userId);
  }

  @Post('direct')
  createDirectChat(@Body('userId') otherUserId: string) {
    const myId = 'mock-user-id';
    return this.chatsService.getOrCreateDirectChat(myId, otherUserId);
  }
}
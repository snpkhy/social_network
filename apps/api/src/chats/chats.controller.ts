import { Controller, Get, Post, Body, UseGuards, Request } from '@nestjs/common';
import { ChatsService } from './chats.service';
import { JwtAuthGuard } from 'src/auth/auth.guard';

@Controller('chats')
@UseGuards(JwtAuthGuard)
export class ChatsController {
  constructor(private chatsService: ChatsService) { }

  @Get('unread-count')
  async getUnreadCount(@Request() req: any) {
    const total = await this.chatsService.getTotalUnreadCount(req.user.id);
    return { total };
  }

  @Get()
  getMyChats(@Request() req: any) {
    return this.chatsService.getUserChats(req.user.id);
  }

  @Post('direct')
  createDirectChat(@Request() req: any, @Body('userId') otherUserId: string) {
    return this.chatsService.getOrCreateDirectChat(req.user.id, otherUserId);
  }
}
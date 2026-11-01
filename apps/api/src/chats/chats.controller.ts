import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ChatsService } from './chats.service';
import { JwtAuthGuard } from 'src/auth/auth.guard';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/auth.types';
import { CreateDirectChatDto } from './dto/create-direct-chat.dto';
import { SyncChatEncryptionDto } from './dto/sync-chat-encryption.dto';
import { RealtimeService } from 'src/realtime/realtime.service';

@Controller('chats')
@UseGuards(JwtAuthGuard)
export class ChatsController {
  constructor(
    private readonly chatsService: ChatsService,
    private readonly realtimeService: RealtimeService,
  ) {}

  @Get('unread-count')
  async getUnreadCount(@CurrentUser() user: AuthenticatedUser) {
    const total = await this.chatsService.getTotalUnreadCount(user.id);
    return { total };
  }

  @Get()
  getMyChats(@CurrentUser() user: AuthenticatedUser) {
    return this.chatsService.getUserChats(user.id);
  }

  @Get(':chatId')
  getChat(
    @Param('chatId') chatId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.chatsService.getChatById(chatId, user.id);
  }

  @Get(':chatId/key-envelopes')
  getMyChatKeyEnvelopes(
    @Param('chatId') chatId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.chatsService.getMyChatKeyEnvelopes(chatId, user.id);
  }

  @Post(':chatId/read')
  markAsRead(
    @Param('chatId') chatId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.chatsService.markAsRead(chatId, user.id);
  }

  @Post('direct')
  async createDirectChat(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateDirectChatDto,
  ) {
    const result = await this.chatsService.getOrCreateDirectChat(
      user.id,
      dto.userId,
    );

    if (result.created) {
      this.realtimeService.emitNewChat([user.id, dto.userId], result.chat);
    }

    return result.chat;
  }

  @Post(':chatId/encryption/sync')
  async syncChatEncryption(
    @Param('chatId') chatId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SyncChatEncryptionDto,
  ) {
    return this.chatsService.syncChatEncryption(chatId, user.id, dto);
  }
}

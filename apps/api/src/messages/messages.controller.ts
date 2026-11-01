import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { GetMessagesQueryDto } from './dto/get-messages-query.dto';
import { MessagesService } from './messages.service';
import { PinnedMessagesService } from './pinned-messages.service';
import { JwtAuthGuard } from 'src/auth/auth.guard';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/auth.types';
import { RealtimeService } from 'src/realtime/realtime.service';
import { ChatsService } from 'src/chats/chats.service';

@Controller('messages')
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(
    private readonly messagesService: MessagesService,
    private readonly pinnedMessagesService: PinnedMessagesService,
    private readonly realtimeService: RealtimeService,
    private readonly chatsService: ChatsService,
  ) {}

  @Patch('bulk/edit')
  async editMessagesBulk(
    @Body('items')
    items: Array<{
      messageId: string;
      encryptedPayload?: string;
      encryptionIv?: string;
      encryptionVersion?: number;
      keyVersion?: number;
    }>,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const updatedMessages = await this.messagesService.editMessagesBulk(
      user.id,
      items ?? [],
    );

    await this.emitUpdatedMessages(updatedMessages);

    return {
      messages: updatedMessages,
    };
  }

  @Delete('bulk')
  async deleteMessagesBulk(
    @Body('messageIds') messageIds: string[],
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const updatedMessages = await this.messagesService.deleteMessagesBulk(
      user.id,
      messageIds ?? [],
    );

    await this.emitUpdatedMessages(updatedMessages);

    return {
      messages: updatedMessages,
    };
  }

  @Get(':chatId')
  async getMessages(
    @Param('chatId') chatId: string,
    @Query() query: GetMessagesQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.messagesService.getMessages(chatId, user.id, query);
  }

  @Patch(':messageId')
  async editMessage(
    @Param('messageId') messageId: string,
    @Body()
    body: {
      encryptedPayload?: string;
      encryptionIv?: string;
      encryptionVersion?: number;
      keyVersion?: number;
    },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const message = await this.messagesService.editMessage(
      messageId,
      user.id,
      body,
    );
    const memberIds = await this.chatsService.getChatMemberIds(message.chatId);
    this.realtimeService.emitMessageUpdated(message.chatId, memberIds, message);
    return message;
  }

  @Delete(':messageId/for-everyone')
  async deleteMessageForEveryone(
    @Param('messageId') messageId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const message = await this.messagesService.deleteMessageForEveryone(
      messageId,
      user.id,
    );
    if (!message) {
      return null;
    }

    const memberIds = await this.chatsService.getChatMemberIds(message.chatId);
    this.realtimeService.emitMessageUpdated(message.chatId, memberIds, message);

    return message;
  }

  @Delete(':messageId')
  async deleteMessage(
    @Param('messageId') messageId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const message = await this.messagesService.deleteMessage(
      messageId,
      user.id,
    );
    if (!message) {
      return null;
    }

    const memberIds = await this.chatsService.getChatMemberIds(message.chatId);
    this.realtimeService.emitMessageUpdated(message.chatId, memberIds, message);

    return message;
  }

  @Post(':messageId/reactions')
  async toggleReaction(
    @Param('messageId') messageId: string,
    @Body('emoji') emoji: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const payload = await this.messagesService.toggleReaction(
      messageId,
      user.id,
      emoji,
    );
    const memberIds = await this.chatsService.getChatMemberIds(payload.chatId);
    this.realtimeService.emitMessageReactionsUpdated(
      payload.chatId,
      memberIds,
      payload,
    );
    return payload;
  }

  private async emitUpdatedMessages(messages: Array<{ chatId: string }>) {
    const memberIdsByChatId = new Map<string, string[]>();

    for (const message of messages) {
      if (!memberIdsByChatId.has(message.chatId)) {
        const memberIds = await this.chatsService.getChatMemberIds(
          message.chatId,
        );
        memberIdsByChatId.set(message.chatId, memberIds);
      }

      this.realtimeService.emitMessageUpdated(
        message.chatId,
        memberIdsByChatId.get(message.chatId) ?? [],
        message,
      );
    }
  }

  @Get(':chatId/pinned')
  async getPinnedMessages(
    @Param('chatId') chatId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.pinnedMessagesService.getPinnedMessages(chatId, user.id);
  }

  @Post(':chatId/pin')
  async pinMessage(
    @Param('chatId') chatId: string,
    @Body()
    body: { messageId: string; keepPrevious?: boolean; forEveryone?: boolean },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const forEveryone = body.forEveryone ?? true;
    const callerPinnedMessages = await this.pinnedMessagesService.pinMessage(
      chatId,
      body.messageId,
      user.id,
      body.keepPrevious ?? false,
      forEveryone,
    );

    if (!forEveryone) {
      this.realtimeService.emitPinnedMessagesUpdatedForUser(
        user.id,
        chatId,
        callerPinnedMessages,
      );
      return callerPinnedMessages;
    }

    const memberIds = await this.chatsService.getChatMemberIds(chatId);
    const otherMemberIds = memberIds.filter((id) => id !== user.id);
    const pinnedByUser =
      await this.pinnedMessagesService.getPinnedMessagesForUsers(
        chatId,
        otherMemberIds,
      );

    for (const memberId of memberIds) {
      this.realtimeService.emitPinnedMessagesUpdatedForUser(
        memberId,
        chatId,
        memberId === user.id
          ? callerPinnedMessages
          : (pinnedByUser.get(memberId) ?? []),
      );
    }

    return callerPinnedMessages;
  }

  @Delete(':chatId/pin/:messageId')
  async unpinMessage(
    @Param('chatId') chatId: string,
    @Param('messageId') messageId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const callerPinnedMessages = await this.pinnedMessagesService.unpinMessage(
      chatId,
      messageId,
      user.id,
    );

    const memberIds = await this.chatsService.getChatMemberIds(chatId);
    const otherMemberIds = memberIds.filter((id) => id !== user.id);
    const pinnedByUser =
      await this.pinnedMessagesService.getPinnedMessagesForUsers(
        chatId,
        otherMemberIds,
      );

    for (const memberId of memberIds) {
      this.realtimeService.emitPinnedMessagesUpdatedForUser(
        memberId,
        chatId,
        memberId === user.id
          ? callerPinnedMessages
          : (pinnedByUser.get(memberId) ?? []),
      );
    }

    return callerPinnedMessages;
  }
}

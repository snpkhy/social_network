import {
  Controller,
  Post,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MediaMessagesService } from './media-messages.service';
import { JwtAuthGuard } from 'src/auth/auth.guard';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/auth.types';
import type { MemoryUploadedFile } from '../users/uploaded-file.type';
import { RealtimeService } from 'src/realtime/realtime.service';
import { ChatsService } from 'src/chats/chats.service';

/**
 * Maximum allowed upload size for media files (50 MB).
 * Centralised here so it can be adjusted without changing controller logic (OCP).
 */
const MEDIA_MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;

@Controller('media-messages')
@UseGuards(JwtAuthGuard)
export class MediaMessagesController {
  constructor(
    private readonly mediaMessagesService: MediaMessagesService,
    private readonly realtimeService: RealtimeService,
    private readonly chatsService: ChatsService,
  ) {}

  @Post(':chatId')
  @UseInterceptors(FileInterceptor('file'))
  async uploadMediaMessage(
    @Param('chatId') chatId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body('tempId') tempId: string,
    @Body('text') text: string | undefined,
    @Body('replyToMessageId') replyToMessageId: string | undefined,
    @UploadedFile(
      new ParseFilePipe({
        fileIsRequired: true,
        validators: [
          new MaxFileSizeValidator({ maxSize: MEDIA_MAX_FILE_SIZE_BYTES }),
        ],
      }),
    )
    file: MemoryUploadedFile,
  ) {
    const originalName = file.originalname ?? 'file';

    const message = await this.mediaMessagesService.createMediaMessage(
      chatId,
      user.id,
      file,
      originalName,
      text || undefined,
      replyToMessageId || undefined,
    );

    const messagePayload = {
      ...message,
      ...(tempId ? { tempId } : {}),
    };

    const memberIds = await this.chatsService.getChatMemberIds(chatId);
    this.realtimeService.emitNewMessage(chatId, memberIds, messagePayload);

    return messagePayload;
  }
}

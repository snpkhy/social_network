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
  ParseIntPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { VideoMessagesService } from './video-messages.service';
import { JwtAuthGuard } from 'src/auth/auth.guard';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/auth.types';
import type { MemoryUploadedFile } from '../users/uploaded-file.type';
import { RealtimeService } from 'src/realtime/realtime.service';
import { ChatsService } from 'src/chats/chats.service';

@Controller('video-messages')
@UseGuards(JwtAuthGuard)
export class VideoMessagesController {
  constructor(
    private readonly videoMessagesService: VideoMessagesService,
    private readonly realtimeService: RealtimeService,
    private readonly chatsService: ChatsService,
  ) {}

  @Post(':chatId')
  @UseInterceptors(FileInterceptor('file'))
  async uploadVideoMessage(
    @Param('chatId') chatId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body('durationMs', ParseIntPipe) durationMs: number,
    @Body('tempId') tempId: string,
    @UploadedFile(
      new ParseFilePipe({
        fileIsRequired: true,
        validators: [
          new MaxFileSizeValidator({ maxSize: 30 * 1024 * 1024 }), // 30MB cap (60s round video)
        ],
      }),
    )
    file: MemoryUploadedFile,
    @Body('encryptionIv') encryptionIv?: string,
    @Body('encryptionVersion') encryptionVersionStr?: string,
    @Body('keyVersion') keyVersionStr?: string,
  ) {
    const encryptionVersion = encryptionVersionStr
      ? parseInt(encryptionVersionStr, 10)
      : undefined;
    const keyVersion = keyVersionStr ? parseInt(keyVersionStr, 10) : undefined;

    const message = await this.videoMessagesService.createVideoMessage(
      chatId,
      user.id,
      file,
      durationMs,
      encryptionIv,
      encryptionVersion,
      keyVersion,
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

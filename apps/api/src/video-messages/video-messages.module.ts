import { Module } from '@nestjs/common';
import { VideoMessagesController } from './video-messages.controller';
import { VideoMessagesService } from './video-messages.service';
import { VideoStorageService } from './video-storage.service';
import { PrismaModule } from 'src/prisma/prisma.module';
import { ChatsModule } from 'src/chats/chats.module';
import { RealtimeModule } from 'src/realtime/realtime.module';

@Module({
  imports: [PrismaModule, ChatsModule, RealtimeModule],
  controllers: [VideoMessagesController],
  providers: [VideoMessagesService, VideoStorageService],
  exports: [VideoMessagesService],
})
export class VideoMessagesModule {}

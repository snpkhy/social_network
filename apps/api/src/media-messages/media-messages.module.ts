import { Module } from '@nestjs/common';
import { MediaMessagesController } from './media-messages.controller';
import { MediaMessagesService } from './media-messages.service';
import { MediaStorageService } from './media-storage.service';
import { PrismaModule } from 'src/prisma/prisma.module';
import { ChatsModule } from 'src/chats/chats.module';
import { RealtimeModule } from 'src/realtime/realtime.module';

@Module({
  imports: [PrismaModule, ChatsModule, RealtimeModule],
  controllers: [MediaMessagesController],
  providers: [MediaMessagesService, MediaStorageService],
  exports: [MediaMessagesService],
})
export class MediaMessagesModule {}

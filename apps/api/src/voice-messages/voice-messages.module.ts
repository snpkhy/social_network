import { Module } from '@nestjs/common';
import { VoiceMessagesController } from './voice-messages.controller';
import { VoiceMessagesService } from './voice-messages.service';
import { VoiceStorageService } from './voice-storage.service';
import { PrismaModule } from 'src/prisma/prisma.module';
import { ChatsModule } from 'src/chats/chats.module';
import { RealtimeModule } from 'src/realtime/realtime.module';

@Module({
  imports: [PrismaModule, ChatsModule, RealtimeModule],
  controllers: [VoiceMessagesController],
  providers: [VoiceMessagesService, VoiceStorageService],
  exports: [VoiceMessagesService],
})
export class VoiceMessagesModule {}

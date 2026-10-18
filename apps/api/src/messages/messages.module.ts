import { Module } from '@nestjs/common';
import { MessagesController } from './messages.controller';
import { MessagesService } from './messages.service';
import { PinnedMessagesService } from './pinned-messages.service';
import { MessagesGateway } from './messages.gateway';
import { PrismaModule } from 'src/prisma/prisma.module';
import { AuthModule } from 'src/auth/auth.module';
import { ChatsModule } from 'src/chats/chats.module';
import { RealtimeModule } from 'src/realtime/realtime.module';

@Module({
  imports: [PrismaModule, AuthModule, ChatsModule, RealtimeModule],
  controllers: [MessagesController],
  providers: [MessagesService, PinnedMessagesService, MessagesGateway],
  exports: [MessagesService, PinnedMessagesService],
})
export class MessagesModule {}

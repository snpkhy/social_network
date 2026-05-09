import { Module } from '@nestjs/common';
import { CallsGateway } from './calls.gateway';
import { CallsService } from './calls.service';
import { AuthModule } from 'src/auth/auth.module';
import { ChatsModule } from 'src/chats/chats.module';
import { RealtimeModule } from 'src/realtime/realtime.module';

@Module({
  imports: [AuthModule, ChatsModule, RealtimeModule],
  providers: [CallsGateway, CallsService],
})
export class CallsModule {}

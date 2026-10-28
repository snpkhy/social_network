import { Module } from '@nestjs/common';
import { RealtimeService } from './realtime.service';
import { UserPresenceService } from './user-presence.service';
import { PrismaModule } from 'src/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  providers: [RealtimeService, UserPresenceService],
  exports: [RealtimeService, UserPresenceService],
})
export class RealtimeModule {}

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { ChatsModule } from './chats/chats.module';
import { MessagesModule } from './messages/messages.module';
import { VoiceMessagesModule } from './voice-messages/voice-messages.module';
import { VideoMessagesModule } from './video-messages/video-messages.module';
import { CallsModule } from './calls/calls.module';
import { MediaMessagesModule } from './media-messages/media-messages.module';
import { LocationModule } from './location/location.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', 'apps/api/.env'],
    }),

    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const isProduction =
          configService.get<string>('NODE_ENV') === 'production';

        return [
          {
            name: 'auth',
            ttl: isProduction ? 15 * 60 * 1000 : 5 * 60 * 1000,
            limit: isProduction ? 5 : 20,
          },
        ];
      },
    }),

    UsersModule,
    AuthModule,
    ChatsModule,
    MessagesModule,
    VoiceMessagesModule,
    VideoMessagesModule,
    CallsModule,
    MediaMessagesModule,
    LocationModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

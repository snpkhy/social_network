import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtModule } from '@nestjs/jwt';
import { JwtStrategy } from './jwt.strategy';
import { JwtAuthGuard } from './auth.guard';
import { RateLimitGuard } from './rate-limit.guard';
import { UsersModule } from '../users/users.module';
import { TwilioVerifyService } from './twilio-verify.service';
import { AuthConfigService } from './auth-config.service';
import { AuthTokensService } from './auth-tokens.service';
import { SocketAuthService } from './socket-auth.service';

@Module({
  imports: [
    ConfigModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: '15m' },
      }),
    }),
    UsersModule,
  ],
  providers: [
    AuthConfigService,
    AuthService,
    AuthTokensService,
    SocketAuthService,
    JwtStrategy,
    JwtAuthGuard,
    RateLimitGuard,
    TwilioVerifyService,
  ],
  controllers: [AuthController],
  exports: [JwtAuthGuard, SocketAuthService, AuthTokensService],
})
export class AuthModule {}

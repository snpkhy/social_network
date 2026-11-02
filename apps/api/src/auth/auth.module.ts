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
import { RealtimeModule } from '../realtime/realtime.module';
import { AuthConfigService } from './auth-config.service';
import { AuthTokensService } from './auth-tokens.service';
import { SocketAuthService } from './socket-auth.service';
import { AuthCookieService } from './auth-cookie.service';
import { SessionsService } from './sessions.service';
import { SessionsController } from './sessions.controller';
import { phoneVerificationProvider } from './phone-verification.provider';
import { PhoneVerificationTokensService } from './phone-verification-tokens.service';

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
    RealtimeModule,
  ],
  providers: [
    AuthConfigService,
    AuthService,
    AuthCookieService,
    AuthTokensService,
    SessionsService,
    SocketAuthService,
    JwtStrategy,
    JwtAuthGuard,
    RateLimitGuard,
    PhoneVerificationTokensService,
    phoneVerificationProvider,
  ],
  controllers: [AuthController, SessionsController],
  exports: [JwtAuthGuard, SocketAuthService, AuthTokensService],
})
export class AuthModule {}

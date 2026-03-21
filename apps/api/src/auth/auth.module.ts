import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtModule } from '@nestjs/jwt';
import { JwtStrategy } from './jwt.strategy';
import { JwtAuthGuard } from './auth.guard';
import { RateLimitGuard } from './rate-limit.guard';
import { UsersModule } from '../users/users.module';
import { TwilioVerifyService } from './twilio-verify.service';

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';
 
@Module({
  imports: [
    JwtModule.register({
      secret: JWT_SECRET,
      signOptions: { expiresIn: '15m' },
    }),
    UsersModule,
  ],
  providers: [
    AuthService, 
    JwtStrategy, 
    JwtAuthGuard, 
    RateLimitGuard,
    TwilioVerifyService,
    {
      provide: 'JWT_SECRET',
      useValue: JWT_SECRET,
    }
  ],
  controllers: [AuthController],
  exports: [JwtAuthGuard]
})
export class AuthModule {}

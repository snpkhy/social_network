import { createHmac } from 'node:crypto';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AuthConfigService implements OnModuleInit {
  readonly accessTokenTtl = '15m';
  readonly refreshTokenTtl = '7d';
  readonly refreshTokenTtlMs = 7 * 24 * 60 * 60 * 1000;
  readonly phoneVerificationTokenTtl = '10m';

  constructor(private readonly configService: ConfigService) {}

  // API не стартує без окремого JWT_REFRESH_SECRET: зі спільним секретом
  // access token можна було б підписати й пред'явити як refresh token.
  onModuleInit(): void {
    if (this.refreshTokenSecret === this.accessTokenSecret) {
      throw new Error('JWT_REFRESH_SECRET must differ from JWT_SECRET');
    }
  }

  get accessTokenSecret(): string {
    return this.configService.getOrThrow<string>('JWT_SECRET');
  }

  get refreshTokenSecret(): string {
    return this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');
  }

  // Окремий ключ для токенів phone-verify, виведений з JWT_SECRET: такий токен не можна
  // пред'явити як access token, і навпаки, без ще однієї змінної оточення.
  get phoneVerificationTokenSecret(): string {
    return createHmac('sha256', this.accessTokenSecret)
      .update('phone-verification-token/v1')
      .digest('hex');
  }

  get isProduction(): boolean {
    return this.configService.get<string>('NODE_ENV') === 'production';
  }
}

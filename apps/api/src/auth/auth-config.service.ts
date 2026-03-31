import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AuthConfigService {
  readonly accessTokenTtl = '15m';
  readonly refreshTokenTtl = '7d';

  constructor(private readonly configService: ConfigService) {}

  get accessTokenSecret(): string {
    return this.configService.getOrThrow<string>('JWT_SECRET');
  }

  get refreshTokenSecret(): string {
    return (
      this.configService.get<string>('JWT_REFRESH_SECRET') ??
      this.accessTokenSecret
    );
  }

  get isProduction(): boolean {
    return this.configService.get<string>('NODE_ENV') === 'production';
  }
}

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthConfigService } from './auth-config.service';
import type { AuthenticatedUser, AuthTokenPayload } from './auth.types';

@Injectable()
export class AuthTokensService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly authConfig: AuthConfigService,
  ) {}

  async issueTokens(user: { id: string; phone: string }) {
    const payload = this.toPayload(user);

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.authConfig.accessTokenSecret,
        expiresIn: this.authConfig.accessTokenTtl,
      }),
      this.jwtService.signAsync(payload, {
        secret: this.authConfig.refreshTokenSecret,
        expiresIn: this.authConfig.refreshTokenTtl,
      }),
    ]);

    // exp береться з самого токена, щоб клієнт оновлював його за тим самим часом, що й сервер.
    const { exp } = this.jwtService.decode<{ exp: number }>(accessToken);
    const accessTokenExpiresAt = new Date(exp * 1000).toISOString();

    return { accessToken, refreshToken, accessTokenExpiresAt };
  }

  async verifyAccessToken(token: string): Promise<AuthTokenPayload> {
    return this.jwtService.verifyAsync<AuthTokenPayload>(token, {
      secret: this.authConfig.accessTokenSecret,
    });
  }

  async verifyRefreshToken(token: string): Promise<AuthTokenPayload> {
    return this.jwtService.verifyAsync<AuthTokenPayload>(token, {
      secret: this.authConfig.refreshTokenSecret,
    });
  }

  toUser(payload: AuthTokenPayload): AuthenticatedUser {
    if (!payload.sub || !payload.phone) {
      throw new UnauthorizedException('Invalid token payload');
    }

    return {
      id: payload.sub,
      phone: payload.phone,
    };
  }

  private toPayload(user: { id: string; phone: string }): AuthTokenPayload {
    return {
      sub: user.id,
      phone: user.phone,
    };
  }
}

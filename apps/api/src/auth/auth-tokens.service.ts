import { createHash, randomUUID } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthConfigService } from './auth-config.service';
import type {
  AccessTokenPayload,
  AuthenticatedUser,
  LegacyRefreshTokenPayload,
  RefreshTokenPayload,
} from './auth.types';

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

// Старі access і refresh токени мали однаковий payload { sub, phone }. Legacy refresh
// token відрізняємо за терміном життя (7 днів проти 15 хв), а не лише за секретом.
const LEGACY_REFRESH_MIN_LIFETIME_SECONDS = 24 * 60 * 60;

@Injectable()
export class AuthTokensService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly authConfig: AuthConfigService,
  ) {}

  async issueTokens(user: { id: string; phone: string }, sessionId: string) {
    const accessPayload: AccessTokenPayload = {
      sub: user.id,
      phone: user.phone,
      sid: sessionId,
      typ: 'access',
    };
    // jti робить кожен refresh token унікальним, навіть якщо два видано в ту саму секунду.
    const refreshPayload: RefreshTokenPayload = {
      sub: user.id,
      phone: user.phone,
      sid: sessionId,
      typ: 'refresh',
      jti: randomUUID(),
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: this.authConfig.accessTokenSecret,
        expiresIn: this.authConfig.accessTokenTtl,
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: this.authConfig.refreshTokenSecret,
        expiresIn: this.authConfig.refreshTokenTtl,
      }),
    ]);

    // exp береться з самого токена, щоб клієнт оновлював його за тим самим часом, що й сервер.
    const { exp } = this.jwtService.decode<{ exp: number }>(accessToken);
    const accessTokenExpiresAt = new Date(exp * 1000).toISOString();

    return { accessToken, refreshToken, accessTokenExpiresAt };
  }

  async verifyAccessToken(token: string): Promise<AccessTokenPayload> {
    const payload = await this.jwtService.verifyAsync<Record<string, unknown>>(
      token,
      { secret: this.authConfig.accessTokenSecret },
    );
    return this.toAccessPayload(payload);
  }

  // Повертає sid = null для refresh token, виданого до появи сесій (без typ і sid).
  // ignoreExpiration потрібен лише logout: прострочений токен усе одно може відкликати сесію.
  async verifyRefreshToken(
    token: string,
    options: { ignoreExpiration?: boolean } = {},
  ): Promise<RefreshTokenPayload | LegacyRefreshTokenPayload> {
    const payload = await this.jwtService.verifyAsync<Record<string, unknown>>(
      token,
      {
        secret: this.authConfig.refreshTokenSecret,
        ignoreExpiration: options.ignoreExpiration ?? false,
      },
    );

    if (!isNonEmptyString(payload.sub) || !isNonEmptyString(payload.phone)) {
      throw new UnauthorizedException('Invalid token payload');
    }

    if (payload.typ === undefined && payload.sid === undefined) {
      const lifetime = Number(payload.exp) - Number(payload.iat);
      if (!(lifetime > LEGACY_REFRESH_MIN_LIFETIME_SECONDS)) {
        throw new UnauthorizedException('Invalid token type');
      }
      return { sub: payload.sub, phone: payload.phone, sid: null };
    }

    if (
      payload.typ !== 'refresh' ||
      !isNonEmptyString(payload.sid) ||
      !isNonEmptyString(payload.jti)
    ) {
      throw new UnauthorizedException('Invalid token type');
    }

    return {
      sub: payload.sub,
      phone: payload.phone,
      sid: payload.sid,
      typ: 'refresh',
      jti: payload.jti,
    };
  }

  // Викликається і для REST (JwtStrategy, де підпис уже перевірив passport), і для сокетів.
  toUser(payload: unknown): AuthenticatedUser {
    const { sub, phone, sid } = this.toAccessPayload(payload);
    return { id: sub, phone, sessionId: sid };
  }

  // У БД зберігається лише хеш refresh token, не сам токен.
  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private toAccessPayload(payload: unknown): AccessTokenPayload {
    const claims = (payload ?? {}) as Record<string, unknown>;

    if (!isNonEmptyString(claims.sub) || !isNonEmptyString(claims.phone)) {
      throw new UnauthorizedException('Invalid token payload');
    }

    if (claims.typ !== 'access' || !isNonEmptyString(claims.sid)) {
      throw new UnauthorizedException('Invalid token type');
    }

    return {
      sub: claims.sub,
      phone: claims.phone,
      sid: claims.sid,
      typ: 'access',
    };
  }
}

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthTokensService } from './auth-tokens.service';
import type { AuthenticatedUser, SocketWithUser } from './auth.types';

@Injectable()
export class SocketAuthService {
  constructor(private readonly authTokensService: AuthTokensService) {}

  async authenticate(client: SocketWithUser): Promise<AuthenticatedUser> {
    if (client.data.user) {
      return client.data.user;
    }

    const token = this.extractToken(client);
    if (!token) {
      throw new UnauthorizedException('Missing auth token');
    }

    const payload = await this.authTokensService.verifyAccessToken(token);
    const user = this.authTokensService.toUser(payload);
    client.data.user = user;

    return user;
  }

  // Явний токен (handshake.auth, потім Authorization) має перевагу над cookie — як у JwtStrategy.
  private extractToken(client: SocketWithUser): string | null {
    const authToken: unknown = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.length > 0) {
      return authToken;
    }

    const authorization = client.handshake.headers.authorization;
    if (
      typeof authorization === 'string' &&
      authorization.startsWith('Bearer ')
    ) {
      return authorization.slice('Bearer '.length);
    }

    return this.getCookieValue(client.handshake.headers.cookie, 'auth_token');
  }

  private getCookieValue(
    cookieHeader: string | undefined,
    key: string,
  ): string | null {
    if (!cookieHeader) {
      return null;
    }

    for (const chunk of cookieHeader.split(';')) {
      const [rawName, ...rawValue] = chunk.trim().split('=');
      if (rawName === key) {
        return decodeURIComponent(rawValue.join('='));
      }
    }

    return null;
  }
}

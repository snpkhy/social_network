import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthTokensService } from './auth-tokens.service';
import { SessionsService } from './sessions.service';
import type { Server } from 'socket.io';
import type { AuthenticatedUser, SocketWithUser } from './auth.types';

@Injectable()
export class SocketAuthService {
  private readonly protectedServers = new WeakSet<Server>();

  constructor(
    private readonly authTokensService: AuthTokensService,
    private readonly sessionsService: SessionsService,
  ) {}

  // Кожен gateway викликає це в afterInit: сервер у них спільний, тож middleware
  // реєструється один раз і не зникає, якщо котрийсь gateway приберуть.
  protectServer(server: Server): void {
    if (this.protectedServers.has(server)) {
      return;
    }
    this.protectedServers.add(server);
    server.use(this.handshakeMiddleware);
  }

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
    // Access token живе до exp і після відкликання сесії; сокет відкликаної сесії
    // не має підключитися знову одразу після disconnectSession (§4.2).
    if (!(await this.sessionsService.isActive(user.sessionId, user.id))) {
      throw new UnauthorizedException('Session revoked');
    }
    client.data.user = user;

    return user;
  }

  // Middleware Socket.IO: невдалий handshake доходить до клієнта як `connect_error`
  // з `data.status = 401`, тож клієнт може оновити токен і перепідключитися (§4.1).
  readonly handshakeMiddleware = async (
    socket: SocketWithUser,
    next: (err?: Error) => void,
  ): Promise<void> => {
    try {
      await this.authenticate(socket);
    } catch {
      next(Object.assign(new Error('Unauthorized'), { data: { status: 401 } }));
      return;
    }
    next();
  };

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

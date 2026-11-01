import { UnauthorizedException } from '@nestjs/common';
import { SocketAuthService } from './socket-auth.service';
import type { AuthTokensService } from './auth-tokens.service';
import type { SocketWithUser } from './auth.types';

describe('SocketAuthService', () => {
  let verifyAccessToken: jest.Mock;
  let service: SocketAuthService;

  const socket = (handshake: {
    auth?: Record<string, unknown>;
    headers?: Record<string, string>;
  }) =>
    ({
      data: {},
      handshake: {
        auth: handshake.auth ?? {},
        headers: handshake.headers ?? {},
      },
    }) as unknown as SocketWithUser;

  beforeEach(() => {
    verifyAccessToken = jest.fn((token: string) =>
      Promise.resolve({ sub: `user-of-${token}`, phone: '+380501112233' }),
    );
    service = new SocketAuthService({
      verifyAccessToken,
      toUser: (payload: { sub: string; phone: string }) => ({
        id: payload.sub,
        phone: payload.phone,
        sessionId: 'session-1',
      }),
    } as unknown as AuthTokensService);
  });

  it('prefers handshake.auth.token over the header and the cookie', async () => {
    const user = await service.authenticate(
      socket({
        auth: { token: 'explicit' },
        headers: {
          authorization: 'Bearer header',
          cookie: 'auth_token=cookie',
        },
      }),
    );

    expect(verifyAccessToken).toHaveBeenCalledWith('explicit');
    expect(user.id).toBe('user-of-explicit');
  });

  it('prefers the Authorization header over the cookie', async () => {
    await service.authenticate(
      socket({
        headers: {
          authorization: 'Bearer header',
          cookie: 'auth_token=cookie',
        },
      }),
    );

    expect(verifyAccessToken).toHaveBeenCalledWith('header');
  });

  it('falls back to the auth_token cookie', async () => {
    await service.authenticate(
      socket({ headers: { cookie: 'theme=dark; auth_token=cookie' } }),
    );

    expect(verifyAccessToken).toHaveBeenCalledWith('cookie');
  });

  it('rejects a handshake without any token', async () => {
    await expect(service.authenticate(socket({}))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});

import { UnauthorizedException } from '@nestjs/common';
import { SocketAuthService } from './socket-auth.service';
import type { AuthTokensService } from './auth-tokens.service';
import type { SessionsService } from './sessions.service';
import type { SocketWithUser } from './auth.types';
import type { Server } from 'socket.io';

describe('SocketAuthService', () => {
  let verifyAccessToken: jest.Mock;
  let isActive: jest.Mock;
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
    isActive = jest.fn(() => Promise.resolve(true));
    service = new SocketAuthService(
      {
        verifyAccessToken,
        toUser: (payload: { sub: string; phone: string }) => ({
          id: payload.sub,
          phone: payload.phone,
          sessionId: 'session-1',
        }),
      } as unknown as AuthTokensService,
      { isActive } as unknown as SessionsService,
    );
  });

  it('rejects a token whose session was revoked', async () => {
    isActive.mockResolvedValueOnce(false);
    const client = socket({ auth: { token: 'explicit' } });

    await expect(service.authenticate(client)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(isActive).toHaveBeenCalledWith('session-1', 'user-of-explicit');
    expect(client.data.user).toBeUndefined();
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

  it('handshake middleware passes a valid token through', async () => {
    const next = jest.fn();
    const client = socket({ auth: { token: 'explicit' } });

    await service.handshakeMiddleware(client, next);

    expect(next).toHaveBeenCalledWith();
    expect(client.data.user?.id).toBe('user-of-explicit');
  });

  it('handshake middleware reports a failed handshake as a 401 connect error', async () => {
    const next = jest.fn();
    verifyAccessToken.mockRejectedValueOnce(new Error('jwt expired'));

    await service.handshakeMiddleware(
      socket({ auth: { token: 'expired' } }),
      next,
    );

    const [error] = next.mock.calls[0] as [Error & { data?: unknown }];
    expect(error.message).toBe('Unauthorized');
    expect(error.data).toEqual({ status: 401 });
  });

  it('registers the handshake middleware once per server', () => {
    const use = jest.fn();
    const server = { use } as unknown as Server;

    service.protectServer(server);
    service.protectServer(server);

    expect(use).toHaveBeenCalledTimes(1);
    expect(use).toHaveBeenCalledWith(service.handshakeMiddleware);
  });
});

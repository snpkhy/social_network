import type { Request } from 'express';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy token extraction', () => {
  const extract = (req: Partial<Request>) =>
    JwtStrategy.extractToken(req as Request);

  it('prefers the Authorization header over the auth_token cookie', () => {
    expect(
      extract({
        headers: { authorization: 'Bearer header-token' },
        cookies: { auth_token: 'cookie-token' },
      }),
    ).toBe('header-token');
  });

  it('falls back to the auth_token cookie', () => {
    expect(
      extract({ headers: {}, cookies: { auth_token: 'cookie-token' } }),
    ).toBe('cookie-token');
  });
});

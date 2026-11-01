import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { AuthTokensService } from './auth-tokens.service';
import { AuthConfigService } from './auth-config.service';

const ACCESS_SECRET = 'test-secret-key-at-least-32-characters-long';
const REFRESH_SECRET = 'test-refresh-secret-key-at-least-32-characters-long';
const user = { id: 'user-1', phone: '+380501112233' };

describe('AuthTokensService', () => {
  let service: AuthTokensService;
  let jwtService: JwtService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [JwtModule.register({})],
      providers: [
        AuthTokensService,
        {
          provide: AuthConfigService,
          useValue: {
            accessTokenSecret: ACCESS_SECRET,
            refreshTokenSecret: REFRESH_SECRET,
            accessTokenTtl: '15m',
            refreshTokenTtl: '7d',
            isProduction: false,
          },
        },
      ],
    }).compile();

    service = module.get<AuthTokensService>(AuthTokensService);
    jwtService = module.get(JwtService);
  });

  it('issues verifiable access and refresh tokens bound to the session', async () => {
    const tokens = await service.issueTokens(user, 'session-1');

    await expect(
      service.verifyAccessToken(tokens.accessToken),
    ).resolves.toEqual({
      sub: 'user-1',
      phone: '+380501112233',
      sid: 'session-1',
      typ: 'access',
    });
    await expect(
      service.verifyRefreshToken(tokens.refreshToken),
    ).resolves.toMatchObject({
      sub: 'user-1',
      phone: '+380501112233',
      sid: 'session-1',
      typ: 'refresh',
      jti: expect.any(String),
    });
  });

  it('issues a different refresh token every time, even within one second', async () => {
    const [a, b] = await Promise.all([
      service.issueTokens(user, 'session-1'),
      service.issueTokens(user, 'session-1'),
    ]);

    expect(a.refreshToken).not.toBe(b.refreshToken);
    expect(service.hashToken(a.refreshToken)).not.toBe(
      service.hashToken(b.refreshToken),
    );
  });

  it('hashes tokens with SHA-256 (hex)', () => {
    // Test vector: SHA-256("abc").
    expect(service.hashToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  // Підпис тим самим секретом, щоб перевірити саме typ, а не різницю секретів.
  it.each([
    ['a refresh-typed token', { typ: 'refresh', sid: 's', jti: 'j' }],
    ['a token without typ', { sid: 's' }],
    ['a token without sid', { typ: 'access' }],
  ])('refuses %s as an access token', async (_name, claims) => {
    const token = await jwtService.signAsync(
      { sub: user.id, phone: user.phone, ...claims },
      { secret: ACCESS_SECRET, expiresIn: '15m' },
    );

    await expect(service.verifyAccessToken(token)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(() =>
      service.toUser(jwtService.decode<Record<string, unknown>>(token)),
    ).toThrow(UnauthorizedException);
  });

  it.each([
    ['an access-typed token', { typ: 'access', sid: 's' }],
    ['a refresh token without jti', { typ: 'refresh', sid: 's' }],
    ['a token with sid but no typ', { sid: 's', jti: 'j' }],
  ])('refuses %s as a refresh token', async (_name, claims) => {
    const token = await jwtService.signAsync(
      { sub: user.id, phone: user.phone, ...claims },
      { secret: REFRESH_SECRET, expiresIn: '7d' },
    );

    await expect(service.verifyRefreshToken(token)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('refuses an access token signed with the access secret as a refresh token', async () => {
    const tokens = await service.issueTokens(user, 'session-1');

    await expect(
      service.verifyRefreshToken(tokens.accessToken),
    ).rejects.toThrow();
  });

  it('reads a refresh token issued before sessions as legacy (sid = null)', async () => {
    const legacy = await jwtService.signAsync(
      { sub: user.id, phone: user.phone },
      { secret: REFRESH_SECRET, expiresIn: '7d' },
    );

    await expect(service.verifyRefreshToken(legacy)).resolves.toEqual({
      sub: user.id,
      phone: user.phone,
      sid: null,
    });
  });

  it('refuses a legacy-shaped token that lived like an access token', async () => {
    const shortLived = await jwtService.signAsync(
      { sub: user.id, phone: user.phone },
      { secret: REFRESH_SECRET, expiresIn: '15m' },
    );

    await expect(service.verifyRefreshToken(shortLived)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('accepts an expired refresh token only with ignoreExpiration', async () => {
    const expired = await jwtService.signAsync(
      {
        sub: user.id,
        phone: user.phone,
        sid: 'session-1',
        typ: 'refresh',
        jti: 'j',
        exp: Math.floor(Date.now() / 1000) - 60,
      },
      { secret: REFRESH_SECRET },
    );

    await expect(service.verifyRefreshToken(expired)).rejects.toThrow();
    await expect(
      service.verifyRefreshToken(expired, { ignoreExpiration: true }),
    ).resolves.toMatchObject({ sid: 'session-1' });
  });

  it('reports when the access token expires', async () => {
    const before = Date.now();
    const tokens = await service.issueTokens(user, 'session-1');

    const expiresAt = Date.parse(tokens.accessTokenExpiresAt);
    const fifteenMinutes = 15 * 60 * 1000;
    expect(expiresAt).toBeGreaterThanOrEqual(before + fifteenMinutes - 1000);
    expect(expiresAt).toBeLessThanOrEqual(Date.now() + fifteenMinutes);
  });
});

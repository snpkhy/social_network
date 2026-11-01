import { Test, TestingModule } from '@nestjs/testing';
import { JwtModule } from '@nestjs/jwt';
import { AuthTokensService } from './auth-tokens.service';
import { AuthConfigService } from './auth-config.service';

describe('AuthTokensService', () => {
  let service: AuthTokensService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [JwtModule.register({})],
      providers: [
        AuthTokensService,
        {
          provide: AuthConfigService,
          useValue: {
            accessTokenSecret: 'test-secret-key-at-least-32-characters-long',
            refreshTokenSecret:
              'test-refresh-secret-key-at-least-32-characters-long',
            accessTokenTtl: '15m',
            refreshTokenTtl: '7d',
            isProduction: false,
          },
        },
      ],
    }).compile();

    service = module.get<AuthTokensService>(AuthTokensService);
  });

  it('issues verifiable access and refresh tokens', async () => {
    const tokens = await service.issueTokens({
      id: 'user-1',
      phone: '+380501112233',
    });

    await expect(
      service.verifyAccessToken(tokens.accessToken),
    ).resolves.toMatchObject({
      sub: 'user-1',
      phone: '+380501112233',
    });
    await expect(
      service.verifyRefreshToken(tokens.refreshToken),
    ).resolves.toMatchObject({
      sub: 'user-1',
      phone: '+380501112233',
    });
  });

  it('reports when the access token expires', async () => {
    const before = Date.now();
    const tokens = await service.issueTokens({
      id: 'user-1',
      phone: '+380501112233',
    });

    const expiresAt = Date.parse(tokens.accessTokenExpiresAt);
    const fifteenMinutes = 15 * 60 * 1000;
    expect(expiresAt).toBeGreaterThanOrEqual(before + fifteenMinutes - 1000);
    expect(expiresAt).toBeLessThanOrEqual(Date.now() + fifteenMinutes);
  });
});

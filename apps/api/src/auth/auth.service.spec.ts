import { UnauthorizedException } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { UsersService } from 'src/users/users.service';
import { AuthTokensService } from './auth-tokens.service';
import { AuthConfigService } from './auth-config.service';
import { SessionsService } from './sessions.service';
import {
  PHONE_VERIFICATION_SERVICE,
  type PhoneVerificationService,
} from './phone-verification.service';
import { PasswordService } from 'src/users/password.service';
import type { SessionClient } from './auth.types';

const ACCESS_SECRET = 'test-secret-key-at-least-32-characters-long';
const REFRESH_SECRET = 'test-refresh-secret-key-at-least-32-characters-long';

const user = { id: 'user-1', phone: '+380501112233', username: 'alice' };
const web: SessionClient = { platform: 'web', deviceName: 'Firefox' };

type StoredSession = {
  id: string;
  userId: string;
  tokenHash: string;
  platform: string;
  deviceName: string | null;
  revokedAt: Date | null;
};

// Та сама семантика, що й у SessionsService над Prisma (rotate — compare-and-swap).
class InMemorySessions {
  readonly rows = new Map<string, StoredSession>();

  create(data: {
    id: string;
    userId: string;
    tokenHash: string;
    client: SessionClient;
  }) {
    if (this.rows.has(data.id)) {
      return Promise.resolve(false);
    }
    this.rows.set(data.id, {
      id: data.id,
      userId: data.userId,
      tokenHash: data.tokenHash,
      platform: data.client.platform,
      deviceName: data.client.deviceName,
      revokedAt: null,
    });
    return Promise.resolve(true);
  }

  async createRevoked(id: string, userId: string, client: SessionClient) {
    if (!(await this.create({ id, userId, tokenHash: '', client }))) {
      await this.revoke(id, userId);
      return;
    }
    this.rows.get(id)!.revokedAt = new Date();
  }

  findWithUser(id: string) {
    const row = this.rows.get(id);
    return Promise.resolve(
      row && { ...row, user: { id: row.userId, phone: user.phone } },
    );
  }

  rotate(id: string, currentTokenHash: string, nextTokenHash: string) {
    const row = this.rows.get(id);
    if (!row || row.revokedAt || row.tokenHash !== currentTokenHash) {
      return Promise.resolve(false);
    }
    row.tokenHash = nextTokenHash;
    return Promise.resolve(true);
  }

  revoke(id: string, userId: string) {
    const row = this.rows.get(id);
    if (!row || row.userId !== userId || row.revokedAt) {
      return Promise.resolve(false);
    }
    row.revokedAt = new Date();
    return Promise.resolve(true);
  }
}

describe('AuthService', () => {
  let service: AuthService;
  let jwtService: JwtService;
  let tokens: AuthTokensService;
  let sessions: InMemorySessions;
  let usersService: {
    findByPhone: jest.Mock;
    findById: jest.Mock;
    create: jest.Mock;
  };
  let passwordService: {
    compare: jest.Mock;
  };
  let phoneVerificationService: {
    startSms: jest.Mock;
    checkCode: jest.Mock;
  };

  beforeEach(async () => {
    sessions = new InMemorySessions();
    usersService = {
      findByPhone: jest.fn().mockResolvedValue({
        ...user,
        passwordHash: 'hashed-password',
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      findById: jest.fn().mockResolvedValue(user),
      create: jest.fn().mockResolvedValue(user),
    };
    passwordService = {
      compare: jest.fn().mockResolvedValue(true),
    };
    phoneVerificationService = {
      startSms: jest.fn(),
      checkCode: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      imports: [JwtModule.register({})],
      providers: [
        AuthService,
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
        { provide: SessionsService, useValue: sessions },
        { provide: UsersService, useValue: usersService },
        { provide: PasswordService, useValue: passwordService },
        {
          provide: PHONE_VERIFICATION_SERVICE,
          useValue: phoneVerificationService satisfies PhoneVerificationService,
        },
      ],
    }).compile();

    service = module.get(AuthService);
    jwtService = module.get(JwtService);
    tokens = module.get(AuthTokensService);
  });

  const onlySession = () => {
    expect(sessions.rows.size).toBe(1);
    return [...sessions.rows.values()][0];
  };

  it('returns a safe user and starts a session on successful login', async () => {
    const result = await service.login(
      { phone: user.phone, password: 'StrongPass123' },
      web,
    );

    expect(passwordService.compare).toHaveBeenCalledWith(
      'StrongPass123',
      'hashed-password',
    );
    expect(result).toMatchObject({
      message: 'Login successful',
      user: expect.objectContaining({ id: 'user-1', username: 'alice' }),
    });
    expect(result.user).not.toHaveProperty('passwordHash');

    const session = onlySession();
    expect(session).toMatchObject({
      userId: 'user-1',
      platform: 'web',
      deviceName: 'Firefox',
      tokenHash: tokens.hashToken(result.refreshToken),
    });
    await expect(
      tokens.verifyAccessToken(result.accessToken),
    ).resolves.toMatchObject({ sid: session.id, typ: 'access' });
  });

  it('starts a session on register', async () => {
    const result = await service.register(
      { phone: user.phone, username: 'alice', password: 'StrongPass123' },
      { platform: 'mobile', deviceName: null },
    );

    expect(onlySession()).toMatchObject({
      platform: 'mobile',
      tokenHash: tokens.hashToken(result.refreshToken),
    });
  });

  it('rotates the refresh token on every refresh', async () => {
    const login = await service.login(
      { phone: user.phone, password: 'StrongPass123' },
      web,
    );

    const first = await service.refresh(login.refreshToken, web);
    const second = await service.refresh(first.refreshToken, web);

    expect(first.refreshToken).not.toBe(login.refreshToken);
    expect(second.refreshToken).not.toBe(first.refreshToken);
    const session = onlySession();
    expect(session.tokenHash).toBe(tokens.hashToken(second.refreshToken));
    expect(session.revokedAt).toBeNull();
  });

  it('revokes the whole session when a rotated token is reused', async () => {
    const login = await service.login(
      { phone: user.phone, password: 'StrongPass123' },
      web,
    );
    const rotated = await service.refresh(login.refreshToken, web);

    await expect(
      service.refresh(login.refreshToken, web),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(onlySession().revokedAt).toBeInstanceOf(Date);

    // Токен, отриманий законним клієнтом після ротації, теж більше не діє.
    await expect(
      service.refresh(rotated.refreshToken, web),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('logout revokes the session of the given refresh token', async () => {
    const login = await service.login(
      { phone: user.phone, password: 'StrongPass123' },
      web,
    );

    await service.logout(login.refreshToken, web);

    expect(onlySession().revokedAt).toBeInstanceOf(Date);
    await expect(
      service.refresh(login.refreshToken, web),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('logout ignores missing and invalid tokens', async () => {
    await expect(service.logout(undefined, web)).resolves.toBeUndefined();
    await expect(service.logout('not-a-jwt', web)).resolves.toBeUndefined();
  });

  it('logout of another user cannot revoke a session it does not own', async () => {
    const login = await service.login(
      { phone: user.phone, password: 'StrongPass123' },
      web,
    );
    const { id } = onlySession();
    const forged = await jwtService.signAsync(
      {
        sub: 'user-2',
        phone: '+380509998877',
        sid: id,
        typ: 'refresh',
        jti: 'x',
      },
      { secret: REFRESH_SECRET, expiresIn: '7d' },
    );

    await service.logout(forged, web);

    expect(onlySession().revokedAt).toBeNull();
    await expect(
      service.refresh(login.refreshToken, web),
    ).resolves.toBeDefined();
  });

  it('refuses an access token in place of a refresh token', async () => {
    const login = await service.login(
      { phone: user.phone, password: 'StrongPass123' },
      web,
    );

    await expect(
      service.refresh(login.accessToken, web),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses a refresh token whose session does not exist', async () => {
    const orphan = await jwtService.signAsync(
      {
        sub: user.id,
        phone: user.phone,
        sid: 'missing',
        typ: 'refresh',
        jti: 'x',
      },
      { secret: REFRESH_SECRET, expiresIn: '7d' },
    );

    await expect(service.refresh(orphan, web)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  describe('refresh tokens issued before sessions', () => {
    const legacyToken = () =>
      jwtService.signAsync(
        { sub: user.id, phone: user.phone },
        { secret: REFRESH_SECRET, expiresIn: '7d' },
      );

    it('are exchanged once for a new session', async () => {
      const legacy = await legacyToken();

      const result = await service.refresh(legacy, web);

      const session = onlySession();
      expect(session.tokenHash).toBe(tokens.hashToken(result.refreshToken));
      expect(session.platform).toBe('web');
      await expect(
        tokens.verifyRefreshToken(result.refreshToken),
      ).resolves.toMatchObject({ sid: session.id, typ: 'refresh' });
    });

    it('revoke the migrated session when presented again', async () => {
      const legacy = await legacyToken();
      const migrated = await service.refresh(legacy, web);

      await expect(service.refresh(legacy, web)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(onlySession().revokedAt).toBeInstanceOf(Date);
      await expect(
        service.refresh(migrated.refreshToken, web),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('cannot be exchanged after a logout with them', async () => {
      const legacy = await legacyToken();

      await service.logout(legacy, web);

      expect(onlySession().revokedAt).toBeInstanceOf(Date);
      await expect(service.refresh(legacy, web)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('are told apart from old access tokens by their lifetime', async () => {
      // Старий access token мав той самий payload; підписаний refresh-секретом
      // (деплой, де секрети поміняли місцями) він усе одно не стає сесією.
      const oldAccess = await jwtService.signAsync(
        { sub: user.id, phone: user.phone },
        { secret: REFRESH_SECRET, expiresIn: '15m' },
      );

      await expect(service.refresh(oldAccess, web)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(sessions.rows.size).toBe(0);
    });

    it('are refused when the user no longer exists', async () => {
      usersService.findById.mockResolvedValue(null);

      await expect(
        service.refresh(await legacyToken(), web),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(sessions.rows.size).toBe(0);
    });
  });

  it('returns ok when phone verification provider confirms a code', async () => {
    phoneVerificationService.checkCode.mockResolvedValue({ valid: true });

    await expect(
      service.phoneVerify('+380501112233', '123456'),
    ).resolves.toEqual({ ok: true });
  });
});

import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { App } from 'supertest/types';
import { AuthController } from '../src/auth/auth.controller';
import { AuthService } from '../src/auth/auth.service';
import { AuthCookieService } from '../src/auth/auth-cookie.service';
import { AuthConfigService } from '../src/auth/auth-config.service';
import { RateLimitGuard } from '../src/auth/rate-limit.guard';

describe('AuthController (e2e)', () => {
  let app: INestApplication<App>;
  let authService: {
    login: jest.Mock;
    register: jest.Mock;
    refresh: jest.Mock;
    logout: jest.Mock;
    phoneStart: jest.Mock;
    phoneVerify: jest.Mock;
  };

  beforeEach(async () => {
    authService = {
      login: jest.fn(),
      register: jest.fn(),
      refresh: jest.fn(),
      logout: jest.fn(),
      phoneStart: jest.fn(),
      phoneVerify: jest.fn(),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        AuthCookieService,
        {
          provide: AuthService,
          useValue: authService,
        },
        {
          provide: AuthConfigService,
          useValue: {
            isProduction: false,
          },
        },
      ],
    })
      .overrideGuard(RateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /auth/login sets auth cookies and returns a safe user payload', async () => {
    authService.login.mockResolvedValue({
      message: 'Login successful',
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: {
        id: 'user-1',
        phone: '+380501112233',
        username: 'alice',
      },
    });

    const response = await request(app.getHttpAdapter().getInstance())
      .post('/auth/login')
      .send({
        phone: '+380501112233',
        password: 'StrongPass123',
      })
      .expect(201);

    expect(response.body).toEqual({
      message: 'Login successful',
      user: {
        id: 'user-1',
        phone: '+380501112233',
        username: 'alice',
      },
    });
    expect(response.headers['set-cookie']).toEqual(
      expect.arrayContaining([
        expect.stringContaining('auth_token=access-token'),
        expect.stringContaining('refresh_token=refresh-token'),
      ]),
    );
    const cookies =
      (response.headers['set-cookie'] as unknown as string[]) || [];
    expect(
      cookies.find((cookie: string) =>
        cookie.includes('refresh_token=refresh-token'),
      ),
    ).toContain('Path=/');
  });

  it('POST /auth/login with X-Client: mobile returns tokens and sets no cookies', async () => {
    authService.login.mockResolvedValue({
      message: 'Login successful',
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      accessTokenExpiresAt: '2026-10-31T12:15:00.000Z',
      user: { id: 'user-1', phone: '+380501112233', username: 'alice' },
    });

    const response = await request(app.getHttpAdapter().getInstance())
      .post('/auth/login')
      .set('X-Client', 'mobile')
      .send({ phone: '+380501112233', password: 'StrongPass123' })
      .expect(201);

    expect(response.headers['set-cookie']).toBeUndefined();
    expect(response.body).toEqual({
      message: 'Login successful',
      user: { id: 'user-1', phone: '+380501112233', username: 'alice' },
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      accessTokenExpiresAt: '2026-10-31T12:15:00.000Z',
    });
  });

  it('POST /auth/register with X-Client: mobile returns tokens and sets no cookies', async () => {
    authService.register.mockResolvedValue({
      message: 'Account created successfully',
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      accessTokenExpiresAt: '2026-10-31T12:15:00.000Z',
      user: { id: 'user-1', phone: '+380501112233', username: 'alice' },
    });

    const response = await request(app.getHttpAdapter().getInstance())
      .post('/auth/register')
      .set('X-Client', 'mobile')
      .send({
        phone: '+380501112233',
        username: 'alice',
        password: 'StrongPass123',
      })
      .expect(201);

    expect(response.headers['set-cookie']).toBeUndefined();
    expect(response.body).toMatchObject({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      accessTokenExpiresAt: '2026-10-31T12:15:00.000Z',
    });
  });

  it('POST /auth/refresh with a body token uses only it and sets no cookies', async () => {
    authService.refresh.mockResolvedValue({
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
      accessTokenExpiresAt: '2026-10-31T12:15:00.000Z',
    });

    const response = await request(app.getHttpAdapter().getInstance())
      .post('/auth/refresh')
      .set('Cookie', 'refresh_token=cookie-refresh')
      .send({ refreshToken: 'body-refresh' })
      .expect(201);

    expect(authService.refresh).toHaveBeenCalledWith(
      'body-refresh',
      expect.objectContaining({ platform: 'web' }),
    );
    expect(response.headers['set-cookie']).toBeUndefined();
    expect(response.body).toEqual({
      message: 'Refreshed',
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
      accessTokenExpiresAt: '2026-10-31T12:15:00.000Z',
    });
  });

  it('POST /auth/refresh with the cookie keeps tokens out of the body', async () => {
    authService.refresh.mockResolvedValue({
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
      accessTokenExpiresAt: '2026-10-31T12:15:00.000Z',
    });

    const response = await request(app.getHttpAdapter().getInstance())
      .post('/auth/refresh')
      .set('Cookie', 'refresh_token=cookie-refresh')
      .expect(201);

    expect(authService.refresh).toHaveBeenCalledWith(
      'cookie-refresh',
      expect.objectContaining({ platform: 'web' }),
    );
    expect(response.body).toEqual({ message: 'Refreshed' });
    expect(response.headers['set-cookie']).toEqual(
      expect.arrayContaining([
        expect.stringContaining('auth_token=new-access'),
        expect.stringContaining('refresh_token=new-refresh'),
      ]),
    );
  });

  it('POST /auth/refresh rejects an empty body token', async () => {
    await request(app.getHttpAdapter().getInstance())
      .post('/auth/refresh')
      .send({ refreshToken: '' })
      .expect(400);

    expect(authService.refresh).not.toHaveBeenCalled();
  });

  it('POST /auth/logout clears auth cookies', async () => {
    const response = await request(app.getHttpAdapter().getInstance())
      .post('/auth/logout')
      .expect(201);

    expect(response.body).toEqual({ message: 'Logged out' });
    expect(response.headers['set-cookie']).toEqual(
      expect.arrayContaining([
        expect.stringContaining('auth_token='),
        expect.stringContaining('refresh_token='),
      ]),
    );
    const logoutCookies =
      (response.headers['set-cookie'] as unknown as string[]) || [];
    expect(
      logoutCookies.find((cookie: string) => cookie.includes('refresh_token=')),
    ).toContain('Path=/');
  });
});

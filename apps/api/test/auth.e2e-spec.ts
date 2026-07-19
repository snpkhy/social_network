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
    phoneStart: jest.Mock;
    phoneVerify: jest.Mock;
  };

  beforeEach(async () => {
    authService = {
      login: jest.fn(),
      register: jest.fn(),
      refresh: jest.fn(),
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

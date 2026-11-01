import { Test, TestingModule } from '@nestjs/testing';
import { HttpException } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RateLimitGuard } from './rate-limit.guard';
import { AuthCookieService } from './auth-cookie.service';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: {
    login: jest.Mock;
    register: jest.Mock;
    refresh: jest.Mock;
    phoneStart: jest.Mock;
    phoneVerify: jest.Mock;
  };
  let authCookieService: {
    setAuthCookies: jest.Mock;
    clearAuthCookies: jest.Mock;
  };

  beforeEach(async () => {
    authService = {
      login: jest.fn(),
      register: jest.fn(),
      refresh: jest.fn(),
      phoneStart: jest.fn(),
      phoneVerify: jest.fn(),
    };
    authCookieService = {
      setAuthCookies: jest.fn(),
      clearAuthCookies: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: authService,
        },
        {
          provide: AuthCookieService,
          useValue: authCookieService,
        },
      ],
    })
      .overrideGuard(RateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('sets auth cookies during register and hides raw tokens from the response body', async () => {
    authService.register.mockResolvedValue({
      message: 'Account created successfully',
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: { id: 'user-1', phone: '+380501112233', username: 'alice' },
    });

    const response = {
      cookie: jest.fn(),
    } as any;

    const result = await controller.register(
      { phone: '+380501112233', username: 'alice', password: 'StrongPass123' },
      { headers: {} } as any,
      response,
    );

    expect(authCookieService.setAuthCookies).toHaveBeenCalledWith(response, {
      message: 'Account created successfully',
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: { id: 'user-1', phone: '+380501112233', username: 'alice' },
    });
    expect(result).toEqual({
      message: 'Account created successfully',
      user: { id: 'user-1', phone: '+380501112233', username: 'alice' },
    });
  });

  it('rejects refresh when the refresh cookie is missing', async () => {
    await expect(
      controller.refresh(
        {},
        { headers: {}, cookies: {} } as any,
        { cookie: jest.fn() } as any,
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('returns tokens in the body and sets no cookies for native clients', async () => {
    authService.login.mockResolvedValue({
      message: 'Login successful',
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      accessTokenExpiresAt: '2026-10-31T12:15:00.000Z',
      user: { id: 'user-1', phone: '+380501112233', username: 'alice' },
    });

    const result = await controller.login(
      { phone: '+380501112233', password: 'StrongPass123' },
      { headers: { 'x-client': 'mobile' } } as any,
      { cookie: jest.fn() } as any,
    );

    expect(authCookieService.setAuthCookies).not.toHaveBeenCalled();
    expect(result).toEqual({
      message: 'Login successful',
      user: { id: 'user-1', phone: '+380501112233', username: 'alice' },
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      accessTokenExpiresAt: '2026-10-31T12:15:00.000Z',
    });
  });

  it('refreshes from the body token only, ignoring the cookie', async () => {
    const tokens = {
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
      accessTokenExpiresAt: '2026-10-31T12:15:00.000Z',
    };
    authService.refresh.mockResolvedValue(tokens);

    const result = await controller.refresh(
      { refreshToken: 'body-refresh' },
      { headers: {}, cookies: { refresh_token: 'cookie-refresh' } } as any,
      { cookie: jest.fn() } as any,
    );

    expect(authService.refresh).toHaveBeenCalledWith('body-refresh');
    expect(authCookieService.setAuthCookies).not.toHaveBeenCalled();
    expect(result).toEqual({ message: 'Refreshed', ...tokens });
  });

  it('never returns tokens in the body for a cookie refresh', async () => {
    authService.refresh.mockResolvedValue({
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
      accessTokenExpiresAt: '2026-10-31T12:15:00.000Z',
    });
    const response = { cookie: jest.fn() } as any;

    const result = await controller.refresh(
      {},
      { headers: {}, cookies: { refresh_token: 'cookie-refresh' } } as any,
      response,
    );

    expect(authService.refresh).toHaveBeenCalledWith('cookie-refresh');
    expect(authCookieService.setAuthCookies).toHaveBeenCalled();
    expect(result).toEqual({ message: 'Refreshed' });
  });

  it('does not fall back to the cookie for a native client without a body token', async () => {
    await expect(
      controller.refresh(
        {},
        {
          headers: { 'x-client': 'mobile' },
          cookies: { refresh_token: 'cookie-refresh' },
        } as any,
        { cookie: jest.fn() } as any,
      ),
    ).rejects.toBeInstanceOf(HttpException);
    expect(authService.refresh).not.toHaveBeenCalled();
  });

  it('clears auth cookies on logout', () => {
    const response = {
      clearCookie: jest.fn(),
    } as any;

    expect(controller.logout(response)).toEqual({ message: 'Logged out' });
    expect(authCookieService.clearAuthCookies).toHaveBeenCalledWith(response);
  });
});

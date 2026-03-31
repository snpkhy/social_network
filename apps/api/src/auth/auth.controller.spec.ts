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
      controller.refresh({ cookies: {} } as any, { cookie: jest.fn() } as any),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('clears auth cookies on logout', () => {
    const response = {
      clearCookie: jest.fn(),
    } as any;

    expect(controller.logout(response)).toEqual({ message: 'Logged out' });
    expect(authCookieService.clearAuthCookies).toHaveBeenCalledWith(response);
  });
});

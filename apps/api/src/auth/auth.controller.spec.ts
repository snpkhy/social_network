import { Test, TestingModule } from '@nestjs/testing';
import { HttpException } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RateLimitGuard } from './rate-limit.guard';
import { AuthConfigService } from './auth-config.service';

describe('AuthController', () => {
  let controller: AuthController;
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

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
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

    expect(response.cookie).toHaveBeenCalledTimes(2);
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
});

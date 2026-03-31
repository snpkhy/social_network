import { Test, TestingModule } from '@nestjs/testing';
import { AuthCookieService } from './auth-cookie.service';
import { AuthConfigService } from './auth-config.service';

describe('AuthCookieService', () => {
  let service: AuthCookieService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthCookieService,
        {
          provide: AuthConfigService,
          useValue: {
            isProduction: true,
          },
        },
      ],
    }).compile();

    service = module.get<AuthCookieService>(AuthCookieService);
  });

  it('sets access and refresh cookies with expected options', () => {
    const response = {
      cookie: jest.fn(),
    } as any;

    service.setAuthCookies(response, {
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    });

    expect(response.cookie).toHaveBeenNthCalledWith(
      1,
      'auth_token',
      'access-token',
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
      }),
    );
    expect(response.cookie).toHaveBeenNthCalledWith(
      2,
      'refresh_token',
      'refresh-token',
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/auth/refresh',
      }),
    );
  });

  it('clears access and refresh cookies with matching options', () => {
    const response = {
      clearCookie: jest.fn(),
    } as any;

    service.clearAuthCookies(response);

    expect(response.clearCookie).toHaveBeenCalledTimes(2);
    expect(response.clearCookie).toHaveBeenCalledWith(
      'auth_token',
      expect.objectContaining({ path: '/' }),
    );
    expect(response.clearCookie).toHaveBeenCalledWith(
      'refresh_token',
      expect.objectContaining({ path: '/auth/refresh' }),
    );
  });
});

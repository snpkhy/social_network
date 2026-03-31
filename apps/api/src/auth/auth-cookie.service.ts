import { Injectable } from '@nestjs/common';
import type { CookieOptions, Response } from 'express';
import { AuthConfigService } from './auth-config.service';

type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

@Injectable()
export class AuthCookieService {
  constructor(private readonly authConfig: AuthConfigService) {}

  setAuthCookies(res: Response, tokens: AuthTokens): void {
    res.cookie('auth_token', tokens.accessToken, this.getAccessCookieOptions());
    res.cookie(
      'refresh_token',
      tokens.refreshToken,
      this.getRefreshCookieOptions(),
    );
  }

  clearAuthCookies(res: Response): void {
    res.clearCookie('auth_token', this.getAccessCookieOptions());
    res.clearCookie('refresh_token', this.getRefreshCookieOptions());
  }

  getAccessCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.authConfig.isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: 15 * 60 * 1000,
    };
  }

  getRefreshCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.authConfig.isProduction,
      sameSite: 'lax',
      path: '/auth/refresh',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    };
  }
}

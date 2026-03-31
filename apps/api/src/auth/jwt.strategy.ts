import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { AuthConfigService } from './auth-config.service';
import { AuthTokensService } from './auth-tokens.service';
import type { AuthTokenPayload } from './auth.types';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    authConfig: AuthConfigService,
    private readonly authTokensService: AuthTokensService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        JwtStrategy.extractJWTFromCookie,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: authConfig.accessTokenSecret,
    });
  }

  private static extractJWTFromCookie(req: Request): string | null {
    if (req.cookies && 'auth_token' in req.cookies) {
      return req.cookies.auth_token;
    }
    return null;
  }

  async validate(payload: AuthTokenPayload) {
    return this.authTokensService.toUser(payload);
  }
}

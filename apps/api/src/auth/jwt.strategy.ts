import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { AuthConfigService } from './auth-config.service';
import { AuthTokensService } from './auth-tokens.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    authConfig: AuthConfigService,
    private readonly authTokensService: AuthTokensService,
  ) {
    super({
      jwtFromRequest: JwtStrategy.extractToken,
      ignoreExpiration: false,
      secretOrKey: authConfig.accessTokenSecret,
    });
  }

  // Явний токен першим: інакше cookie з системного cookie jar телефону
  // перекрила б токен, який нативний клієнт надсилає сам.
  static readonly extractToken = ExtractJwt.fromExtractors([
    ExtractJwt.fromAuthHeaderAsBearerToken(),
    JwtStrategy.extractJWTFromCookie,
  ]);

  private static extractJWTFromCookie(req: Request): string | null {
    if (req.cookies && 'auth_token' in req.cookies) {
      return req.cookies.auth_token;
    }
    return null;
  }

  // Підпис і exp уже перевірив passport-jwt; toUser перевіряє typ: 'access' і sid.
  validate(payload: unknown) {
    return this.authTokensService.toUser(payload);
  }
}

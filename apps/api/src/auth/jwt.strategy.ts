import { Injectable, Inject, Optional, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(@Optional() @Inject('JWT_SECRET') injectedSecret?: string) {
    const secret = injectedSecret || process.env.JWT_SECRET || 'dev_secret';
    
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        JwtStrategy.extractJWTFromCookie,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  private static extractJWTFromCookie(req: Request): string | null {
    if (req.cookies && 'auth_token' in req.cookies) {
      return req.cookies.auth_token;
    }
    return null;
  }

  async validate(payload: any) {
    if (!payload.sub) {
      throw new UnauthorizedException('Invalid token payload');
    }
    
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
        throw new UnauthorizedException('Token expired');
    }
    
    return {
      id: payload.sub,
      phone: payload.phone,
    };
  }
}
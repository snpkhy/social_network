import { Injectable, Inject, Optional } from "@nestjs/common";
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(@Optional() @Inject('JWT_SECRET') injectedSecret?: string) {
    const secret = injectedSecret || process.env.JWT_SECRET || 'dev_secret';
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: secret,
    });
  }

  async validate(payload: any) {
    if (!payload.sub) {
      throw new Error('Invalid token payload');
    }
    
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      throw new Error('Token expired');
    }
    
    return {
      id: payload.sub,
      phone: payload.phone,
    };
  }
}
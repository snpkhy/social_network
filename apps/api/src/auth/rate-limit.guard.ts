import { Injectable, CanActivate, ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';

interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private store: RateLimitStore = {};
  // More lenient limits for development
  private readonly maxAttempts = process.env.NODE_ENV === 'production' ? 5 : 20;
  private readonly windowMs = process.env.NODE_ENV === 'production' ? 15 * 60 * 1000 : 5 * 60 * 1000; // 15 min prod, 5 min dev

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const ip = request.ip || request.connection.remoteAddress || 'unknown';
    const key = `rate-limit:${ip}`;
    const now = Date.now();

    const record = this.store[key];

    if (!record || now > record.resetTime) {
      // Reset or create new record
      this.store[key] = {
        count: 1,
        resetTime: now + this.windowMs,
      };
      return true;
    }

    if (record.count >= this.maxAttempts) {
      const remainingTime = Math.ceil((record.resetTime - now) / 1000 / 60);
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: `Too many login attempts. Please try again in ${remainingTime} minute(s).`,
          error: 'Too Many Requests',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    record.count++;
    return true;
  }

  // Clean up old entries periodically
  cleanup() {
    const now = Date.now();
    Object.keys(this.store).forEach(key => {
      if (now > this.store[key].resetTime) {
        delete this.store[key];
      }
    });
  }

  // Reset rate limit for a specific IP (useful for development)
  resetForIp(ip: string) {
    const key = `rate-limit:${ip}`;
    delete this.store[key];
  }

  // Clear all rate limits (useful for development)
  clearAll() {
    this.store = {};
  }
}


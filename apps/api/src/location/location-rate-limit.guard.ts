import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { InjectThrottlerStorage, ThrottlerStorage } from '@nestjs/throttler';
import type { Request } from 'express';

const WINDOW_MS = 60 * 1000;
const LIMIT = 30;

// Окремий ліміт для публічного /location: кожен новий IP означає зовнішній запит.
// Рахуємо за адресою з'єднання, а не за x-forwarded-for, який підробляє клієнт.
// Власний guard, бо іменований throttler у ThrottlerModule застосувався б і до auth-маршрутів.
@Injectable()
export class LocationRateLimitGuard implements CanActivate {
  constructor(
    @InjectThrottlerStorage() private readonly storage: ThrottlerStorage,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const tracker = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    // Блок на все вікно: з blockDuration = 0 сховище одразу знімає блок і обнуляє лічильник.
    const { isBlocked } = await this.storage.increment(
      `location:${tracker}`,
      WINDOW_MS,
      LIMIT,
      WINDOW_MS,
      'location',
    );

    if (isBlocked) {
      throw new HttpException(
        'Too many country lookups. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }
}

import { HttpException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { LocationRateLimitGuard } from './location-rate-limit.guard';

describe('LocationRateLimitGuard', () => {
  const context = (req: object) =>
    ({
      switchToHttp: () => ({ getRequest: () => req }),
    }) as unknown as ExecutionContext;

  it('counts by the connection address, not x-forwarded-for', async () => {
    const increment = jest.fn().mockResolvedValue({ isBlocked: false });
    const guard = new LocationRateLimitGuard({
      increment,
    });

    await expect(
      guard.canActivate(
        context({
          ip: '93.184.216.34',
          headers: { 'x-forwarded-for': '8.8.8.8' },
          socket: {},
        }),
      ),
    ).resolves.toBe(true);
    expect(increment).toHaveBeenCalledWith(
      'location:93.184.216.34',
      60_000,
      30,
      60_000,
      'location',
    );
  });

  it('rejects requests over the limit', async () => {
    const guard = new LocationRateLimitGuard({
      increment: jest.fn().mockResolvedValue({ isBlocked: true }),
    });

    await expect(
      guard.canActivate(context({ ip: '93.184.216.34', socket: {} })),
    ).rejects.toBeInstanceOf(HttpException);
  });
});

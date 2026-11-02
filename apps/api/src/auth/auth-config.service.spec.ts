import { ConfigService } from '@nestjs/config';
import { AuthConfigService } from './auth-config.service';

// Не справжній ConfigService: той читає process.env, а в CI там уже є обидва секрети.
const config = (env: Record<string, string>) =>
  new AuthConfigService({
    get: (key: string) => env[key],
    getOrThrow: (key: string) => {
      if (env[key] === undefined) {
        throw new TypeError(`Configuration key "${key}" does not exist`);
      }
      return env[key];
    },
  } as unknown as ConfigService);

describe('AuthConfigService', () => {
  const accessSecret = 'access-secret-at-least-32-characters-long';
  const refreshSecret = 'refresh-secret-at-least-32-characters-long';

  it('starts with separate access and refresh secrets', () => {
    const service = config({
      JWT_SECRET: accessSecret,
      JWT_REFRESH_SECRET: refreshSecret,
    });

    expect(() => service.onModuleInit()).not.toThrow();
    expect(service.refreshTokenSecret).toBe(refreshSecret);
  });

  it('refuses to start without JWT_REFRESH_SECRET (no fallback to JWT_SECRET)', () => {
    const service = config({ JWT_SECRET: accessSecret });

    expect(() => service.onModuleInit()).toThrow(/JWT_REFRESH_SECRET/);
  });

  it('refuses to start when both secrets are the same', () => {
    const service = config({
      JWT_SECRET: accessSecret,
      JWT_REFRESH_SECRET: accessSecret,
    });

    expect(() => service.onModuleInit()).toThrow(/must differ/);
  });

  it('derives a phone verification secret different from both JWT secrets', () => {
    const service = config({
      JWT_SECRET: accessSecret,
      JWT_REFRESH_SECRET: refreshSecret,
    });

    expect(service.phoneVerificationTokenSecret).toHaveLength(64);
    expect(service.phoneVerificationTokenSecret).not.toBe(accessSecret);
    expect(service.phoneVerificationTokenSecret).not.toBe(refreshSecret);
    expect(service.phoneVerificationTokenSecret).toBe(
      config({ JWT_SECRET: accessSecret }).phoneVerificationTokenSecret,
    );
  });
});

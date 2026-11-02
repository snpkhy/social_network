import { ConfigService } from '@nestjs/config';
import {
  DEV_PHONE_VERIFICATION_CODE,
  DevPhoneVerificationService,
} from './dev-phone-verification.service';
import { createPhoneVerificationService } from './phone-verification.provider';
import { TwilioVerifyService } from './twilio-verify.service';

const TWILIO_ENV = {
  TWILIO_ACCOUNT_SID: 'AC00000000000000000000000000000000',
  TWILIO_AUTH_TOKEN: 'dummy',
  TWILIO_VERIFY_SERVICE_SID: 'VA00000000000000000000000000000000',
};

// Не справжній ConfigService: той читає process.env, а в CI там уже є PHONE_VERIFICATION_PROVIDER.
const config = (env: Record<string, string>) =>
  ({
    get: (key: string) => env[key],
    getOrThrow: (key: string) => {
      if (env[key] === undefined) {
        throw new TypeError(`Configuration key "${key}" does not exist`);
      }
      return env[key];
    },
  }) as unknown as ConfigService;

describe('createPhoneVerificationService', () => {
  it('uses Twilio when no provider is set', () => {
    expect(createPhoneVerificationService(config(TWILIO_ENV))).toBeInstanceOf(
      TwilioVerifyService,
    );
  });

  it('uses the dev provider without Twilio settings', () => {
    expect(
      createPhoneVerificationService(
        config({ PHONE_VERIFICATION_PROVIDER: 'dev' }),
      ),
    ).toBeInstanceOf(DevPhoneVerificationService);
  });

  it('refuses the dev provider in production', () => {
    expect(() =>
      createPhoneVerificationService(
        config({
          ...TWILIO_ENV,
          PHONE_VERIFICATION_PROVIDER: 'dev',
          NODE_ENV: 'production',
        }),
      ),
    ).toThrow(/not allowed when NODE_ENV=production/);
  });

  it('refuses an unknown provider instead of falling back', () => {
    expect(() =>
      createPhoneVerificationService(
        config({ ...TWILIO_ENV, PHONE_VERIFICATION_PROVIDER: 'Dev' }),
      ),
    ).toThrow(/Unknown PHONE_VERIFICATION_PROVIDER/);
  });
});

describe('DevPhoneVerificationService', () => {
  const service = new DevPhoneVerificationService();

  it('sends nothing and accepts only the fixed code', async () => {
    await expect(service.startSms()).resolves.toEqual({ sid: 'dev' });
    await expect(
      service.checkCode('+380501112233', DEV_PHONE_VERIFICATION_CODE),
    ).resolves.toEqual({ valid: true });
    await expect(service.checkCode('+380501112233', '123456')).resolves.toEqual(
      { valid: false },
    );
  });
});

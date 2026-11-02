import { Logger, type FactoryProvider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DevPhoneVerificationService } from './dev-phone-verification.service';
import {
  PHONE_VERIFICATION_SERVICE,
  type PhoneVerificationService,
} from './phone-verification.service';
import { TwilioVerifyService } from './twilio-verify.service';

const logger = new Logger('PhoneVerification');

// PHONE_VERIFICATION_PROVIDER: "twilio" (за замовчуванням) або "dev".
// Dev-провайдер підтверджує будь-який телефон фіксованим кодом, тому в production
// API відмовляється стартувати з ним, а не тихо переходить на Twilio.
export const createPhoneVerificationService = (
  config: ConfigService,
): PhoneVerificationService => {
  const provider =
    config.get<string>('PHONE_VERIFICATION_PROVIDER') ?? 'twilio';

  if (provider === 'twilio') {
    return new TwilioVerifyService(config);
  }

  if (provider === 'dev') {
    if (config.get<string>('NODE_ENV') === 'production') {
      throw new Error(
        'PHONE_VERIFICATION_PROVIDER=dev is not allowed when NODE_ENV=production',
      );
    }
    logger.warn(
      'PHONE_VERIFICATION_PROVIDER=dev: no SMS is sent, every phone is verified by a fixed code',
    );
    return new DevPhoneVerificationService();
  }

  throw new Error(
    `Unknown PHONE_VERIFICATION_PROVIDER "${provider}" (expected "twilio" or "dev")`,
  );
};

export const phoneVerificationProvider: FactoryProvider<PhoneVerificationService> =
  {
    provide: PHONE_VERIFICATION_SERVICE,
    inject: [ConfigService],
    useFactory: createPhoneVerificationService,
  };

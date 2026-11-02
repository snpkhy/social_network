import type { PhoneVerificationService } from './phone-verification.service';

export const DEV_PHONE_VERIFICATION_CODE = '000000';

// Лише для розробки і CI (PHONE_VERIFICATION_PROVIDER=dev): SMS не надсилається,
// будь-який телефон підтверджується кодом DEV_PHONE_VERIFICATION_CODE.
// У production API з ним не стартує (phone-verification.provider.ts).
export class DevPhoneVerificationService implements PhoneVerificationService {
  startSms() {
    return Promise.resolve({ sid: 'dev' });
  }

  checkCode(_phone: string, code: string) {
    return Promise.resolve({ valid: code === DEV_PHONE_VERIFICATION_CODE });
  }
}

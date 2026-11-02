export const PHONE_VERIFICATION_SERVICE = Symbol('PHONE_VERIFICATION_SERVICE');

// Для чого підтверджено телефон: токен однієї мети не приймається для іншої.
export const PHONE_VERIFICATION_PURPOSES = [
  'register',
  'key_backup_reset',
] as const;

export type PhoneVerificationPurpose =
  (typeof PHONE_VERIFICATION_PURPOSES)[number];

export type PhoneVerificationStartResult = {
  sid?: string;
};

export type PhoneVerificationCheckResult = {
  valid?: boolean;
};

export interface PhoneVerificationService {
  startSms(phone: string): Promise<PhoneVerificationStartResult | null>;
  checkCode(
    phone: string,
    code: string,
  ): Promise<PhoneVerificationCheckResult | null>;
}

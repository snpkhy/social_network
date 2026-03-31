export const PHONE_VERIFICATION_SERVICE = Symbol('PHONE_VERIFICATION_SERVICE');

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

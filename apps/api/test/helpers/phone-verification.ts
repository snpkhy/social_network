import request from 'supertest';
import { App } from 'supertest/types';
import { DEV_PHONE_VERIFICATION_CODE } from '../../src/auth/dev-phone-verification.service';
import type { PhoneVerificationPurpose } from '../../src/auth/phone-verification.service';

// Підтвердження телефону через dev-провайдера (PHONE_VERIFICATION_PROVIDER=dev, як у CI):
// SMS не надсилається, код фіксований. Повертає verificationToken з phone-verify.
export const verifyPhone = async (
  server: App,
  phone: string,
  purpose: PhoneVerificationPurpose = 'register',
): Promise<string> => {
  await request(server).post('/auth/phone-start').send({ phone }).expect(201);

  const response = await request(server)
    .post('/auth/phone-verify')
    .send({ phone, code: DEV_PHONE_VERIFICATION_CODE, purpose })
    .expect(201);

  return (response.body as { verificationToken: string }).verificationToken;
};

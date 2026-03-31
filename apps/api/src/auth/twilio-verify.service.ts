import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Twilio } from 'twilio';
import type { PhoneVerificationService } from './phone-verification.service';

@Injectable()
export class TwilioVerifyService implements PhoneVerificationService {
  private client: Twilio;
  private verifyServiceSid: string;

  constructor(private readonly config: ConfigService) {
    const sid = this.config.getOrThrow<string>('TWILIO_ACCOUNT_SID');
    const token = this.config.getOrThrow<string>('TWILIO_AUTH_TOKEN');
    this.verifyServiceSid = this.config.getOrThrow<string>(
      'TWILIO_VERIFY_SERVICE_SID',
    );

    this.client = new Twilio(sid, token);
  }

  startSms(phone: string) {
    return this.client.verify.v2
      .services(this.verifyServiceSid)
      .verifications.create({ to: phone, channel: 'sms' });
  }

  checkCode(phone: string, code: string) {
    return this.client.verify.v2
      .services(this.verifyServiceSid)
      .verificationChecks.create({ to: phone, code });
  }
}

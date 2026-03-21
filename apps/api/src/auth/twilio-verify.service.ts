import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Twilio } from 'twilio';

@Injectable()
export class TwilioVerifyService {
  private readonly logger = new Logger(TwilioVerifyService.name);
  private client: Twilio | null = null;
  private verifyServiceSid: string | null = null;
  private readonly mockMode: boolean;

  constructor(private readonly config: ConfigService) {
    const sid = this.config.get<string>('TWILIO_ACCOUNT_SID');
    const token = this.config.get<string>('TWILIO_AUTH_TOKEN');
    const vsid = this.config.get<string>('TWILIO_VERIFY_SERVICE_SID');

    if (sid && token && vsid) {
      this.client = new Twilio(sid, token);
      this.verifyServiceSid = vsid;
      this.mockMode = false;
    } else {
      this.mockMode = true;
      this.logger.warn(
        'Twilio env not set — using mock SMS (any flow using phone-start still returns ok; checkCode accepts SMS_DEV_MOCK_CODE or 111111)',
      );
    }
  }

  startSms(phone: string) {
    if (this.mockMode) {
      return Promise.resolve({ sid: 'mock-sms' });
    }
    return this.client!.verify.v2
      .services(this.verifyServiceSid!)
      .verifications.create({ to: phone, channel: 'sms' });
  }

  checkCode(phone: string, code: string) {
    if (this.mockMode) {
      const expected =
        this.config.get<string>('SMS_DEV_MOCK_CODE') ?? '111111';
      return Promise.resolve({ valid: code === expected });
    }
    return this.client!.verify.v2
      .services(this.verifyServiceSid!)
      .verificationChecks.create({ to: phone, code });
  }
}

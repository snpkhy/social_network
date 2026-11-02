import { IsIn, IsPhoneNumber, IsString, Matches } from 'class-validator';
import {
  PHONE_VERIFICATION_PURPOSES,
  type PhoneVerificationPurpose,
} from '../phone-verification.service';
import { E164_PHONE } from './phone.validation';

export class PhoneVerifyDto {
  @IsPhoneNumber()
  @Matches(E164_PHONE, { message: 'phone must be in E.164 format' })
  phone!: string;

  @IsString()
  @Matches(/^\d{4,10}$/)
  code!: string;

  @IsIn(PHONE_VERIFICATION_PURPOSES)
  purpose!: PhoneVerificationPurpose;
}

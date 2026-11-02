import { IsPhoneNumber, Matches } from 'class-validator';
import { E164_PHONE } from './phone.validation';

export class PhoneStartDto {
  @IsPhoneNumber()
  @Matches(E164_PHONE, { message: 'phone must be in E.164 format' })
  phone!: string;
}

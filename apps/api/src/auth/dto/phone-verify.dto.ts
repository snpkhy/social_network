import { IsPhoneNumber, IsString, Matches } from 'class-validator';

export class PhoneVerifyDto {
  @IsPhoneNumber()
  phone!: string;

  @IsString()
  @Matches(/^\d{4,10}$/)
  code!: string;
}

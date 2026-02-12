import { IsString, Matches } from 'class-validator';

export class PhoneVerifyDto {
  @IsString()
  @Matches(/^\+\d{8,15}$/)
  phone!: string;

  @IsString()
  @Matches(/^\d{4,10}$/)
  code!: string;
}

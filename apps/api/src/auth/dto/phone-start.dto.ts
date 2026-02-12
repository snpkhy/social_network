import { IsString, Matches } from 'class-validator';

export class PhoneStartDto {
  @IsString()
  @Matches(/^\+\d{8,15}$/) // E.164
  phone!: string;
}

import { IsPhoneNumber } from 'class-validator';

export class PhoneStartDto {
  @IsPhoneNumber()
  phone!: string;
}

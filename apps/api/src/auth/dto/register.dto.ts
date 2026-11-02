import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { RegisterDto } from '@repo/types';

// verificationToken — з POST /auth/phone-verify (purpose: register). Поки необов'язковий,
// щоб сьогоднішній веб реєструвався без нього; обов'язковим його робить план A3b.
export class RegisterRequestDto extends RegisterDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  verificationToken?: string;
}

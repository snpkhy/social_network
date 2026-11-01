import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

// Нативні клієнти передають refresh token у тілі; веб — лише cookie, тіло порожнє.
export class RefreshDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  refreshToken?: string;
}

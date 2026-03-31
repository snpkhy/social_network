import { IsIn, IsString, MinLength } from 'class-validator';

export class UpdateEncryptionKeyDto {
  @IsString()
  @MinLength(32)
  publicKey!: string;

  @IsString()
  @IsIn(['RSA-OAEP-3072-SHA-256'])
  algorithm!: string;

  @IsString()
  @MinLength(16)
  fingerprint!: string;
}

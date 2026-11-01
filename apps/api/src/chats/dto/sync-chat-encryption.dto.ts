import {
  ArrayMinSize,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class WrappedChatKeyDto {
  @IsUUID('4')
  userId!: string;

  @IsString()
  @MinLength(32)
  wrappedKey!: string;

  // Fingerprint of the public key the client wrapped for. Optional only for web
  // tabs from the previous deploy: without it the envelope is stored with `null`.
  @IsOptional()
  @IsString()
  @MinLength(16)
  @MaxLength(128)
  recipientKeyFingerprint?: string;
}

export class SyncChatEncryptionDto {
  @IsInt()
  @Min(1)
  keyVersion!: number;

  @IsString()
  @IsIn(['AES-GCM-256'])
  algorithm!: string;

  @ValidateNested({ each: true })
  @Type(() => WrappedChatKeyDto)
  @ArrayMinSize(1)
  wrappedKeys!: WrappedChatKeyDto[];
}

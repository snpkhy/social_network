import {
  ArrayMinSize,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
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

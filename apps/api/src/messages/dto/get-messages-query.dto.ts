import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const DEFAULT_MESSAGE_PAGE_SIZE = 50;
export const MAX_MESSAGE_PAGE_SIZE = 100;

// `before`, `after` і `around` взаємовиключні — це перевіряє сервіс після
// перевірки членства.
export class GetMessagesQueryDto {
  // Непрозорий курсор з `nextCursor` попередньої сторінки (старші повідомлення).
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  before?: string;

  // Непрозорий курсор з `prevCursor` (новіші повідомлення).
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  after?: string;

  // Id повідомлення, навколо якого повернути сторінку.
  @IsOptional()
  @IsUUID()
  around?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_MESSAGE_PAGE_SIZE)
  limit?: number;
}

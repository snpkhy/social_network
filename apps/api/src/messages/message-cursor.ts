import { BadRequestException } from '@nestjs/common';
import { isUUID } from 'class-validator';

export type MessageCursor = {
  createdAt: Date;
  id: string;
};

// Курсор — пара (createdAt, id), закодована в base64url. Для клієнтів це
// непрозорий рядок: формат може змінитися без зміни контракту.
export function encodeMessageCursor(cursor: MessageCursor): string {
  return Buffer.from(
    `${cursor.createdAt.toISOString()}|${cursor.id}`,
    'utf8',
  ).toString('base64url');
}

export function decodeMessageCursor(value: string): MessageCursor {
  const decoded = Buffer.from(value, 'base64url').toString('utf8');
  const separatorIndex = decoded.indexOf('|');
  const createdAtRaw = decoded.slice(0, separatorIndex);
  const id = decoded.slice(separatorIndex + 1);
  const createdAt = new Date(createdAtRaw);

  if (
    separatorIndex <= 0 ||
    Number.isNaN(createdAt.getTime()) ||
    createdAt.toISOString() !== createdAtRaw ||
    !isUUID(id)
  ) {
    throw new BadRequestException('Invalid cursor');
  }

  return { createdAt, id };
}

import { ConflictException } from '@nestjs/common';

export const CHAT_REKEY_REQUIRED = 'chat_rekey_required';

/**
 * 409 for an encrypted write (or a key sync) under a chat key that some member
 * can no longer open: their envelope is missing or was wrapped for a key they
 * replaced. The client creates a new key version and retries once.
 */
export class ChatRekeyRequiredException extends ConflictException {
  constructor() {
    super({
      statusCode: 409,
      error: 'Conflict',
      code: CHAT_REKEY_REQUIRED,
      message: 'The chat key must be rotated before encrypting',
    });
  }
}

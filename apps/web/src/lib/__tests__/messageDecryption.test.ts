import { describe, it, expect, vi, beforeEach } from 'vitest';
import { decryptMessagePayload } from '@/lib/e2ee';
import { decryptMessageWithReplyPreview } from '../messageDecryption';
import type { Message } from '@repo/client-core';

vi.mock('@/lib/e2ee', () => ({
  decryptMessagePayload: vi.fn(),
}));

const decryptMock = vi.mocked(decryptMessagePayload);

const baseMessage: Message = {
  id: 'm2',
  chatId: 'chat-1',
  senderId: 'user-1',
  encryptedPayload: 'cipher-m2',
  encryptionIv: 'iv-m2',
  keyVersion: 1,
  createdAt: '2026-11-01T10:00:00.000Z',
};

describe('decryptMessageWithReplyPreview', () => {
  beforeEach(() => {
    decryptMock.mockReset();
    decryptMock.mockImplementation(async (_chat, message) => ({
      ...message,
      text: `plain:${message.encryptedPayload}`,
    }));
  });

  it('decrypts only the message when there is no encrypted reply quote', async () => {
    const result = await decryptMessageWithReplyPreview('chat-1', baseMessage, 'user-1');

    expect(result.text).toBe('plain:cipher-m2');
    expect(decryptMock).toHaveBeenCalledTimes(1);
  });

  it('decrypts the reply quote with its own chat id and key version', async () => {
    const message: Message = {
      ...baseMessage,
      replyToMessageId: 'm1',
      replyToMessage: {
        id: 'm1',
        chatId: 'chat-1',
        senderId: 'user-2',
        text: null,
        encryptedPayload: 'cipher-m1',
        encryptionIv: 'iv-m1',
        keyVersion: 2,
        createdAt: '2026-11-01T09:00:00.000Z',
      },
    };

    const result = await decryptMessageWithReplyPreview('chat-1', message, 'user-1');

    expect(result.text).toBe('plain:cipher-m2');
    expect(result.replyToMessage?.text).toBe('plain:cipher-m1');
    expect(decryptMock).toHaveBeenCalledWith(
      'chat-1',
      expect.objectContaining({
        id: 'm1',
        chatId: 'chat-1',
        encryptedPayload: 'cipher-m1',
        encryptionIv: 'iv-m1',
        keyVersion: 2,
      }),
      'user-1',
    );
  });

  it('leaves a deleted reply quote (no ciphertext) as it is', async () => {
    const replyToMessage = {
      id: 'm1',
      senderId: 'user-2',
      text: null,
      encryptedPayload: null,
      deletedAt: '2026-11-01T09:30:00.000Z',
      createdAt: '2026-11-01T09:00:00.000Z',
    };

    const result = await decryptMessageWithReplyPreview(
      'chat-1',
      { ...baseMessage, replyToMessageId: 'm1', replyToMessage },
      'user-1',
    );

    expect(result.replyToMessage).toBe(replyToMessage);
    expect(decryptMock).toHaveBeenCalledTimes(1);
  });
});

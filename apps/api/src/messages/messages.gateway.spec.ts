import { MessagesGateway } from './messages.gateway';
import { ChatRekeyRequiredException } from 'src/chats/chat-rekey-required.exception';

describe('MessagesGateway sendMessage', () => {
  const messagesService = { createMessage: jest.fn() };
  const socketAuthService = {
    authenticate: jest.fn().mockResolvedValue({ id: 'user-1' }),
  };
  const chatsService = {
    getChatMemberIds: jest.fn().mockResolvedValue(['user-1', 'user-2']),
  };
  const realtimeService = { emitNewMessage: jest.fn() };
  const client = { emit: jest.fn() };

  const gateway = new MessagesGateway(
    messagesService as any,
    socketAuthService as any,
    chatsService as any,
    realtimeService as any,
  );

  const body = {
    chatId: 'chat-1',
    encryptedPayload: 'cipher',
    encryptionIv: 'iv',
    keyVersion: 1,
    tempId: 'temp-1',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(gateway['logger'], 'error').mockImplementation(() => undefined);
  });

  it('broadcasts a stored message and returns it as the ack', async () => {
    messagesService.createMessage.mockResolvedValue({ id: 'message-1' });

    const result = await gateway.handleSendMessage(body, client as any);

    expect(result).toEqual({ id: 'message-1' });
    expect(realtimeService.emitNewMessage).toHaveBeenCalledWith(
      'chat-1',
      ['user-1', 'user-2'],
      { id: 'message-1' },
    );
    expect(client.emit).not.toHaveBeenCalled();
  });

  it('reports a stale chat key as messageSendFailed chat_rekey_required', async () => {
    messagesService.createMessage.mockRejectedValue(
      new ChatRekeyRequiredException(),
    );

    await gateway.handleSendMessage(body, client as any);

    expect(client.emit).toHaveBeenCalledWith('messageSendFailed', {
      chatId: 'chat-1',
      tempId: 'temp-1',
      code: 'chat_rekey_required',
    });
    expect(realtimeService.emitNewMessage).not.toHaveBeenCalled();
  });

  it('reports any other failure as send_failed and never echoes a non-string tempId', async () => {
    messagesService.createMessage.mockRejectedValue(new Error('db down'));

    await gateway.handleSendMessage(
      { ...body, tempId: { evil: true } as unknown as string },
      client as any,
    );

    expect(client.emit).toHaveBeenCalledWith('messageSendFailed', {
      chatId: 'chat-1',
      tempId: undefined,
      code: 'send_failed',
    });
  });
});

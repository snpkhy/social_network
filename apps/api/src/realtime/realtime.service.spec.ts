import type { Server } from 'socket.io';
import { RealtimeService } from './realtime.service';

describe('RealtimeService.disconnectSession', () => {
  it('disconnects only the sockets of the given session in the user room', async () => {
    const socket = (sessionId?: string) => ({
      data: sessionId ? { user: { id: 'user-1', sessionId } } : {},
      disconnect: jest.fn(),
    });
    const revoked = socket('session-1');
    const otherDevice = socket('session-2');
    const unauthenticated = socket();
    const inRoom = jest.fn().mockReturnValue({
      fetchSockets: () =>
        Promise.resolve([revoked, otherDevice, unauthenticated]),
    });
    const service = new RealtimeService();
    service.registerServer({ in: inRoom } as unknown as Server);

    await service.disconnectSession('user-1', 'session-1');

    expect(inRoom).toHaveBeenCalledWith('user-1');
    expect(revoked.disconnect).toHaveBeenCalledWith(true);
    expect(otherDevice.disconnect).not.toHaveBeenCalled();
    expect(unauthenticated.disconnect).not.toHaveBeenCalled();
  });
});

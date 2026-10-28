import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from 'src/prisma/prisma.service';
import { RealtimeService } from './realtime.service';
import { UserPresenceService } from './user-presence.service';

describe('UserPresenceService', () => {
  let service: UserPresenceService;
  let prisma: {
    user: {
      update: jest.Mock;
    };
  };
  let realtimeService: {
    emitUserOnline: jest.Mock;
    emitUserOffline: jest.Mock;
  };

  beforeEach(async () => {
    jest.useFakeTimers();

    prisma = {
      user: {
        update: jest.fn().mockResolvedValue(undefined),
      },
    };
    realtimeService = {
      emitUserOnline: jest.fn(),
      emitUserOffline: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserPresenceService,
        { provide: PrismaService, useValue: prisma },
        { provide: RealtimeService, useValue: realtimeService },
      ],
    }).compile();

    service = module.get<UserPresenceService>(UserPresenceService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('marks the user online only for the first socket connection', async () => {
    await service.registerConnection('user-1', 'socket-1');
    await service.registerConnection('user-1', 'socket-2');

    expect(prisma.user.update).toHaveBeenCalledTimes(1);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { online: true },
    });
    expect(realtimeService.emitUserOnline).toHaveBeenCalledTimes(1);
  });

  it('marks the user offline after the last socket disconnect delay', async () => {
    await service.registerConnection('user-1', 'socket-1');

    service.scheduleDisconnect('user-1', 'socket-1');
    jest.advanceTimersByTime(2000);
    await Promise.resolve();

    expect(realtimeService.emitUserOffline).toHaveBeenCalledWith('user-1');
    expect(prisma.user.update).toHaveBeenLastCalledWith({
      where: { id: 'user-1' },
      data: expect.objectContaining({
        online: false,
        lastSeen: expect.any(Date),
      }),
    });
  });

  it('keeps the user online when they reconnect before the offline timer fires', async () => {
    await service.registerConnection('user-1', 'socket-1');

    service.scheduleDisconnect('user-1', 'socket-1');
    jest.advanceTimersByTime(1000);
    await service.registerConnection('user-1', 'socket-2');
    jest.advanceTimersByTime(2000);
    await Promise.resolve();

    expect(realtimeService.emitUserOffline).not.toHaveBeenCalled();
    expect(prisma.user.update).toHaveBeenCalledTimes(1);
  });
});

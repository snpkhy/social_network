import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { ChatsController } from '../src/chats/chats.controller';
import { ChatsService } from '../src/chats/chats.service';
import { RealtimeService } from '../src/realtime/realtime.service';
import { JwtAuthGuard } from '../src/auth/auth.guard';

describe('ChatsController (e2e)', () => {
  let app: INestApplication<App>;
  let chatsService: {
    markAsRead: jest.Mock;
    getOrCreateDirectChat: jest.Mock;
    getTotalUnreadCount: jest.Mock;
    getUserChats: jest.Mock;
  };
  let realtimeService: {
    emitNewChat: jest.Mock;
  };

  beforeEach(async () => {
    chatsService = {
      markAsRead: jest.fn(),
      getOrCreateDirectChat: jest.fn(),
      getTotalUnreadCount: jest.fn(),
      getUserChats: jest.fn(),
    };
    realtimeService = {
      emitNewChat: jest.fn(),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [ChatsController],
      providers: [
        {
          provide: ChatsService,
          useValue: chatsService,
        },
        {
          provide: RealtimeService,
          useValue: realtimeService,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: any) => {
          const req = context.switchToHttp().getRequest();
          req.user = { id: 'user-1', phone: '+380501112233' };
          return true;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /chats/:chatId/read marks the authenticated user chat as read', async () => {
    chatsService.markAsRead.mockResolvedValue({
      chatId: 'chat-1',
      lastReadAt: '2026-03-31T20:00:00.000Z',
    });

    const response = await request(app.getHttpAdapter().getInstance())
      .post('/chats/chat-1/read')
      .expect(201);

    expect(response.body).toEqual({
      chatId: 'chat-1',
      lastReadAt: '2026-03-31T20:00:00.000Z',
    });
    expect(chatsService.markAsRead).toHaveBeenCalledWith('chat-1', 'user-1');
  });

  it('POST /chats/direct broadcasts a new chat only when one is created', async () => {
    chatsService.getOrCreateDirectChat.mockResolvedValue({
      created: true,
      chat: { id: 'chat-2' },
    });

    const response = await request(app.getHttpAdapter().getInstance())
      .post('/chats/direct')
      .send({ userId: 'user-2' })
      .expect(201);

    expect(response.body).toEqual({ id: 'chat-2' });
    expect(realtimeService.emitNewChat).toHaveBeenCalledWith(
      ['user-1', 'user-2'],
      { id: 'chat-2' },
    );
  });
});

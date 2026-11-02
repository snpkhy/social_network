import { randomInt, randomUUID } from 'crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { MessagesController } from '../src/messages/messages.controller';
import { MessagesService } from '../src/messages/messages.service';
import { PinnedMessagesService } from '../src/messages/pinned-messages.service';
import { ChatsService } from '../src/chats/chats.service';
import { RealtimeService } from '../src/realtime/realtime.service';
import { JwtAuthGuard } from '../src/auth/auth.guard';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';

// Справжня PostgreSQL (DATABASE_URL з env або apps/api/.env): курсор має
// збігатися з порядком, який дає база, а не мок.
describe('GET /messages/:chatId history pagination (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const runId = randomUUID().slice(0, 8);
  const phoneSuffix = String(randomInt(100000, 999999));
  const memberId = randomUUID();
  const peerId = randomUUID();
  const outsiderId = randomUUID();
  const chatId = randomUUID();
  const foreignChatId = randomUUID();
  let deletedMessageId: string;
  let foreignMessageId: string;

  const TOTAL_MESSAGES = 120;
  const SAME_MILLISECOND_GROUP = 3;

  const http = () => request(app.getHttpAdapter().getInstance());

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: ['.env', 'apps/api/.env'],
        }),
        PrismaModule,
      ],
      controllers: [MessagesController],
      providers: [
        MessagesService,
        PinnedMessagesService,
        ChatsService,
        { provide: RealtimeService, useValue: {} },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: any) => {
          const req = context.switchToHttp().getRequest();
          req.user = { id: req.headers['x-test-user'], phone: '+380000000000' };
          return true;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ transform: true, whitelist: true }),
    );
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.user.createMany({
      data: [memberId, peerId, outsiderId].map((id, index) => ({
        id,
        username: `a4a_${runId}_${index}`,
        phone: `+38099${phoneSuffix}${index}`,
        passwordHash: 'not-a-real-hash',
      })),
    });
    await prisma.chat.create({
      data: {
        id: chatId,
        members: { create: [{ userId: memberId }, { userId: peerId }] },
      },
    });

    // Групи по 3 повідомлення з однаковим createdAt (до мілісекунди) —
    // курсор лише за часом пропускав би або повторював їх.
    const base = Date.UTC(2026, 10, 1, 10, 0, 0);
    await prisma.message.createMany({
      data: Array.from({ length: TOTAL_MESSAGES }, (_, index) => ({
        id: randomUUID(),
        chatId,
        senderId: index % 2 === 0 ? memberId : peerId,
        encryptedPayload: `payload-${index}`,
        encryptionIv: 'iv',
        encryptionVersion: 1,
        keyVersion: 1,
        createdAt: new Date(
          base + Math.floor(index / SAME_MILLISECOND_GROUP) * 1000,
        ),
      })),
    });

    const deleted = await prisma.message.create({
      data: {
        chatId,
        senderId: memberId,
        deletedAt: new Date(),
        createdAt: new Date(base + 5000),
      },
    });
    deletedMessageId = deleted.id;

    // Чат, у якому member не бере участі: його повідомлення не має
    // відкриватися через `around` у чаті member.
    await prisma.chat.create({
      data: {
        id: foreignChatId,
        members: { create: [{ userId: peerId }, { userId: outsiderId }] },
      },
    });
    const foreign = await prisma.message.create({
      data: {
        chatId: foreignChatId,
        senderId: peerId,
        encryptedPayload: 'foreign',
        encryptionIv: 'iv',
        encryptionVersion: 1,
        keyVersion: 1,
      },
    });
    foreignMessageId = foreign.id;
  });

  afterAll(async () => {
    await prisma.chat.deleteMany({
      where: { id: { in: [chatId, foreignChatId] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [memberId, peerId, outsiderId] } },
    });
    await app.close();
  });

  it('returns the newest 50 messages first with a cursor', async () => {
    const response = await http()
      .get(`/messages/${chatId}`)
      .set('x-test-user', memberId)
      .expect(200);

    const expected = await prisma.message.findMany({
      where: { chatId, deletedAt: null },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 50,
      select: { id: true },
    });

    expect(response.body.items).toHaveLength(50);
    expect(response.body.items.map((m: { id: string }) => m.id)).toEqual(
      expected.map((m) => m.id),
    );
    expect(typeof response.body.nextCursor).toBe('string');
  });

  it('walks every page without skipping or repeating messages that share a createdAt', async () => {
    // 7 не ділить групи по 3, тож межі сторінок падають усередину груп.
    const pageSize = 7;
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;

    do {
      const response = await http()
        .get(`/messages/${chatId}`)
        .query({ limit: pageSize, ...(cursor ? { before: cursor } : {}) })
        .set('x-test-user', memberId)
        .expect(200);

      const items = response.body.items as Array<{ id: string }>;
      expect(items.length).toBeLessThanOrEqual(pageSize);
      seen.push(...items.map((m) => m.id));
      cursor = response.body.nextCursor;
      pages += 1;
      if (cursor) {
        expect(items).toHaveLength(pageSize);
      }
    } while (cursor && pages < 100);

    const expected = await prisma.message.findMany({
      where: { chatId, deletedAt: null },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true },
    });

    expect(pages).toBe(Math.ceil(TOTAL_MESSAGES / pageSize));
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen).toEqual(expected.map((m) => m.id));
    expect(seen).not.toContain(deletedMessageId);
  });

  it('returns a short last page with nextCursor null', async () => {
    const pageSizes: number[] = [];
    let cursor: string | null = null;

    do {
      const response = await http()
        .get(`/messages/${chatId}`)
        .query(cursor ? { before: cursor } : {})
        .set('x-test-user', memberId)
        .expect(200);
      pageSizes.push(response.body.items.length);
      cursor = response.body.nextCursor;
    } while (cursor && pageSizes.length < 10);

    expect(pageSizes).toEqual([50, 50, 20]);
    expect(cursor).toBeNull();
  });

  it('returns nextCursor null when the page is exactly the rest of the chat', async () => {
    const response = await http()
      .get(`/messages/${chatId}`)
      .query({ limit: 100 })
      .set('x-test-user', memberId)
      .expect(200);
    const rest = await http()
      .get(`/messages/${chatId}`)
      .query({ limit: TOTAL_MESSAGES - 100, before: response.body.nextCursor })
      .set('x-test-user', memberId)
      .expect(200);

    expect(rest.body.items).toHaveLength(TOTAL_MESSAGES - 100);
    expect(rest.body.nextCursor).toBeNull();
  });

  it('refuses a user who is not a member of the chat', async () => {
    const response = await http()
      .get(`/messages/${chatId}`)
      .set('x-test-user', outsiderId)
      .expect(403);

    expect(response.body.items).toBeUndefined();
  });

  it('refuses a non-member even with a valid cursor', async () => {
    const page = await http()
      .get(`/messages/${chatId}`)
      .query({ limit: 5 })
      .set('x-test-user', memberId)
      .expect(200);

    await http()
      .get(`/messages/${chatId}`)
      .query({ before: page.body.nextCursor })
      .set('x-test-user', outsiderId)
      .expect(403);
  });

  it.each([['0'], ['101'], ['abc'], ['1.5']])(
    'rejects limit=%s',
    async (limit) => {
      await http()
        .get(`/messages/${chatId}`)
        .query({ limit })
        .set('x-test-user', memberId)
        .expect(400);
    },
  );

  it.each([['not-a-cursor'], ['']])(
    'rejects a malformed cursor %j',
    async (before) => {
      await http()
        .get(`/messages/${chatId}`)
        .query({ before })
        .set('x-test-user', memberId)
        .expect(400);
    },
  );

  describe('around=<messageId>', () => {
    let allIds: string[];

    beforeAll(async () => {
      const all = await prisma.message.findMany({
        where: { chatId, deletedAt: null },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { id: true },
      });
      allIds = all.map((m) => m.id);
    });

    const getAround = (index: number, limit?: number) =>
      http()
        .get(`/messages/${chatId}`)
        .query({ around: allIds[index], ...(limit ? { limit } : {}) })
        .set('x-test-user', memberId);

    const ids = (body: { items: Array<{ id: string }> }) =>
      body.items.map((m) => m.id);

    it('returns the window around a message in the middle, newest first', async () => {
      // Індекс 61 — усередині групи з однаковим createdAt.
      const response = await getAround(61, 11).expect(200);

      expect(ids(response.body)).toEqual(allIds.slice(56, 67));
      expect(typeof response.body.nextCursor).toBe('string');
      expect(typeof response.body.prevCursor).toBe('string');
    });

    it('walks from the window to both ends without skipping or repeating', async () => {
      const window = await getAround(61, 7).expect(200);
      const seen = ids(window.body);

      let before: string | null = window.body.nextCursor;
      while (before) {
        const page = await http()
          .get(`/messages/${chatId}`)
          .query({ before, limit: 7 })
          .set('x-test-user', memberId)
          .expect(200);
        seen.push(...ids(page.body));
        before = page.body.nextCursor;
      }

      let after: string | null = window.body.prevCursor;
      while (after) {
        const page = await http()
          .get(`/messages/${chatId}`)
          .query({ after, limit: 7 })
          .set('x-test-user', memberId)
          .expect(200);
        expect(page.body.items.length).toBeLessThanOrEqual(7);
        seen.unshift(...ids(page.body));
        after = page.body.prevCursor;
      }

      expect(seen).toEqual(allIds);
    });

    it('fills from older messages near the newest end', async () => {
      const response = await getAround(1).expect(200);

      expect(ids(response.body)).toEqual(allIds.slice(0, 50));
      expect(response.body.prevCursor).toBeNull();
      expect(typeof response.body.nextCursor).toBe('string');
    });

    it('fills from newer messages near the oldest end', async () => {
      const last = allIds.length - 1;
      const response = await getAround(last - 2).expect(200);

      expect(ids(response.body)).toEqual(allIds.slice(last - 49));
      expect(response.body.nextCursor).toBeNull();
      expect(typeof response.body.prevCursor).toBe('string');
    });

    it('returns the newest message with prevCursor null', async () => {
      const response = await getAround(0, 5).expect(200);

      expect(ids(response.body)).toEqual(allIds.slice(0, 5));
      expect(response.body.prevCursor).toBeNull();
    });

    it.each([
      ['a deleted message', () => deletedMessageId],
      ['a message of another chat', () => foreignMessageId],
      ['an unknown id', () => randomUUID()],
    ])('returns 404 for %s', async (_label, messageId) => {
      const response = await http()
        .get(`/messages/${chatId}`)
        .query({ around: messageId() })
        .set('x-test-user', memberId)
        .expect(404);

      expect(response.body.items).toBeUndefined();
    });

    it('refuses a non-member before looking at the message', async () => {
      await http()
        .get(`/messages/${chatId}`)
        .query({ around: allIds[10] })
        .set('x-test-user', outsiderId)
        .expect(403);
    });

    it('rejects a non-uuid id', async () => {
      await http()
        .get(`/messages/${chatId}`)
        .query({ around: 'not-a-uuid' })
        .set('x-test-user', memberId)
        .expect(400);
    });

    it('rejects around together with before', async () => {
      const page = await http()
        .get(`/messages/${chatId}`)
        .query({ limit: 5 })
        .set('x-test-user', memberId)
        .expect(200);

      await http()
        .get(`/messages/${chatId}`)
        .query({ around: allIds[10], before: page.body.nextCursor })
        .set('x-test-user', memberId)
        .expect(400);
    });
  });
});

import { randomInt, randomUUID } from 'crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { ChatsController } from '../src/chats/chats.controller';
import { ChatsService } from '../src/chats/chats.service';
import { MessagesController } from '../src/messages/messages.controller';
import { MessagesService } from '../src/messages/messages.service';
import { PinnedMessagesService } from '../src/messages/pinned-messages.service';
import { RealtimeService } from '../src/realtime/realtime.service';
import { JwtAuthGuard } from '../src/auth/auth.guard';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';

// Справжня PostgreSQL (DATABASE_URL з env або apps/api/.env): перевіряємо,
// що envelopes, rekeyRequired і 409 працюють на реальних рядках.
describe('Chat key envelopes (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const runId = randomUUID().slice(0, 8);
  const phoneSuffix = String(randomInt(100000, 999999));
  const aliceId = randomUUID();
  const bobId = randomUUID();
  const outsiderId = randomUUID();
  const chatId = randomUUID();
  const wrapped = (label: string) => `${label}-${'w'.repeat(40)}`;

  const http = () => request(app.getHttpAdapter().getInstance());
  const as = (userId: string) => ({ 'x-test-user': userId });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: ['.env', 'apps/api/.env'],
        }),
        PrismaModule,
      ],
      controllers: [ChatsController, MessagesController],
      providers: [
        ChatsService,
        MessagesService,
        PinnedMessagesService,
        {
          provide: RealtimeService,
          useValue: {
            emitChatKeyUpdated: jest.fn(),
            emitMessageUpdated: jest.fn(),
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: any) => {
          const req = context.switchToHttp().getRequest();
          req.user = {
            id: req.headers['x-test-user'],
            phone: '+380000000000',
          };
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
      data: [aliceId, bobId, outsiderId].map((id, index) => ({
        id,
        username: `a6a_${runId}_${index}`,
        phone: `+38098${phoneSuffix}${index}`,
        passwordHash: 'not-a-real-hash',
        encryptionPublicKey: `spki-${index}`,
        encryptionPublicKeyAlgorithm: 'RSA-OAEP-3072-SHA-256',
        encryptionKeyFingerprint: `fp-${index}-v1-0123456789abcdef`,
      })),
    });
    // Версія 1 — як до міграції: envelopes без fingerprint (null).
    await prisma.chat.create({
      data: {
        id: chatId,
        activeKeyVersion: 1,
        members: { create: [{ userId: aliceId }, { userId: bobId }] },
      },
    });
    await prisma.chatKeyEnvelope.createMany({
      data: [aliceId, bobId].map((userId) => ({
        chatId,
        userId,
        createdByUserId: aliceId,
        keyVersion: 1,
        wrappedKey: wrapped(`v1-${userId}`),
        algorithm: 'AES-GCM-256',
      })),
    });
  });

  afterAll(async () => {
    await prisma.chat.deleteMany({ where: { id: chatId } });
    await prisma.user.deleteMany({
      where: { id: { in: [aliceId, bobId, outsiderId] } },
    });
    await app.close();
  });

  const fingerprint = async (userId: string) =>
    (
      await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { encryptionKeyFingerprint: true },
      })
    ).encryptionKeyFingerprint as string;

  const syncBody = async (keyVersion: number) => ({
    keyVersion,
    algorithm: 'AES-GCM-256',
    wrappedKeys: [
      {
        userId: aliceId,
        wrappedKey: wrapped(`v${keyVersion}-alice`),
        recipientKeyFingerprint: await fingerprint(aliceId),
      },
      {
        userId: bobId,
        wrappedKey: wrapped(`v${keyVersion}-bob`),
        recipientKeyFingerprint: await fingerprint(bobId),
      },
    ],
  });

  const sendEdit = (messageId: string, keyVersion: number) =>
    http()
      .patch(`/messages/${messageId}`)
      .set(as(aliceId))
      .send({ encryptedPayload: 'cipher', encryptionIv: 'iv', keyVersion });

  let messageId: string;

  it('legacy envelopes (null fingerprint): rekeyRequired, but writes are still accepted', async () => {
    const chat = await http().get(`/chats/${chatId}`).set(as(aliceId));
    expect(chat.status).toBe(200);
    expect(chat.body.rekeyRequired).toBe(true);

    const message = await prisma.message.create({
      data: {
        chatId,
        senderId: aliceId,
        encryptedPayload: 'old',
        encryptionIv: 'iv',
        encryptionVersion: 1,
        keyVersion: 1,
      },
    });
    messageId = message.id;

    await sendEdit(messageId, 1).expect(200);
  });

  it('re-key with fingerprints clears rekeyRequired; every version stays reachable', async () => {
    await http()
      .post(`/chats/${chatId}/encryption/sync`)
      .set(as(aliceId))
      .send(await syncBody(2))
      .expect(201)
      .expect((res) => {
        expect(res.body.activeKeyVersion).toBe(2);
        expect(res.body.rekeyRequired).toBe(false);
        expect(res.body.myChatKey.keyVersion).toBe(2);
      });

    const list = await http().get('/chats').set(as(bobId)).expect(200);
    const listed = list.body.find((chat: { id: string }) => chat.id === chatId);
    expect(listed.rekeyRequired).toBe(false);
    // Список чатів, як і раніше, несе лише найновіший envelope.
    expect(listed.myChatKey.keyVersion).toBe(2);

    const envelopes = await http()
      .get(`/chats/${chatId}/key-envelopes`)
      .set(as(bobId))
      .expect(200);
    expect(envelopes.body).toEqual([
      {
        keyVersion: 1,
        wrappedKey: wrapped(`v1-${bobId}`),
        recipientKeyFingerprint: null,
      },
      {
        keyVersion: 2,
        wrappedKey: wrapped('v2-bob'),
        recipientKeyFingerprint: await fingerprint(bobId),
      },
    ]);
  });

  it('refuses the envelope list to a non-member', async () => {
    await http()
      .get(`/chats/${chatId}/key-envelopes`)
      .set(as(outsiderId))
      .expect(403);
  });

  it('after a member replaces their key: rekeyRequired, 409 on writes and on a stale sync', async () => {
    const staleSync = await syncBody(3);
    await prisma.user.update({
      where: { id: bobId },
      data: {
        encryptionPublicKey: 'spki-bob-v2',
        encryptionKeyFingerprint: `fp-bob-v2-${runId}-0123456789`,
      },
    });

    const chat = await http().get(`/chats/${chatId}`).set(as(aliceId));
    expect(chat.body.rekeyRequired).toBe(true);

    const edit = await sendEdit(messageId, 2).expect(409);
    expect(edit.body).toMatchObject({ code: 'chat_rekey_required' });

    // Envelope для версії 1 має null fingerprint — його API не відхиляє.
    await sendEdit(messageId, 1).expect(200);

    const sync = await http()
      .post(`/chats/${chatId}/encryption/sync`)
      .set(as(aliceId))
      .send(staleSync)
      .expect(409);
    expect(sync.body).toMatchObject({ code: 'chat_rekey_required' });

    // Після перезавантаження ключів re-key проходить, і запис знову дозволено.
    await http()
      .post(`/chats/${chatId}/encryption/sync`)
      .set(as(aliceId))
      .send(await syncBody(3))
      .expect(201)
      .expect((res) => expect(res.body.rekeyRequired).toBe(false));
    await sendEdit(messageId, 3).expect(200);
  });

  it('rejects a write under a version that has no envelopes', async () => {
    await sendEdit(messageId, 7).expect(409);
  });
});

import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { createHash } from 'node:crypto';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { RateLimitGuard } from '../src/auth/rate-limit.guard';
import { PrismaService } from '../src/prisma/prisma.service';

// Справжня PostgreSQL (як у CI-джобі "API e2e"): ротація, reuse detection і
// відкликання перевіряються на рядках Session, а не на моках.
const USERNAME_PREFIX = 'e2e_sessions_';
const PASSWORD = 'StrongPass123';

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

const randomDigits = (length: number) =>
  Array.from({ length }, () => Math.floor(Math.random() * 10)).join('');

const cookieValue = (response: request.Response, name: string) => {
  const cookies = (response.headers['set-cookie'] as unknown as string[]) ?? [];
  const cookie = cookies.find((c) => c.startsWith(`${name}=`));
  return cookie?.split(';')[0].slice(name.length + 1);
};

describe('Sessions (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let refreshSecret: string;

  const http = () => request(app.getHttpAdapter().getInstance());

  const newAccount = () => ({
    phone: `+38050${randomDigits(7)}`,
    username: `${USERNAME_PREFIX}${randomDigits(10)}`,
    password: PASSWORD,
  });

  const sessionOf = (refreshToken: string) => {
    const { sid } = jwtService.decode<{ sid: string }>(refreshToken);
    return prisma.session.findUniqueOrThrow({ where: { id: sid } });
  };

  const registerNative = async () => {
    const response = await http()
      .post('/auth/register')
      .set('X-Client', 'mobile')
      .set('User-Agent', 'e2e-phone')
      .send(newAccount())
      .expect(201);
    return response.body as {
      accessToken: string;
      refreshToken: string;
      user: { id: string; phone: string };
    };
  };

  const refreshNative = (refreshToken: string) =>
    http().post('/auth/refresh').send({ refreshToken });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(RateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    await app.init();

    prisma = app.get(PrismaService);
    jwtService = app.get(JwtService);
    refreshSecret = app
      .get(ConfigService)
      .getOrThrow<string>('JWT_REFRESH_SECRET');
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { username: { startsWith: USERNAME_PREFIX } },
    });
    await app.close();
  });

  it('web login starts a session and stores only the refresh token hash', async () => {
    const account = newAccount();
    await http().post('/auth/register').send(account).expect(201);

    const login = await http()
      .post('/auth/login')
      .set('User-Agent', 'e2e-browser')
      .send({ phone: account.phone, password: PASSWORD })
      .expect(201);

    const refreshToken = cookieValue(login, 'refresh_token')!;
    const session = await sessionOf(refreshToken);
    expect(session).toMatchObject({
      platform: 'web',
      deviceName: 'e2e-browser',
      tokenHash: sha256(refreshToken),
      revokedAt: null,
    });
  });

  it('cookie refresh rotates the token; reusing the old cookie revokes the session', async () => {
    const register = await http()
      .post('/auth/register')
      .send(newAccount())
      .expect(201);
    const original = cookieValue(register, 'refresh_token')!;

    const refreshed = await http()
      .post('/auth/refresh')
      .set('Cookie', `refresh_token=${original}`)
      .expect(201);
    const rotated = cookieValue(refreshed, 'refresh_token')!;
    expect(rotated).toBeDefined();
    expect(rotated).not.toBe(original);
    expect(refreshed.body).toEqual({ message: 'Refreshed' });
    expect((await sessionOf(rotated)).tokenHash).toBe(sha256(rotated));

    await http()
      .post('/auth/refresh')
      .set('Cookie', `refresh_token=${original}`)
      .expect(401);
    expect((await sessionOf(rotated)).revokedAt).toBeInstanceOf(Date);

    await http()
      .post('/auth/refresh')
      .set('Cookie', `refresh_token=${rotated}`)
      .expect(401);
  });

  it('body refresh rotates the token; reuse revokes the session', async () => {
    const { refreshToken } = await registerNative();
    expect((await sessionOf(refreshToken)).platform).toBe('mobile');

    const first = await refreshNative(refreshToken).expect(201);
    const second = await refreshNative(first.body.refreshToken).expect(201);
    expect(second.headers['set-cookie']).toBeUndefined();

    await refreshNative(refreshToken).expect(401);
    await refreshNative(second.body.refreshToken).expect(401);
    expect(
      (await sessionOf(second.body.refreshToken)).revokedAt,
    ).toBeInstanceOf(Date);
  });

  it('two parallel refreshes with one token: one wins, then the session is revoked', async () => {
    const { refreshToken } = await registerNative();

    const results = await Promise.all([
      refreshNative(refreshToken),
      refreshNative(refreshToken),
    ]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 401]);

    const winner = results.find((r) => r.status === 201)!;
    await refreshNative(winner.body.refreshToken).expect(401);
  });

  it('logout with a body token revokes that session only', async () => {
    const phone = await registerNative();
    const other = await refreshNative(
      (await registerNative()).refreshToken,
    ).expect(201);

    await http()
      .post('/auth/logout')
      .send({ refreshToken: phone.refreshToken })
      .expect(201, { message: 'Logged out' });

    expect((await sessionOf(phone.refreshToken)).revokedAt).toBeInstanceOf(
      Date,
    );
    await refreshNative(phone.refreshToken).expect(401);
    await refreshNative(other.body.refreshToken).expect(201);
  });

  it('web logout revokes the cookie session and clears cookies', async () => {
    const register = await http()
      .post('/auth/register')
      .send(newAccount())
      .expect(201);
    const refreshToken = cookieValue(register, 'refresh_token')!;

    const logout = await http()
      .post('/auth/logout')
      .set('Cookie', `refresh_token=${refreshToken}`)
      .expect(201);

    expect(cookieValue(logout, 'refresh_token')).toBe('');
    expect((await sessionOf(refreshToken)).revokedAt).toBeInstanceOf(Date);
    await http()
      .post('/auth/refresh')
      .set('Cookie', `refresh_token=${refreshToken}`)
      .expect(401);
  });

  it('access and refresh tokens are not interchangeable', async () => {
    const { accessToken, refreshToken } = await registerNative();

    await http()
      .get('/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    await http()
      .get('/users/me')
      .set('Authorization', `Bearer ${refreshToken}`)
      .expect(401);
    await refreshNative(accessToken).expect(401);
  });

  it('a refresh token from before sessions is exchanged once, then counts as reuse', async () => {
    const { user } = await registerNative();
    const legacy = await jwtService.signAsync(
      { sub: user.id, phone: user.phone },
      { secret: refreshSecret, expiresIn: '7d' },
    );

    const migrated = await http()
      .post('/auth/refresh')
      .set('Cookie', `refresh_token=${legacy}`)
      .expect(201);
    const migratedToken = cookieValue(migrated, 'refresh_token')!;
    const session = await sessionOf(migratedToken);
    expect(session).toMatchObject({
      userId: user.id,
      platform: 'web',
      revokedAt: null,
    });

    await http()
      .post('/auth/refresh')
      .set('Cookie', `refresh_token=${legacy}`)
      .expect(401);
    expect((await sessionOf(migratedToken)).revokedAt).toBeInstanceOf(Date);
  });

  it('GET /auth/sessions lists active sessions of the user and marks the current one', async () => {
    const account = newAccount();
    const phone = (
      await http()
        .post('/auth/register')
        .set('X-Client', 'mobile')
        .set('User-Agent', 'e2e-phone')
        .send(account)
        .expect(201)
    ).body as { accessToken: string; refreshToken: string };
    const laptop = (
      await http()
        .post('/auth/login')
        .set('X-Client', 'mobile')
        .set('User-Agent', 'e2e-laptop')
        .send({ phone: account.phone, password: PASSWORD })
        .expect(201)
    ).body as { refreshToken: string };
    const revoked = (
      await http()
        .post('/auth/login')
        .set('X-Client', 'mobile')
        .send({ phone: account.phone, password: PASSWORD })
        .expect(201)
    ).body as { refreshToken: string };
    await http()
      .post('/auth/logout')
      .send({ refreshToken: revoked.refreshToken })
      .expect(201);
    const someoneElse = await registerNative();

    const response = await http()
      .get('/auth/sessions')
      .set('Authorization', `Bearer ${phone.accessToken}`)
      .expect(200);

    const sessions = response.body as Array<Record<string, unknown>>;
    expect(sessions.map((s) => s.deviceName).sort()).toEqual([
      'e2e-laptop',
      'e2e-phone',
    ]);
    expect(sessions.find((s) => s.current)).toMatchObject({
      id: (await sessionOf(phone.refreshToken)).id,
      platform: 'mobile',
    });
    expect(Object.keys(sessions[0]).sort()).toEqual([
      'createdAt',
      'current',
      'deviceName',
      'id',
      'lastUsedAt',
      'platform',
    ]);
    const foreignId = (await sessionOf(someoneElse.refreshToken)).id;
    expect(sessions.map((s) => s.id)).not.toContain(foreignId);
    expect((await sessionOf(laptop.refreshToken)).revokedAt).toBeNull();
  });

  it("DELETE /auth/sessions/:id revokes an own session; someone else's gives 404", async () => {
    const account = newAccount();
    const phone = (
      await http()
        .post('/auth/register')
        .set('X-Client', 'mobile')
        .send(account)
        .expect(201)
    ).body as { accessToken: string; refreshToken: string };
    const laptop = (
      await http()
        .post('/auth/login')
        .set('X-Client', 'mobile')
        .send({ phone: account.phone, password: PASSWORD })
        .expect(201)
    ).body as { refreshToken: string };
    const laptopId = (await sessionOf(laptop.refreshToken)).id;
    const stranger = await registerNative();

    await http()
      .delete(`/auth/sessions/${(await sessionOf(phone.refreshToken)).id}`)
      .set('Authorization', `Bearer ${stranger.accessToken}`)
      .expect(404);
    await refreshNative(phone.refreshToken).expect(201);

    await http()
      .delete(`/auth/sessions/${laptopId}`)
      .set('Authorization', `Bearer ${phone.accessToken}`)
      .expect(200, { message: 'Session revoked' });
    await refreshNative(laptop.refreshToken).expect(401);

    await http()
      .delete(`/auth/sessions/${laptopId}`)
      .set('Authorization', `Bearer ${phone.accessToken}`)
      .expect(404);
    await http().get('/auth/sessions').expect(401);
  });

  it('logout with a refresh token from before sessions blocks its later exchange', async () => {
    const { user } = await registerNative();
    const legacy = await jwtService.signAsync(
      { sub: user.id, phone: user.phone },
      { secret: refreshSecret, expiresIn: '7d' },
    );

    await http()
      .post('/auth/logout')
      .set('Cookie', `refresh_token=${legacy}`)
      .expect(201);
    await refreshNative(legacy).expect(401);
  });

  it('an access token of a revoked session cannot manage sessions', async () => {
    const { accessToken, refreshToken } = await registerNative();
    await http().post('/auth/logout').send({ refreshToken }).expect(201);

    await http()
      .get('/auth/sessions')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(401);
    await http()
      .delete(`/auth/sessions/${(await sessionOf(refreshToken)).id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(401);
  });

  it('deleting a user deletes their sessions', async () => {
    const { refreshToken, user } = await registerNative();
    const { id } = await sessionOf(refreshToken);

    await prisma.user.delete({ where: { id: user.id } });

    await expect(
      prisma.session.findUnique({ where: { id } }),
    ).resolves.toBeNull();
  });
});

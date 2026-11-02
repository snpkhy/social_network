import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { RateLimitGuard } from '../src/auth/rate-limit.guard';
import { PrismaService } from '../src/prisma/prisma.service';
import { verifyPhone } from './helpers/phone-verification';

// Справжня PostgreSQL і dev-провайдер SMS (PHONE_VERIFICATION_PROVIDER=dev, як у CI):
// одноразовість токена перевіряється на рядках UsedPhoneVerificationToken.
const USERNAME_PREFIX = 'e2e_phone_verify_';
const PASSWORD = 'StrongPass123';

const randomDigits = (length: number) =>
  Array.from({ length }, () => Math.floor(Math.random() * 10)).join('');

describe('Phone verification (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwtService: JwtService;

  const server = () => app.getHttpAdapter().getInstance();
  const http = () => request(server());

  const newAccount = () => ({
    phone: `+38050${randomDigits(7)}`,
    username: `${USERNAME_PREFIX}${randomDigits(10)}`,
    password: PASSWORD,
  });

  const usedRow = (token: string) => {
    const { jti } = jwtService.decode<{ jti: string }>(token);
    return prisma.usedPhoneVerificationToken.findUnique({ where: { jti } });
  };

  beforeAll(async () => {
    if (process.env.PHONE_VERIFICATION_PROVIDER !== 'dev') {
      throw new Error(
        'Set PHONE_VERIFICATION_PROVIDER=dev for the API e2e tests (see apps/api/.env.example)',
      );
    }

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
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { username: { startsWith: USERNAME_PREFIX } },
    });
    await app.close();
  });

  it('phone-verify returns a token with phone, purpose and jti for the dev code', async () => {
    const phone = `+38050${randomDigits(7)}`;

    const token = await verifyPhone(server(), phone, 'key_backup_reset');

    expect(jwtService.decode(token)).toMatchObject({
      phone,
      purpose: 'key_backup_reset',
      jti: expect.any(String),
    });
  });

  it('phone-verify refuses a wrong code and a missing or unknown purpose', async () => {
    const phone = `+38050${randomDigits(7)}`;

    await http()
      .post('/auth/phone-verify')
      .send({ phone, code: '123456', purpose: 'register' })
      .expect(400);
    await http()
      .post('/auth/phone-verify')
      .send({ phone, code: '000000' })
      .expect(400);
    await http()
      .post('/auth/phone-verify')
      .send({ phone, code: '000000', purpose: 'login' })
      .expect(400);
  });

  it('phone-start and phone-verify accept only E.164 numbers', async () => {
    // Цифри розширення інакше потрапили б у телефон токена, а SMS пішло б на коротший номер.
    for (const phone of ['+1 213 373 4253 ext. 99', '+1 213 373 4253']) {
      await http().post('/auth/phone-start').send({ phone }).expect(400);
      await http()
        .post('/auth/phone-verify')
        .send({ phone, code: '000000', purpose: 'register' })
        .expect(400);
    }
  });

  it('register still works without a token', async () => {
    await http().post('/auth/register').send(newAccount()).expect(201);
  });

  it('register uses a token once', async () => {
    const account = newAccount();
    const verificationToken = await verifyPhone(server(), account.phone);

    await http()
      .post('/auth/register')
      .send({ ...account, verificationToken })
      .expect(201);
    expect(await usedRow(verificationToken)).toMatchObject({
      purpose: 'register',
    });

    // Той самий токен ще раз — навіть якби телефон звільнився, він уже використаний.
    await prisma.user.deleteMany({ where: { phone: account.phone } });
    await http()
      .post('/auth/register')
      .send({ ...account, verificationToken })
      .expect(400);
  });

  it('register refuses a token for another phone or purpose', async () => {
    const account = newAccount();
    const otherPhone = await verifyPhone(server(), `+38050${randomDigits(7)}`);
    const otherPurpose = await verifyPhone(
      server(),
      account.phone,
      'key_backup_reset',
    );

    for (const verificationToken of [otherPhone, otherPurpose]) {
      await http()
        .post('/auth/register')
        .send({ ...account, verificationToken })
        .expect(400);
      expect(await usedRow(verificationToken)).toBeNull();
    }
  });

  it('a failed register gives the token back', async () => {
    const taken = newAccount();
    await http().post('/auth/register').send(taken).expect(201);

    const account = newAccount();
    const verificationToken = await verifyPhone(server(), account.phone);

    await http()
      .post('/auth/register')
      .send({ ...account, username: taken.username, verificationToken })
      .expect(409);
    expect(await usedRow(verificationToken)).toBeNull();

    await http()
      .post('/auth/register')
      .send({ ...account, verificationToken })
      .expect(201);
  });
});

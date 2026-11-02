import { createHash, randomUUID } from 'node:crypto';
import {
  Inject,
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { UsersService } from 'src/users/users.service';
import { LoginDto } from '@repo/types';
import { AuthTokensService } from './auth-tokens.service';
import {
  PHONE_VERIFICATION_SERVICE,
  type PhoneVerificationPurpose,
  type PhoneVerificationService,
} from './phone-verification.service';
import { PhoneVerificationTokensService } from './phone-verification-tokens.service';
import type { RegisterRequestDto } from './dto/register.dto';
import { PasswordService } from 'src/users/password.service';
import { SessionsService } from './sessions.service';
import type {
  LegacyRefreshTokenPayload,
  RefreshTokenPayload,
  SessionClient,
} from './auth.types';

// Id сесії для legacy refresh token виводиться з самого токена: повторний обмін
// того самого токена впирається в первинний ключ і відкликає вже створену сесію.
const legacySessionId = (refreshToken: string) => {
  const hex = createHash('sha256')
    .update(`legacy-session:${refreshToken}`)
    .digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
};

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly authTokensService: AuthTokensService,
    private readonly sessionsService: SessionsService,
    private readonly passwordService: PasswordService,
    private readonly phoneVerificationTokens: PhoneVerificationTokensService,
    @Inject(PHONE_VERIFICATION_SERVICE)
    private readonly phoneVerificationService: PhoneVerificationService,
  ) {}

  async phoneStart(phone: string) {
    try {
      const res = await this.phoneVerificationService.startSms(phone);
      if (!res?.sid) {
        throw new BadRequestException('Failed to send code');
      }
      return { ok: true };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadGatewayException('SMS provider error');
    }
  }

  async phoneVerify(
    phone: string,
    code: string,
    purpose: PhoneVerificationPurpose,
  ) {
    try {
      const res = await this.phoneVerificationService.checkCode(phone, code);
      if (!res?.valid) {
        throw new BadRequestException('Invalid code');
      }
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadGatewayException('SMS provider error');
    }

    const verificationToken = await this.phoneVerificationTokens.issue(
      phone,
      purpose,
    );
    return { ok: true, verificationToken };
  }

  // Токен з phone-verify поки необов'язковий (сьогоднішній веб його не надсилає);
  // якщо він є, то мусить бути для register і цього телефону, і використовується один раз.
  async register(dto: RegisterRequestDto, client: SessionClient) {
    const { verificationToken, ...account } = dto;

    if (verificationToken === undefined) {
      return this.startAccountSession(
        await this.usersService.create(account),
        client,
      );
    }

    const { jti } = await this.phoneVerificationTokens.consume(
      verificationToken,
      { purpose: 'register', phone: account.phone },
    );

    let user: Awaited<ReturnType<UsersService['create']>>;
    try {
      user = await this.usersService.create(account);
    } catch (error) {
      // Акаунт не створено (наприклад, ім'я зайняте) — телефон лишається підтвердженим.
      await this.phoneVerificationTokens.release(jti);
      throw error;
    }

    return this.startAccountSession(user, client);
  }

  async login(dto: LoginDto, client: SessionClient) {
    const user = await this.usersService.findByPhone(dto.phone);

    if (!user) {
      throw new UnauthorizedException('Invalid phone or password');
    }

    const isValid = await this.passwordService.compare(
      dto.password,
      user.passwordHash,
    );
    if (!isValid) {
      throw new UnauthorizedException('Invalid phone or password');
    }

    const tokens = await this.startSession(user, client);

    const { passwordHash, ...safeUser } = user;

    return {
      message: 'Login successful',
      ...tokens,
      user: safeUser,
    };
  }

  // Кожен refresh замінює токен сесії. Пред'явлення вже заміненого токена означає,
  // що його хтось скопіював: відкликаємо всю сесію, і обидві сторони мусять увійти знову.
  async refresh(refreshToken: string, client: SessionClient) {
    const payload = await this.verifyRefreshTokenOrThrow(refreshToken);

    if (payload.sid === null) {
      return this.exchangeLegacyRefreshToken(refreshToken, payload, client);
    }

    const session = await this.sessionsService.findWithUser(payload.sid);
    if (!session || session.userId !== payload.sub || session.revokedAt) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokens = await this.authTokensService.issueTokens(
      session.user,
      session.id,
    );
    const rotated = await this.sessionsService.rotate(
      session.id,
      this.authTokensService.hashToken(refreshToken),
      this.authTokensService.hashToken(tokens.refreshToken),
    );

    if (!rotated) {
      await this.sessionsService.revoke(session.id, session.userId);
      // Або повтор уже заміненого токена, або програш паралельному refresh / logout.
      this.logger.warn(
        `Refresh token is not current, session ${session.id} revoked`,
      );
      throw new UnauthorizedException('Invalid refresh token');
    }

    return tokens;
  }

  // Відкликає сесію, якій належить токен. Невалідний токен — не помилка: клієнт
  // однаково забуває свої токени, а веб ще й очищує cookie.
  async logout(
    refreshToken: string | undefined,
    client: SessionClient,
  ): Promise<void> {
    if (!refreshToken) {
      return;
    }

    let payload: RefreshTokenPayload | LegacyRefreshTokenPayload;
    try {
      payload = await this.authTokensService.verifyRefreshToken(refreshToken, {
        ignoreExpiration: true,
      });
    } catch {
      return;
    }

    if (payload.sid !== null) {
      await this.sessionsService.revoke(payload.sid, payload.sub);
      return;
    }

    // Legacy token ще не має сесії: створюємо її відкликаною, і пізніший обмін
    // цього токена (якщо його скопіювали) буде відмовлено як повтор.
    const user = await this.usersService.findById(payload.sub);
    if (user) {
      await this.sessionsService.createRevoked(
        legacySessionId(refreshToken),
        user.id,
        client,
      );
    }
  }

  private async startAccountSession(
    user: Awaited<ReturnType<UsersService['create']>>,
    client: SessionClient,
  ) {
    const tokens = await this.startSession(user, client);

    return {
      message: 'Account created successfully',
      user: user,
      ...tokens,
    };
  }

  private async startSession(
    user: { id: string; phone: string },
    client: SessionClient,
  ) {
    const tokens = await this.createSession(user, client, randomUUID());
    if (!tokens) {
      throw new Error('Session id collision');
    }
    return tokens;
  }

  // null — сесія з цим id уже існує.
  private async createSession(
    user: { id: string; phone: string },
    client: SessionClient,
    sessionId: string,
  ) {
    const tokens = await this.authTokensService.issueTokens(user, sessionId);
    const created = await this.sessionsService.create({
      id: sessionId,
      userId: user.id,
      tokenHash: this.authTokensService.hashToken(tokens.refreshToken),
      client,
    });

    return created ? tokens : null;
  }

  // Refresh token, виданий до появи сесій, приймається один раз: він стає новою сесією.
  // Повторне пред'явлення того самого токена — це reuse, і створена з нього сесія відкликається.
  private async exchangeLegacyRefreshToken(
    refreshToken: string,
    payload: LegacyRefreshTokenPayload,
    client: SessionClient,
  ) {
    const user = await this.usersService.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const sessionId = legacySessionId(refreshToken);
    const tokens = await this.createSession(user, client, sessionId);

    if (!tokens) {
      await this.sessionsService.revoke(sessionId, user.id);
      this.logger.warn(
        `Legacy refresh token reuse detected, session ${sessionId} revoked`,
      );
      throw new UnauthorizedException('Invalid refresh token');
    }

    return tokens;
  }

  private async verifyRefreshTokenOrThrow(refreshToken: string) {
    try {
      return await this.authTokensService.verifyRefreshToken(refreshToken);
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }
}

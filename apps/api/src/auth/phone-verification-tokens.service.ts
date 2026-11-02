import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';
import { normalizePhone } from 'src/common/utils/phone.utils';
import { AuthConfigService } from './auth-config.service';
import {
  PHONE_VERIFICATION_PURPOSES,
  type PhoneVerificationPurpose,
} from './phone-verification.service';

const TOKEN_TYPE = 'phone_verification';

export type PhoneVerificationTokenClaims = {
  phone: string;
  purpose: PhoneVerificationPurpose;
  jti: string;
};

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

const isPurpose = (value: unknown): value is PhoneVerificationPurpose =>
  PHONE_VERIFICATION_PURPOSES.includes(value as PhoneVerificationPurpose);

// Одна відповідь на будь-яку причину: прострочений, використаний, чужий телефон чи мета.
const invalidToken = () =>
  new BadRequestException('Invalid or expired verification token');

// Токен, який повертає POST /auth/phone-verify: доводить, що власник телефону ввів
// код з SMS для конкретної мети. Живе 10 хвилин і приймається лише один раз.
@Injectable()
export class PhoneVerificationTokensService {
  private readonly logger = new Logger(PhoneVerificationTokensService.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly authConfig: AuthConfigService,
    private readonly prisma: PrismaService,
  ) {}

  issue(phone: string, purpose: PhoneVerificationPurpose): Promise<string> {
    return this.jwtService.signAsync(
      {
        phone: normalizePhone(phone),
        purpose,
        jti: randomUUID(),
        typ: TOKEN_TYPE,
      },
      {
        secret: this.authConfig.phoneVerificationTokenSecret,
        expiresIn: this.authConfig.phoneVerificationTokenTtl,
      },
    );
  }

  // Перевіряє підпис, термін, мету й телефон і записує jti як використаний.
  // Повторне пред'явлення того самого токена впирається в первинний ключ.
  async consume(
    token: string,
    expected: { purpose: PhoneVerificationPurpose; phone: string },
  ): Promise<PhoneVerificationTokenClaims> {
    const { claims, expiresAt } = await this.verify(token);

    if (
      claims.purpose !== expected.purpose ||
      claims.phone !== normalizePhone(expected.phone)
    ) {
      throw invalidToken();
    }

    try {
      await this.prisma.usedPhoneVerificationToken.create({
        data: { jti: claims.jti, purpose: claims.purpose, expiresAt },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw invalidToken();
      }
      throw error;
    }

    // Прострочені рядки вже нічого не захищають: такий токен відхиляє перевірка exp.
    // Прибирання не повинне зламати дію, для якої токен щойно використано.
    await this.prisma.usedPhoneVerificationToken
      .deleteMany({ where: { expiresAt: { lt: new Date() } } })
      .catch((error: unknown) =>
        this.logger.warn(
          `Expired verification tokens not cleaned: ${String(error)}`,
        ),
      );

    return claims;
  }

  // Повертає токен у вжиток, коли дія, для якої його використали, нічого не змінила
  // (наприклад, register: зайняте ім'я) — щоб не підтверджувати телефон знову.
  // Не кидає: помилка тут не повинна підмінити помилку самої дії.
  async release(jti: string): Promise<void> {
    await this.prisma.usedPhoneVerificationToken
      .deleteMany({ where: { jti } })
      .catch((error: unknown) =>
        this.logger.warn(
          `Verification token ${jti} not released: ${String(error)}`,
        ),
      );
  }

  private async verify(token: string) {
    let payload: Record<string, unknown>;
    try {
      payload = await this.jwtService.verifyAsync<Record<string, unknown>>(
        token,
        { secret: this.authConfig.phoneVerificationTokenSecret },
      );
    } catch {
      throw invalidToken();
    }

    if (
      payload.typ !== TOKEN_TYPE ||
      !isNonEmptyString(payload.phone) ||
      !isNonEmptyString(payload.jti) ||
      !isPurpose(payload.purpose) ||
      typeof payload.exp !== 'number'
    ) {
      throw invalidToken();
    }

    return {
      claims: {
        phone: payload.phone,
        purpose: payload.purpose,
        jti: payload.jti,
      },
      expiresAt: new Date(payload.exp * 1000),
    };
  }
}

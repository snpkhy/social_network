import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';
import { AuthConfigService } from './auth-config.service';
import type { SessionClient } from './auth.types';

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authConfig: AuthConfigService,
  ) {}

  // false — сесія з таким id уже є (повторний обмін legacy refresh token).
  async create(data: {
    id: string;
    userId: string;
    tokenHash: string;
    client: SessionClient;
  }): Promise<boolean> {
    try {
      await this.prisma.session.create({
        data: {
          id: data.id,
          userId: data.userId,
          tokenHash: data.tokenHash,
          platform: data.client.platform,
          deviceName: data.client.deviceName,
        },
      });
      return true;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return false;
      }
      throw error;
    }
  }

  findWithUser(id: string) {
    return this.prisma.session.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        revokedAt: true,
        user: { select: { id: true, phone: true } },
      },
    });
  }

  // Compare-and-swap: замінює хеш лише якщо пред'явлено саме поточний токен активної сесії.
  // Два одночасні refresh з тим самим токеном не можуть обидва пройти — другий отримає false.
  async rotate(
    id: string,
    currentTokenHash: string,
    nextTokenHash: string,
  ): Promise<boolean> {
    const { count } = await this.prisma.session.updateMany({
      where: { id, tokenHash: currentTokenHash, revokedAt: null },
      data: { tokenHash: nextTokenHash, lastUsedAt: new Date() },
    });
    return count === 1;
  }

  // Сесія, яку не оновлювали довше за TTL refresh token, уже не може оновитися — її не показуємо.
  listActive(userId: string) {
    return this.prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        lastUsedAt: {
          gt: new Date(Date.now() - this.authConfig.refreshTokenTtlMs),
        },
      },
      select: {
        id: true,
        platform: true,
        deviceName: true,
        createdAt: true,
        lastUsedAt: true,
      },
      orderBy: { lastUsedAt: 'desc' },
    });
  }

  // false — сесії немає, вона чужа або вже відкликана.
  async revoke(id: string, userId: string): Promise<boolean> {
    const { count } = await this.prisma.session.updateMany({
      where: { id, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count === 1;
  }
}

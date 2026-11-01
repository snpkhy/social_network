import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';
import { RealtimeService } from 'src/realtime/realtime.service';
import { AuthConfigService } from './auth-config.service';
import type { SessionClient } from './auth.types';

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authConfig: AuthConfigService,
    private readonly realtimeService: RealtimeService,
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

  // Logout legacy-токена: записуємо його сесію одразу відкликаною, щоб пізніший обмін
  // цього токена вперся в первинний ключ (AuthService.exchangeLegacyRefreshToken).
  async createRevoked(id: string, userId: string, client: SessionClient) {
    try {
      await this.prisma.session.create({
        data: {
          id,
          userId,
          tokenHash: '',
          platform: client.platform,
          deviceName: client.deviceName,
          revokedAt: new Date(),
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        await this.revoke(id, userId);
        return;
      }
      throw error;
    }
  }

  async isActive(id: string, userId: string): Promise<boolean> {
    const session = await this.prisma.session.findFirst({
      where: { id, userId, revokedAt: null },
      select: { id: true },
    });
    return session !== null;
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
  // Сокети сесії відключаються одразу; її access token діє до свого exp (≤ 15 хв).
  async revoke(id: string, userId: string): Promise<boolean> {
    const { count } = await this.prisma.session.updateMany({
      where: { id, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 1) {
      await this.realtimeService.disconnectSession(userId, id);
    }
    return count === 1;
  }
}

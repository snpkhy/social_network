import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { RealtimeService } from './realtime.service';

@Injectable()
export class UserPresenceService {
  private readonly logger = new Logger(UserPresenceService.name);
  private readonly connectedUsers = new Map<string, Set<string>>();
  private readonly pendingOfflineTimers = new Map<
    string,
    ReturnType<typeof setTimeout>
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeService: RealtimeService,
  ) {}

  async registerConnection(userId: string, socketId: string): Promise<void> {
    const hadPendingOfflineTimer = this.pendingOfflineTimers.has(userId);
    this.clearPendingOfflineTimer(userId);

    const userSockets = this.connectedUsers.get(userId) ?? new Set<string>();
    const wasOffline = userSockets.size === 0 && !hadPendingOfflineTimer;

    userSockets.add(socketId);
    this.connectedUsers.set(userId, userSockets);

    if (wasOffline) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { online: true },
      });
      this.realtimeService.emitUserOnline(userId);
    }
  }

  scheduleDisconnect(userId: string, socketId: string): void {
    const sockets = this.connectedUsers.get(userId);
    if (!sockets) {
      return;
    }

    sockets.delete(socketId);
    if (sockets.size > 0) {
      return;
    }

    this.connectedUsers.delete(userId);
    this.clearPendingOfflineTimer(userId);

    const timer = setTimeout(() => {
      void this.markOfflineIfNeeded(userId);
    }, 2000);

    this.pendingOfflineTimers.set(userId, timer);
  }

  private clearPendingOfflineTimer(userId: string): void {
    const timer = this.pendingOfflineTimers.get(userId);
    if (!timer) {
      return;
    }

    clearTimeout(timer);
    this.pendingOfflineTimers.delete(userId);
  }

  private async markOfflineIfNeeded(userId: string): Promise<void> {
    this.pendingOfflineTimers.delete(userId);

    if (this.connectedUsers.has(userId)) {
      return;
    }

    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: { online: false, lastSeen: new Date() },
      });
      this.realtimeService.emitUserOffline(userId);
    } catch (error) {
      this.logger.error(
        `Failed to mark user ${userId} offline`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}

import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';

@Injectable()
export class RealtimeService {
  private readonly servers = new Set<Server>();

  registerServer(server: Server): void {
    this.servers.add(server);
  }

  // Відкликана сесія не повинна далі отримувати події: сокет автентифікується лише
  // на handshake, тож без цього він жив би до власного відключення.
  async disconnectSession(userId: string, sessionId: string): Promise<void> {
    for (const server of this.servers) {
      const sockets = await server.in(userId).fetchSockets();
      for (const socket of sockets) {
        const data = socket.data as { user?: { sessionId?: string } };
        if (data.user?.sessionId === sessionId) {
          socket.disconnect(true);
        }
      }
    }
  }

  emitNewChat(userIds: string[], chat: unknown): void {
    for (const server of this.servers) {
      for (const userId of new Set(userIds)) {
        server.to(userId).emit('newChat', chat);
      }
    }
  }

  emitUserOnline(userId: string): void {
    for (const server of this.servers) {
      server.emit('userOnline', userId);
    }
  }

  emitUserOffline(userId: string): void {
    for (const server of this.servers) {
      server.emit('userOffline', userId);
    }
  }

  emitNewMessage(chatId: string, userIds: string[], message: unknown): void {
    const uniqueUserIds = new Set(userIds);

    for (const server of this.servers) {
      server.to(chatId).emit('newMessage', message);

      for (const userId of uniqueUserIds) {
        server.to(userId).emit('newMessage', message);
      }
    }
  }

  emitMessageReactionsUpdated(
    chatId: string,
    userIds: string[],
    payload: unknown,
  ): void {
    const uniqueUserIds = new Set(userIds);

    for (const server of this.servers) {
      server.to(chatId).emit('messageReactionsUpdated', payload);

      for (const userId of uniqueUserIds) {
        server.to(userId).emit('messageReactionsUpdated', payload);
      }
    }
  }

  emitMessageUpdated(
    chatId: string,
    userIds: string[],
    message: unknown,
  ): void {
    const uniqueUserIds = new Set(userIds);

    for (const server of this.servers) {
      server.to(chatId).emit('messageUpdated', message);

      for (const userId of uniqueUserIds) {
        server.to(userId).emit('messageUpdated', message);
      }
    }
  }

  emitPinnedMessagesUpdatedForUser(
    userId: string,
    chatId: string,
    pinnedMessages: unknown,
  ): void {
    for (const server of this.servers) {
      server
        .to(userId)
        .emit('pinnedMessagesUpdated', { chatId, pinnedMessages });
    }
  }

  emitChatKeyUpdated(
    updates: Array<{
      userId: string;
      chatId: string;
      activeKeyVersion: number;
      rekeyRequired: boolean;
      myChatKey: unknown;
    }>,
  ): void {
    for (const server of this.servers) {
      for (const update of updates) {
        server.to(update.userId).emit('chatKeyUpdated', update);
      }
    }
  }
}

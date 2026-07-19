import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';

@Injectable()
export class RealtimeService {
  private readonly servers = new Set<Server>();

  registerServer(server: Server): void {
    this.servers.add(server);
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

  emitPinnedMessagesUpdated(
    chatId: string,
    userIds: string[],
    pinnedMessages: unknown,
  ): void {
    const uniqueUserIds = new Set(userIds);

    for (const server of this.servers) {
      server
        .to(chatId)
        .emit('pinnedMessagesUpdated', { chatId, pinnedMessages });

      for (const userId of uniqueUserIds) {
        server
          .to(userId)
          .emit('pinnedMessagesUpdated', { chatId, pinnedMessages });
      }
    }
  }

  emitChatKeyUpdated(
    updates: Array<{
      userId: string;
      chatId: string;
      activeKeyVersion: number;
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

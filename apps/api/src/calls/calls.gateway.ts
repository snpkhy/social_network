import {
  ConnectedSocket,
  MessageBody,
  OnGatewayInit,
  WebSocketGateway,
  SubscribeMessage,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server } from 'socket.io';
import { CallsService } from './calls.service';
import { SocketAuthService } from 'src/auth/socket-auth.service';
import type { SocketWithUser } from 'src/auth/auth.types';
import { ChatsService } from 'src/chats/chats.service';
import { RealtimeService } from 'src/realtime/realtime.service';

@WebSocketGateway({
  cors: {
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
  },
})
export class CallsGateway implements OnGatewayInit {
  private readonly logger = new Logger(CallsGateway.name);

  constructor(
    private readonly callsService: CallsService,
    private readonly socketAuthService: SocketAuthService,
    private readonly chatsService: ChatsService,
    private readonly realtimeService: RealtimeService,
  ) {}

  afterInit(server: Server) {
    this.realtimeService.registerServer(server);
    this.socketAuthService.protectServer(server);
  }

  @SubscribeMessage('call:request')
  async handleCallRequest(
    @MessageBody()
    body: {
      targetUserId: string;
      chatId: string;
      offer?: unknown;
      callType?: 'audio' | 'video';
    },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    try {
      const user = await this.socketAuthService.authenticate(client);
      await this.chatsService.assertMember(body.chatId, user.id);
      await this.chatsService.assertMember(body.chatId, body.targetUserId);

      const call = await this.callsService.createCall(body.chatId, user.id);

      client.to(body.targetUserId).emit('call:incoming', {
        callId: call.id,
        chatId: body.chatId,
        callerId: user.id,
        offer: body.offer,
        callType: body.callType ?? 'audio',
      });
      return { callId: call.id };
    } catch (error) {
      this.logger.error(
        'Failed to initiate call',
        error instanceof Error ? error.stack : undefined,
      );
      return { error: 'Failed' };
    }
  }

  @SubscribeMessage('call:accept')
  async handleCallAccept(
    @MessageBody() body: { callId: string; callerId: string; answer?: unknown },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    try {
      const user = await this.socketAuthService.authenticate(client);
      await this.callsService.updateCallStatus(body.callId, 'ONGOING');

      client.to(body.callerId).emit('call:accepted', {
        callId: body.callId,
        answer: body.answer,
      });
    } catch (error) {
      this.logger.error(
        'Failed to accept call',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  @SubscribeMessage('call:reject')
  async handleCallReject(
    @MessageBody() body: { callId: string; callerId: string },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    try {
      const user = await this.socketAuthService.authenticate(client);
      await this.callsService.updateCallStatus(body.callId, 'REJECTED');

      client.to(body.callerId).emit('call:rejected', {
        callId: body.callId,
      });
    } catch (error) {
      this.logger.error(
        'Failed to reject call',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  @SubscribeMessage('call:end')
  async handleCallEnd(
    @MessageBody() body: { callId: string; targetUserId: string },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    try {
      const user = await this.socketAuthService.authenticate(client);
      const call = await this.callsService.completeCall(body.callId);

      // Emit end to the other user
      client.to(body.targetUserId).emit('call:ended', {
        callId: body.callId,
      });

      // We should also emit the new message (call history artifact) to the chat room
      if (call) {
        const memberIds = await this.chatsService.getChatMemberIds(call.chatId);
        const savedMessage = await this.callsService[
          'prisma'
        ].message.findFirst({
          where: { callId: call.id },
          include: { sender: true },
        });
        if (savedMessage) {
          this.realtimeService.emitNewMessage(
            call.chatId,
            memberIds,
            savedMessage,
          );
        }
      }
    } catch (error) {
      this.logger.error(
        'Failed to end call',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  @SubscribeMessage('call:signal')
  async handleWebRTCSignal(
    @MessageBody() body: { targetUserId: string; signal: unknown },
    @ConnectedSocket() client: SocketWithUser,
  ) {
    try {
      const user = await this.socketAuthService.authenticate(client);
      // Just relay the ICE candidates and other SDP signals peer-to-peer
      client.to(body.targetUserId).emit('call:signal', {
        senderId: user.id,
        signal: body.signal,
      });
    } catch (error) {
      this.logger.error(
        'Failed to parse signal',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}

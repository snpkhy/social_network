import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class CallsService {
  private readonly logger = new Logger(CallsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createCall(chatId: string, callerId: string) {
    return this.prisma.call.create({
      data: {
        chatId,
        callerId,
        status: 'RINGING',
      },
    });
  }

  async updateCallStatus(
    callId: string,
    status: 'ONGOING' | 'MISSED' | 'REJECTED' | 'COMPLETED',
  ) {
    const data: any = { status };
    if (
      status === 'COMPLETED' ||
      status === 'MISSED' ||
      status === 'REJECTED'
    ) {
      data.endedAt = new Date();
    }

    return this.prisma.call.update({
      where: { id: callId },
      data,
    });
  }

  async completeCall(callId: string) {
    const call = await this.prisma.call.findUnique({ where: { id: callId } });
    if (!call || call.status === 'COMPLETED') return call;

    const duration = Math.floor(
      (new Date().getTime() - call.startedAt.getTime()) / 1000,
    );

    // Create a message to represent the call history
    const message = await this.prisma.message.create({
      data: {
        chatId: call.chatId,
        senderId: call.callerId,
        callId: call.id,
        // Optional placeholder text if needed:
        // text: `Call ended. Duration: ${duration}s`,
      },
      include: {
        sender: true,
      },
    });

    return this.prisma.call.update({
      where: { id: callId },
      data: {
        status: 'COMPLETED',
        endedAt: new Date(),
        duration,
      },
    });
  }

  async getActiveCallInChat(chatId: string) {
    return this.prisma.call.findFirst({
      where: {
        chatId,
        status: { in: ['RINGING', 'ONGOING'] },
      },
    });
  }
}

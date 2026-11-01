import {
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from './auth.guard';
import { CurrentUser } from './current-user.decorator';
import type { AuthenticatedUser } from './auth.types';
import { SessionsService } from './sessions.service';

@Controller('auth/sessions')
@UseGuards(JwtAuthGuard)
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Get()
  async list(@CurrentUser() user: AuthenticatedUser) {
    const sessions = await this.sessionsService.listActive(user.id);
    return sessions.map((session) => ({
      ...session,
      current: session.id === user.sessionId,
    }));
  }

  // Чужа, відкликана чи неіснуюча сесія — однаковий 404, щоб не розкривати чужі id.
  @Delete(':id')
  async revoke(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    const revoked = await this.sessionsService.revoke(id, user.id);
    if (!revoked) {
      throw new NotFoundException('Session not found');
    }
    return { message: 'Session revoked' };
  }
}

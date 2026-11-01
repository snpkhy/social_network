import type { Request } from 'express';
import type { Socket } from 'socket.io';

export type AccessTokenPayload = {
  sub: string;
  phone: string;
  sid: string;
  typ: 'access';
};

export type RefreshTokenPayload = {
  sub: string;
  phone: string;
  sid: string;
  typ: 'refresh';
  jti: string;
};

// Refresh token, виданий до появи сесій: без `typ` і `sid`. Приймається один раз
// і переноситься на нову сесію (AuthService.exchangeLegacyRefreshToken).
export type LegacyRefreshTokenPayload = {
  sub: string;
  phone: string;
  sid: null;
};

export type AuthenticatedUser = {
  id: string;
  phone: string;
  sessionId: string;
};

export type SessionPlatform = 'web' | 'mobile';

export type SessionClient = {
  platform: SessionPlatform;
  deviceName: string | null;
};

export type AuthenticatedRequest = Request & {
  user?: AuthenticatedUser;
};

export type SocketWithUser = Socket & {
  data: {
    user?: AuthenticatedUser;
  };
};

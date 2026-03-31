import type { Request } from 'express';
import type { Socket } from 'socket.io';

export type AuthTokenPayload = {
  sub: string;
  phone: string;
};

export type AuthenticatedUser = {
  id: string;
  phone: string;
};

export type AuthenticatedRequest = Request & {
  user?: AuthenticatedUser;
};

export type SocketWithUser = Socket & {
  data: {
    user?: AuthenticatedUser;
  };
};

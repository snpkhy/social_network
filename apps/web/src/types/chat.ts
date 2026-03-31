export interface ChatUser {
  id: string;
  username: string;
  avatarUrl?: string;
  online?: boolean;
  lastSeen?: string | null;
}

export interface ChatMember {
  userId: string;
  user: ChatUser;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  text?: string;
  mediaUrl?: string;
  createdAt: string;
  sender?: ChatUser;
}

export interface Chat {
  id: string;
  members: ChatMember[];
  messages?: Message[];
  createdAt?: string;
  unreadCount?: number;
}

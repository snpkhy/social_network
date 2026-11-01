export interface ChatUser {
  id: string;
  username: string;
  avatarUrl?: string;
  online?: boolean;
  lastSeen?: string | null;
  encryptionPublicKey?: string | null;
  encryptionPublicKeyAlgorithm?: string | null;
  encryptionKeyFingerprint?: string | null;
}

export interface ChatMember {
  userId: string;
  user: ChatUser;
}

export interface ChatKeyEnvelope {
  keyVersion: number;
  wrappedKey: string;
  algorithm: string;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  replyToMessageId?: string | null;
  text?: string;
  mediaUrl?: string;
  encryptedPayload?: string | null;
  encryptionIv?: string | null;
  encryptionVersion?: number;
  keyVersion?: number;
  editedAt?: string | null;
  deletedAt?: string | null;
  decryptionError?: string | null;
  voiceUrl?: string;
  voiceDurationMs?: number;
  videoUrl?: string;
  videoDurationMs?: number;
  replyToMessage?: MessageReplyPreview | null;
  reactions?: MessageReaction[];
  createdAt: string;
  sender?: ChatUser;
}

export interface MessageReplyPreview {
  id: string;
  chatId?: string;
  senderId: string;
  text?: string | null;
  encryptedPayload?: string | null;
  encryptionIv?: string | null;
  encryptionVersion?: number;
  keyVersion?: number;
  voiceUrl?: string | null;
  mediaUrl?: string | null;
  videoUrl?: string | null;
  createdAt: string;
  deletedAt?: string | null;
  sender?: ChatUser;
}

// Відповідь `GET /messages/:chatId`: `items` від найновіших до старіших.
export interface MessagePage {
  items: Message[];
  nextCursor: string | null;
}

export interface MessageReaction {
  id: string;
  messageId: string;
  userId: string;
  emoji: string;
  createdAt: string;
  user?: ChatUser;
}

export interface Chat {
  id: string;
  type?: "DIRECT" | "GROUP";
  members: ChatMember[];
  messages?: Message[];
  createdAt?: string;
  unreadCount?: number;
  activeKeyVersion?: number;
  myChatKey?: ChatKeyEnvelope | null;
}

export interface PinnedMessage {
  id: string;
  chatId: string;
  messageId: string;
  pinnedBy: string;
  pinnedAt: string;
  message: Message;
}


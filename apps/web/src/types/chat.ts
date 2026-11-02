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
  recipientKeyFingerprint?: string | null;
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
  // Курсор старшої сторінки (`before`); `null` — старіших немає.
  nextCursor: string | null;
  // Курсор новішої сторінки (`after`); `null` — сторінка доходить до найновішого.
  prevCursor: string | null;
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
  /** Set by the API: some member cannot open the active key version — create a new one before encrypting. */
  rekeyRequired?: boolean;
  myChatKey?: ChatKeyEnvelope | null;
}

/** One of the caller's envelopes from `GET /chats/:chatId/key-envelopes`. */
export interface MyChatKeyEnvelope {
  keyVersion: number;
  wrappedKey: string;
  recipientKeyFingerprint: string | null;
}

export interface PinnedMessage {
  id: string;
  chatId: string;
  messageId: string;
  pinnedBy: string;
  pinnedAt: string;
  message: Message;
}


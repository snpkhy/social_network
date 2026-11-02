// Одне превʼю відповіді для всіх, хто створює повідомлення (текст, фото/файли,
// голос, відео): зашифровані поля потрібні клієнту, щоб розшифрувати цитату,
// коли сама ціль не на завантаженій сторінці історії (A4a).
export const replyPreviewSelect = {
  id: true,
  chatId: true,
  senderId: true,
  text: true,
  encryptedPayload: true,
  encryptionIv: true,
  encryptionVersion: true,
  keyVersion: true,
  voiceUrl: true,
  mediaUrl: true,
  videoUrl: true,
  createdAt: true,
  deletedAt: true,
  sender: {
    select: {
      id: true,
      username: true,
      avatarUrl: true,
      online: true,
      lastSeen: true,
    },
  },
} as const;

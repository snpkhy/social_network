// Телефон у БД і в токенах — лише "+" і цифри, щоб "+380 50 ..." і "+38050..." збігалися.
export const normalizePhone = (phone: string): string =>
  `+${phone.replace(/[^\d]/g, '')}`;

import * as SecureStore from 'expo-secure-store';
import { API_URL } from '../config/env';
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from './tokenKeys';

/**
 * iOS / Android: чи є збережений refresh-токен — як `apps/web/src/proxy.ts`
 * перевіряє наявність cookie. Чинність перевіряє перший запит до API (S4).
 */
export async function restoreSession(): Promise<boolean> {
  return (await SecureStore.getItemAsync(REFRESH_TOKEN_KEY)) !== null;
}

/**
 * Вихід на телефоні не залежить від мережі: стираємо обидва токени й
 * завершуємося; кидає, лише якщо refresh-токен лишився на пристрої.
 * Сесію на сервері відкликаємо у фоні — якщо запит не дійде, вона спливе сама.
 */
export async function endSession(): Promise<void> {
  const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  const [, refreshDeleted] = await Promise.allSettled([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
  ]);
  if (refreshDeleted.status === 'rejected') throw refreshDeleted.reason;
  if (!refreshToken) return;

  fetch(`${API_URL}/auth/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Client': 'mobile' },
    body: JSON.stringify({ refreshToken }),
  }).catch((error: unknown) => console.warn('Session revoke failed', error));
}

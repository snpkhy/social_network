import { API_URL } from '../config/env';
import type * as NativeSession from './session';

// Та сама назва, що в apps/web/src/lib/api.ts: refresh ротує токен, а повтор
// старого відкликає сесію, тож вкладки оновлюють по одній. Web Locks діють у
// межах origin, а cookie API — ні: Next.js на іншому origin (localhost:3000
// поруч із Expo :8081) лок не бачить, тому під локом перевіряємо ще раз.
const REFRESH_LOCK = 'social-network:auth-refresh';

// Поки сесія невідома, маршрутів немає — завислий API не має тримати порожній екран.
const REQUEST_TIMEOUT_MS = 10_000;

function withRefreshLock<T>(refresh: () => Promise<T>): Promise<T> {
  if (typeof navigator === 'undefined' || !navigator.locks) {
    return refresh();
  }
  return navigator.locks.request(REFRESH_LOCK, refresh) as Promise<T>;
}

type MeStatus = 'signedIn' | 'signedOut' | 'expired';

async function checkMe(): Promise<MeStatus> {
  const res = await fetch(`${API_URL}/users/me`, {
    credentials: 'include',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (res.ok) return 'signedIn';
  if (res.status === 401) return 'expired';
  // Токен чинний, але користувача вже немає — це теж «без сесії».
  if (res.status === 404) return 'signedOut';
  throw new Error(`GET /users/me failed with ${res.status}`);
}

/**
 * Веб: cookie httpOnly і JS їх не бачить, тож питаємо API. Access-токен живе
 * 15 хв, тому на 401 один раз оновлюємо — як axios-інтерцептор вебу.
 */
export async function restoreSession(): Promise<boolean> {
  const first = await checkMe();
  if (first !== 'expired') return first === 'signedIn';

  return withRefreshLock(async () => {
    // Поки чекали на лок, cookie могла оновити інша вкладка чи застосунок —
    // тоді власний refresh надіслав би вже відкликаний токен.
    const again = await checkMe();
    if (again !== 'expired') return again === 'signedIn';
    const refreshed = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (refreshed.ok) return true;
    // 4xx — refresh-токен недійсний; 5xx — збій API, як і для /users/me.
    if (refreshed.status < 500) return false;
    throw new Error(`POST /auth/refresh failed with ${refreshed.status}`);
  });
}

/**
 * Відкликає сесію з cookie; API також стирає cookie. JS сам httpOnly-cookie
 * не прибере, тож без підтвердження від API вихід не вдався — кидаємо.
 */
export async function endSession(): Promise<void> {
  const res = await fetch(`${API_URL}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`POST /auth/logout failed with ${res.status}`);
}

// tsc бачить лише session.ts (імпорт `./session`), тож сигнатури звіряємо тут.
({ restoreSession, endSession }) satisfies typeof NativeSession;

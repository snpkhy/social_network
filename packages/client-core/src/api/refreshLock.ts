// Refresh token ротується при кожному refresh, а повтор старого відкликає сесію.
// Вкладки ділять одну cookie, тож дві одночасні спроби з різних вкладок виглядали б
// як повтор. Web Locks пропускає по одній: друга вкладка чекає й надсилає вже нову cookie.
export const REFRESH_LOCK_NAME = "social-network:auth-refresh";

// Таймаут, бо замок тримається весь запит: завислий refresh інакше блокував би всі вкладки.
export const REFRESH_TIMEOUT_MS = 15_000;

/** Runs `refresh` under the cross-tab Web Lock, or directly where there is none. */
export const withRefreshLock = <T>(
  locks: LockManager | undefined,
  refresh: () => Promise<T>,
): Promise<T> => {
  if (!locks) {
    return refresh();
  }
  // lib.dom типізує результат як Promise<Promise<T>>, хоча request чекає на проміс колбека.
  return locks.request(REFRESH_LOCK_NAME, refresh) as Promise<T>;
};

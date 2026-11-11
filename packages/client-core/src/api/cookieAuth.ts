import { REFRESH_TIMEOUT_MS, withRefreshLock } from "./refreshLock";
import type { AuthAdapter } from "./types";

export interface CookieAuthOptions {
  /** `navigator.locks` where the platform has it; read on every refresh. */
  getLocks?: () => LockManager | undefined;
}

/**
 * Web (Next.js today, Expo web later): the API keeps the session in httpOnly
 * cookies, so the client never sees a token and never sends `X-Client`.
 */
export const createCookieAuth = (
  options: CookieAuthOptions = {},
): AuthAdapter => ({
  configure(http) {
    http.defaults.withCredentials = true;
  },

  async refresh(http) {
    await withRefreshLock(options.getLocks?.(), () =>
      http.post("/auth/refresh", undefined, { timeout: REFRESH_TIMEOUT_MS }),
    );
  },

  async acceptSession(body) {
    return body;
  },

  async logout(http) {
    return http.post("/auth/logout").then((res) => res.data);
  },
});

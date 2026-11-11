import { isAxiosError, type AxiosInstance } from "axios";

import { REFRESH_TIMEOUT_MS } from "./refreshLock";
import type { AuthAdapter, AuthTokens, TokenStore } from "./types";

/**
 * The session is gone: there are no stored tokens, or the API refused the
 * refresh token (revoked, reused or expired). The app goes to the login
 * screen. Any other refresh error (offline, timeout) keeps the tokens.
 */
export class SessionExpiredError extends Error {
  constructor(options?: { cause: unknown }) {
    super("Session expired", options);
    this.name = "SessionExpiredError";
  }
}

const readTokens = (body: unknown): AuthTokens => {
  const { accessToken, refreshToken, accessTokenExpiresAt } = (body ??
    {}) as Partial<Record<keyof AuthTokens, unknown>>;
  if (
    typeof accessToken !== "string" ||
    typeof refreshToken !== "string" ||
    typeof accessTokenExpiresAt !== "string"
  ) {
    // Без X-Client: mobile API ставить cookie замість токенів у тілі.
    throw new Error("Auth response has no tokens");
  }
  return { accessToken, refreshToken, accessTokenExpiresAt };
};

// Помилка axios тримає тіло запиту з refresh token (7 днів): прибираємо його,
// щоб токен не потрапив у логи чи звіти про помилки.
const withoutRequestBody = (error: unknown) => {
  if (isAxiosError(error) && error.config) {
    error.config.data = undefined;
  }
  return error;
};

export interface TokenAuthOptions {
  store: TokenStore;
}

/**
 * iOS / Android (contract §4.1): `X-Client: mobile` on every request, the
 * access token as `Authorization: Bearer`, the refresh token only in request
 * bodies. Never use it in a browser — the API keeps `X-Client` out of CORS so
 * that no web page can ask for tokens in a response body.
 *
 * One adapter per token store: refreshes are single-flighted here, because the
 * API revokes the session when a rotated refresh token is presented again.
 */
export const createTokenAuth = ({ store }: TokenAuthOptions): AuthAdapter => {
  // Кеш у пам'яті, щоб не читати SecureStore на кожен запит.
  let cached: Promise<AuthTokens | null> | undefined;
  let refreshing: Promise<void> | null = null;
  // Росте з кожним входом і виходом: refresh, що почався раніше, не запише токени.
  let session = 0;

  const read = () =>
    (cached ??= store.get().catch((error: unknown) => {
      // Збій читання тимчасовий: наступний запит спробує ще раз.
      cached = undefined;
      throw error;
    }));

  const write = async (tokens: AuthTokens) => {
    cached = Promise.resolve(tokens);
    await store.set(tokens);
  };

  const forget = async () => {
    session += 1;
    cached = Promise.resolve(null);
    await store.clear();
  };

  const refreshOnce = async (http: AxiosInstance) => {
    const started = session;
    const tokens = await read();
    if (!tokens) {
      throw new SessionExpiredError();
    }
    let body: unknown;
    try {
      const res = await http.post(
        "/auth/refresh",
        { refreshToken: tokens.refreshToken },
        { timeout: REFRESH_TIMEOUT_MS },
      );
      body = res.data;
    } catch (error) {
      withoutRequestBody(error);
      if (isAxiosError(error) && error.response?.status === 401) {
        if (started === session) {
          await forget();
        }
        throw new SessionExpiredError({ cause: error });
      }
      throw error;
    }
    const next = readTokens(body);
    if (started !== session) {
      throw new SessionExpiredError();
    }
    await write(next);
  };

  return {
    configure(http) {
      http.defaults.headers.common["X-Client"] = "mobile";
    },

    async authorize(config) {
      const tokens = await read();
      if (tokens) {
        config.headers.set("Authorization", `Bearer ${tokens.accessToken}`);
      }
      return config;
    },

    refresh(http) {
      refreshing ??= refreshOnce(http).finally(() => {
        refreshing = null;
      });
      return refreshing;
    },

    async acceptSession<T>(body: T) {
      const { accessToken, refreshToken, accessTokenExpiresAt, ...rest } =
        body as Record<string, unknown>;
      session += 1;
      await write(
        readTokens({ accessToken, refreshToken, accessTokenExpiresAt }),
      );
      // Токени лишаються тільки в сховищі, а не в стані UI.
      return rest as T;
    },

    async logout(http) {
      // Інакше refresh, що завершиться після виходу, записав би токени назад.
      await refreshing?.catch(() => undefined);
      const tokens = await read().catch(() => null);
      // З цього моменту нові запити й refresh не бачать сесії.
      session += 1;
      cached = Promise.resolve(null);
      try {
        if (!tokens) {
          return undefined;
        }
        return await http
          .post("/auth/logout", { refreshToken: tokens.refreshToken })
          .then((res) => res.data)
          .catch((error: unknown) => {
            throw withoutRequestBody(error);
          });
      } finally {
        await forget();
      }
    },
  };
};

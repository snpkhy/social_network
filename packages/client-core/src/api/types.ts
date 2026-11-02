import type { AxiosInstance, InternalAxiosRequestConfig } from "axios";

/**
 * How a platform authenticates HTTP requests (plan §3.4). Web: httpOnly cookies
 * (`createCookieAuth`). Phones: Bearer tokens kept in a `TokenStore`
 * (`createTokenAuth`, contract §4.1).
 */
export interface AuthAdapter {
  /** Sets instance defaults once: `withCredentials` on web, `X-Client` on phones. */
  configure(http: AxiosInstance): void;
  /** Runs before every request, retries included. */
  authorize?(
    config: InternalAxiosRequestConfig,
  ): InternalAxiosRequestConfig | Promise<InternalAxiosRequestConfig>;
  /**
   * Exchanges the refresh token for a new pair. The API rotates the refresh
   * token on every call and revokes the whole session when an old one comes
   * back, so an adapter must never run two refreshes with the same token.
   */
  refresh(http: AxiosInstance): Promise<void>;
  /** Login / register response body → what the caller gets (phones keep the tokens). */
  acceptSession<T>(body: T): Promise<T>;
  /** Revokes the session on the API and forgets it locally. */
  logout(http: AxiosInstance): Promise<unknown>;
}

/** The token triple native clients get from login, register and refresh (§4.1). */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  /** ISO 8601, from the access token's `exp`. */
  accessTokenExpiresAt: string;
}

/**
 * Where a phone keeps its tokens (`expo-secure-store` in the app, never
 * AsyncStorage). `get` resolves `null` when there is no session; a rejection
 * is a transient failure (e.g. a locked Keychain), never "logged out".
 */
export interface TokenStore {
  get(): Promise<AuthTokens | null>;
  set(tokens: AuthTokens): Promise<void>;
  clear(): Promise<void>;
}

/** Puts one file into a multipart body. Web: `Blob`/`File`; phones: `{ uri, name, type }`. */
export interface UploadAdapter<TFile> {
  append(form: FormData, field: string, file: TFile, fileName?: string): void;
}

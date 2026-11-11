import axios, {
  isAxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";

import type { AuthAdapter, UploadAdapter } from "./types";

export interface ApiClientOptions<TFile> {
  /** API origin without a trailing slash. */
  baseURL: string;
  auth: AuthAdapter;
  uploads: UploadAdapter<TFile>;
  /**
   * A refresh failed: every request waiting for it is rejected with `error`.
   * Web redirects to the login page; phones check for `SessionExpiredError`.
   */
  onRefreshFailed?: (error: unknown) => void;
}

/** Optional fields of a voice or round-video note upload. */
export interface RecordingUploadOptions {
  encryptionIv?: string | undefined;
  encryptionVersion?: number | undefined;
  keyVersion?: number | undefined;
}

type RetriableRequest = InternalAxiosRequestConfig & { _retry?: boolean };

// 401 тут означає невірні дані входу або мертвий refresh — оновлювати нічого.
const NO_REFRESH_PATHS = ["/auth/refresh", "/auth/login"];

// Типовий Content-Type інстансу — application/json, а це ламає multipart:
// межу (boundary) має поставити платформа.
const multipart = (config: AxiosRequestConfig = {}): AxiosRequestConfig => ({
  ...config,
  transformRequest: [
    (data: unknown, headers) => {
      if (data instanceof FormData) {
        headers.delete("Content-Type");
      }
      return data;
    },
  ],
});

/**
 * One HTTP client per app: an axios instance with the platform's auth and
 * upload adapters, plus the endpoints whose shape depends on them (session
 * start/end and multipart uploads). Plain JSON endpoints use `http` directly.
 *
 * On a 401 it refreshes once — parallel failures wait for the same refresh —
 * and retries each request once.
 */
export const createApiClient = <TFile>(options: ApiClientOptions<TFile>) => {
  const { auth, uploads } = options;

  const http = axios.create({
    baseURL: options.baseURL,
    headers: { "Content-Type": "application/json" },
  });
  auth.configure(http);
  if (auth.authorize) {
    http.interceptors.request.use(
      (config) => auth.authorize?.(config) ?? config,
    );
  }

  let refreshing: Promise<void> | null = null;

  /** Single-flight refresh, also for callers outside axios (socket `connect_error` 401). */
  const refreshSession = (): Promise<void> => {
    refreshing ??= auth
      .refresh(http)
      .catch((error: unknown) => {
        options.onRefreshFailed?.(error);
        throw error;
      })
      .finally(() => {
        refreshing = null;
      });
    return refreshing;
  };

  http.interceptors.response.use(undefined, async (error: unknown) => {
    if (
      !isAxiosError(error) ||
      error.response?.status !== 401 ||
      !error.config
    ) {
      throw error;
    }
    const request: RetriableRequest = error.config;
    const url = request.url ?? "";
    if (request._retry || NO_REFRESH_PATHS.some((path) => url.includes(path))) {
      throw error;
    }
    request._retry = true;
    await refreshSession();
    return http(request);
  });

  const appendRecording = (
    form: FormData,
    file: TFile,
    fileName: string,
    durationMs: number,
    tempId: string,
    { encryptionIv, encryptionVersion, keyVersion }: RecordingUploadOptions,
  ) => {
    uploads.append(form, "file", file, fileName);
    form.append("durationMs", String(durationMs));
    form.append("tempId", tempId);
    if (encryptionIv) form.append("encryptionIv", encryptionIv);
    if (encryptionVersion !== undefined)
      form.append("encryptionVersion", String(encryptionVersion));
    if (keyVersion !== undefined) form.append("keyVersion", String(keyVersion));
  };

  return {
    http,
    refreshSession,

    async register(data: object) {
      const res = await http.post("/auth/register", data);
      return auth.acceptSession(res.data);
    },

    async login(data: object) {
      const res = await http.post("/auth/login", data);
      return auth.acceptSession(res.data);
    },

    logout() {
      return auth.logout(http);
    },

    async uploadAvatar(file: TFile) {
      const form = new FormData();
      uploads.append(form, "file", file);
      return http
        .post("/users/me/avatar", form, multipart())
        .then((res) => res.data);
    },

    /** `fileName`'s extension must match the recorded container. */
    async sendVoiceMessage(
      chatId: string,
      file: TFile,
      fileName: string,
      durationMs: number,
      tempId: string,
      encryption: RecordingUploadOptions = {},
    ) {
      const form = new FormData();
      appendRecording(form, file, fileName, durationMs, tempId, encryption);
      return http
        .post(`/voice-messages/${chatId}`, form, multipart())
        .then((res) => res.data);
    },

    /** `fileName`'s extension must match the recorded container. */
    async sendVideoMessage(
      chatId: string,
      file: TFile,
      fileName: string,
      durationMs: number,
      tempId: string,
      encryption: RecordingUploadOptions = {},
    ) {
      const form = new FormData();
      appendRecording(form, file, fileName, durationMs, tempId, encryption);
      return http
        .post(`/video-messages/${chatId}`, form, multipart())
        .then((res) => res.data);
    },

    async sendMediaFile(
      chatId: string,
      file: TFile,
      tempId: string,
      options: {
        caption?: string | undefined;
        replyToMessageId?: string | undefined;
        /** 0–100. */
        onUploadProgress?: ((progress: number) => void) | undefined;
      } = {},
    ) {
      const { caption, replyToMessageId, onUploadProgress } = options;
      const form = new FormData();
      uploads.append(form, "file", file);
      form.append("tempId", tempId);
      if (caption) {
        form.append("text", caption);
      }
      if (replyToMessageId) {
        form.append("replyToMessageId", replyToMessageId);
      }
      return http
        .post(
          `/media-messages/${chatId}`,
          form,
          multipart(
            onUploadProgress
              ? {
                  onUploadProgress: ({ loaded, total }) => {
                    onUploadProgress(Math.round((loaded / (total ?? 1)) * 100));
                  },
                }
              : {},
          ),
        )
        .then((res) => res.data);
    },
  };
};

export type ApiClient<TFile> = ReturnType<typeof createApiClient<TFile>>;

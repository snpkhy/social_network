import axios from "axios";
import { RegisterDto, LoginDto, UpdateProfileDto } from "@repo/types";
import { API_URL } from "./apiUrl";
import type { MessagePage, MyChatKeyEnvelope } from "@/types/chat";

const $api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: any) => void;
  reject: (reason?: any) => void;
}> = [];

// Refresh token ротується при кожному refresh, а повтор старого відкликає сесію.
// Вкладки ділять одну cookie, тож дві одночасні спроби з різних вкладок виглядали б
// як повтор. Web Locks пропускає по одній: друга вкладка чекає й надсилає вже нову cookie.
const REFRESH_LOCK = "social-network:auth-refresh";

export const withRefreshLock = <T>(refresh: () => Promise<T>): Promise<T> => {
  if (typeof navigator === "undefined" || !navigator.locks) {
    return refresh();
  }
  // lib.dom типізує результат як Promise<Promise<T>>, хоча request чекає на проміс колбека.
  return navigator.locks.request(REFRESH_LOCK, refresh) as Promise<T>;
};

const processQueue = (error: any) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve();
    }
  });
  failedQueue = [];
};

$api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (
        originalRequest.url.includes("/auth/refresh") ||
        originalRequest.url.includes("/auth/login")
      ) {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => {
            return $api(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Таймаут, бо замок тримається весь запит: завислий refresh інакше блокував би всі вкладки.
        await withRefreshLock(() =>
          $api.post("/auth/refresh", undefined, { timeout: 15_000 }),
        );

        processQueue(null);
        return $api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError);
        if (
          typeof window !== "undefined" &&
          !window.location.pathname.startsWith("/auth")
        ) {
          window.location.href = "/auth/login";
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export const api = {
  async register(data: RegisterDto) {
    return $api.post("/auth/register", data).then((res) => res.data);
  },

  async login(data: LoginDto) {
    return $api.post("/auth/login", data).then((res) => res.data);
  },

  async logout() {
    return $api.post("/auth/logout").then((res) => res.data);
  },

  async getMe() {
    return $api.get("/users/me").then((res) => res.data);
  },

  async updateMe(data: UpdateProfileDto) {
    return $api.patch("/users/me", data).then((res) => res.data);
  },

  async updateMyEncryptionKey(data: {
    publicKey: string;
    algorithm: string;
    fingerprint: string;
  }) {
    return $api.put("/users/me/encryption-key", data).then((res) => res.data);
  },

  async uploadAvatar(file: File) {
    const form = new FormData();
    form.append("file", file);
    // Instance default is application/json — that breaks multipart; let the browser set boundary.
    return $api
      .post("/users/me/avatar", form, {
        transformRequest: [
          (data, headers) => {
            if (data instanceof FormData) {
              delete (headers as Record<string, string>)["Content-Type"];
            }
            return data;
          },
        ],
      })
      .then((res) => res.data);
  },

  async getChats() {
    return $api.get("/chats").then((res) => res.data);
  },

  async getChat(chatId: string) {
    return $api.get(`/chats/${chatId}`).then((res) => res.data);
  },

  async getChatKeyEnvelopes(chatId: string) {
    return $api
      .get(`/chats/${chatId}/key-envelopes`)
      .then((res) => res.data as MyChatKeyEnvelope[]);
  },

  async getUnreadMessagesCount() {
    return $api
      .get("/chats/unread-count")
      .then((res) => res.data.total as number);
  },

  async markChatAsRead(chatId: string) {
    return $api.post(`/chats/${chatId}/read`).then((res) => res.data);
  },

  // Сторінка історії: `items` від найновіших до старіших, `nextCursor` —
  // для старшої сторінки (`before`), `prevCursor` — для новішої (`after`),
  // `null` — далі повідомлень немає. `around` — вікно навколо повідомлення.
  async getMessages(
    chatId: string,
    params: {
      before?: string;
      after?: string;
      around?: string;
      limit?: number;
    } = {},
  ): Promise<MessagePage> {
    return $api
      .get(`/messages/${chatId}`, { params })
      .then((res) => res.data);
  },

  async toggleMessageReaction(messageId: string, emoji: string) {
    return $api
      .post(`/messages/${messageId}/reactions`, { emoji })
      .then((res) => res.data);
  },

  async editMessage(
    messageId: string,
    data: {
      encryptedPayload: string;
      encryptionIv: string;
      encryptionVersion?: number;
      keyVersion: number;
    },
  ) {
    return $api.patch(`/messages/${messageId}`, data).then((res) => res.data);
  },

  async editMessagesBulk(
    items: Array<{
      messageId: string;
      encryptedPayload: string;
      encryptionIv: string;
      encryptionVersion?: number;
      keyVersion: number;
    }>,
  ) {
    return $api.patch("/messages/bulk/edit", { items }).then((res) => res.data);
  },

  async deleteMessage(messageId: string) {
    return $api.delete(`/messages/${messageId}`).then((res) => res.data);
  },

  async deleteMessagesBulk(messageIds: string[]) {
    return $api
      .delete("/messages/bulk", { data: { messageIds } })
      .then((res) => res.data);
  },

  async deleteMessageForEveryone(messageId: string) {
    return $api
      .delete(`/messages/${messageId}/for-everyone`)
      .then((res) => res.data);
  },

  async searchUser(username: string) {
    return $api
      .get(`/users/search?username=${encodeURIComponent(username)}`)
      .then((res) => res.data);
  },

  async createDirectChat(userId: string) {
    return $api.post("/chats/direct", { userId }).then((res) => res.data);
  },

  async syncChatEncryption(
    chatId: string,
    data: {
      keyVersion: number;
      algorithm: "AES-GCM-256";
      wrappedKeys: Array<{
        userId: string;
        wrappedKey: string;
        recipientKeyFingerprint?: string;
      }>;
    },
  ) {
    return $api
      .post(`/chats/${chatId}/encryption/sync`, data)
      .then((res) => res.data);
  },

  async sendVoiceMessage(
    chatId: string,
    audioBlob: Blob,
    durationMs: number,
    tempId: string,
    encryptionIv?: string,
    encryptionVersion?: number,
    keyVersion?: number,
    /** Extension must match the recorded container, see `recordingFileName`. */
    fileName = "voice.webm",
  ) {
    const form = new FormData();
    form.append("file", audioBlob, fileName);
    form.append("durationMs", String(durationMs));
    form.append("tempId", tempId);
    if (encryptionIv) form.append("encryptionIv", encryptionIv);
    if (encryptionVersion !== undefined) form.append("encryptionVersion", String(encryptionVersion));
    if (keyVersion !== undefined) form.append("keyVersion", String(keyVersion));

    return $api
      .post(`/voice-messages/${chatId}`, form, {
        transformRequest: [
          (data, headers) => {
            if (data instanceof FormData) {
              delete (headers as Record<string, string>)["Content-Type"];
            }
            return data;
          },
        ],
      })
      .then((res) => res.data);
  },

  async sendVideoMessage(
    chatId: string,
    videoBlob: Blob,
    durationMs: number,
    tempId: string,
    encryptionIv?: string,
    encryptionVersion?: number,
    keyVersion?: number,
    /** Extension must match the recorded container, see `recordingFileName`. */
    fileName = "video.webm",
  ) {
    const form = new FormData();
    form.append("file", videoBlob, fileName);
    form.append("durationMs", String(durationMs));
    form.append("tempId", tempId);
    if (encryptionIv) form.append("encryptionIv", encryptionIv);
    if (encryptionVersion !== undefined) form.append("encryptionVersion", String(encryptionVersion));
    if (keyVersion !== undefined) form.append("keyVersion", String(keyVersion));

    return $api
      .post(`/video-messages/${chatId}`, form, {
        transformRequest: [
          (data, headers) => {
            if (data instanceof FormData) {
              delete (headers as Record<string, string>)["Content-Type"];
            }
            return data;
          },
        ],
      })
      .then((res) => res.data);
  },

  async sendMediaFile(
    chatId: string,
    file: File,
    tempId: string,
    caption?: string,
    replyToMessageId?: string,
    onUploadProgress?: (progress: number) => void,
  ) {
    const form = new FormData();
    form.append("file", file, file.name);
    form.append("tempId", tempId);
    if (caption) {
      form.append("text", caption);
    }
    if (replyToMessageId) {
      form.append("replyToMessageId", replyToMessageId);
    }
    const config = {
      transformRequest: [
        (data: unknown, headers: Record<string, string>) => {
          if (data instanceof FormData) {
            delete headers["Content-Type"];
          }
          return data;
        },
      ],
      ...(onUploadProgress
        ? {
            onUploadProgress: (progressEvent: { loaded: number; total?: number }) => {
              const total = progressEvent.total ?? 1;
              const pct = Math.round((progressEvent.loaded / total) * 100);
              onUploadProgress(pct);
            },
          }
        : {}),
    };
    return $api.post(`/media-messages/${chatId}`, form, config).then((res) => res.data);
  },

  async getPinnedMessages(chatId: string) {
    return $api.get(`/messages/${chatId}/pinned`).then((res) => res.data);
  },

  async pinMessage(
    chatId: string,
    messageId: string,
    keepPrevious: boolean = false,
    forEveryone: boolean = true,
  ) {
    return $api
      .post(`/messages/${chatId}/pin`, { messageId, keepPrevious, forEveryone })
      .then((res) => res.data);
  },

  async unpinMessage(chatId: string, messageId: string) {
    return $api.delete(`/messages/${chatId}/pin/${messageId}`).then((res) => res.data);
  },

  async getDetectedCountry(refresh: boolean, signal?: AbortSignal) {
    return $api
      .get<{ countryCode?: string; detected?: boolean }>("/location/country", {
        ...(refresh ? { params: { refresh: 1 } } : {}),
        ...(signal ? { signal } : {}),
      })
      .then((res) => res.data);
  },
};


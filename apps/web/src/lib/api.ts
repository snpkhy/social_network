import {
  blobUploads,
  createApiClient,
  createCookieAuth,
} from "@repo/client-core";
import { RegisterDto, LoginDto, UpdateProfileDto } from "@repo/types";
import { API_URL } from "./apiUrl";
import type { MessagePage, MyChatKeyEnvelope } from "@/types/chat";

// Web: httpOnly cookies, refresh під Web Lock між вкладками (`createCookieAuth`).
export const apiClient = createApiClient({
  baseURL: API_URL,
  auth: createCookieAuth({
    getLocks: () =>
      typeof navigator === "undefined" ? undefined : navigator.locks,
  }),
  uploads: blobUploads,
  onRefreshFailed: () => {
    if (
      typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/auth")
    ) {
      window.location.href = "/auth/login";
    }
  },
});

const $api = apiClient.http;

export const api = {
  async register(data: RegisterDto) {
    return apiClient.register(data);
  },

  async login(data: LoginDto) {
    return apiClient.login(data);
  },

  async logout() {
    return apiClient.logout();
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
    return apiClient.uploadAvatar(file);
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
  // для наступної (старшої) сторінки або `null`, якщо старіших немає.
  async getMessages(
    chatId: string,
    params: { before?: string; limit?: number } = {},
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
    return apiClient.sendVoiceMessage(chatId, audioBlob, fileName, durationMs, tempId, {
      encryptionIv,
      encryptionVersion,
      keyVersion,
    });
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
    return apiClient.sendVideoMessage(chatId, videoBlob, fileName, durationMs, tempId, {
      encryptionIv,
      encryptionVersion,
      keyVersion,
    });
  },

  async sendMediaFile(
    chatId: string,
    file: File,
    tempId: string,
    caption?: string,
    replyToMessageId?: string,
    onUploadProgress?: (progress: number) => void,
  ) {
    return apiClient.sendMediaFile(chatId, file, tempId, {
      caption,
      replyToMessageId,
      onUploadProgress,
    });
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


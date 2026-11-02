import { describe, expect, it, vi } from "vitest";

import { createCookieAuth } from "./cookieAuth";
import { createApiClient } from "./createApiClient";
import { fakeServer, type FakeReply } from "./fakeServer";
import { REFRESH_LOCK_NAME } from "./refreshLock";
import { blobUploads } from "./uploads";

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

const createWebClient = (
  options: {
    onRefreshFailed?: (error: unknown) => void;
    locks?: LockManager;
  } = {},
) =>
  createApiClient({
    baseURL: "http://api.test",
    auth: createCookieAuth({ getLocks: () => options.locks }),
    uploads: blobUploads,
    ...(options.onRefreshFailed
      ? { onRefreshFailed: options.onRefreshFailed }
      : {}),
  });

describe("createApiClient with cookie auth (web)", () => {
  it("sends cookies, JSON and never X-Client", async () => {
    const client = createWebClient();
    const requests = fakeServer(client.http, () => ({
      status: 200,
      data: { ok: true },
    }));

    await expect(
      client.http.get("/users/me").then((r) => r.data),
    ).resolves.toEqual({
      ok: true,
    });
    const [request] = requests;
    expect(request?.withCredentials).toBe(true);
    expect(request?.baseURL).toBe("http://api.test");
    expect(request?.headers.get("Content-Type")).toBe("application/json");
    expect(request?.headers.has("X-Client")).toBe(false);
    expect(request?.headers.has("Authorization")).toBe(false);
  });

  it("refreshes once for parallel 401s and retries each request", async () => {
    const client = createWebClient();
    let refreshed = false;
    const refreshReply = deferred<FakeReply>();
    const requests = fakeServer(client.http, (request) => {
      if (request.url === "/auth/refresh") {
        return refreshReply.promise.then((reply) => {
          refreshed = true;
          return reply;
        });
      }
      return refreshed
        ? { status: 200, data: request.url }
        : { status: 401, data: { message: "Unauthorized" } };
    });

    const results = Promise.all([
      client.http.get("/chats").then((r) => r.data),
      client.http.get("/users/me").then((r) => r.data),
    ]);
    await vi.waitFor(() =>
      expect(requests.filter((r) => r.url === "/auth/refresh")).toHaveLength(1),
    );
    refreshReply.resolve({ status: 200, data: { message: "Refreshed" } });

    await expect(results).resolves.toEqual(["/chats", "/users/me"]);
    const refresh = requests.find((r) => r.url === "/auth/refresh");
    expect(refresh?.data).toBeUndefined();
    expect(refresh?.timeout).toBe(15_000);
    expect(requests.filter((r) => r.url === "/auth/refresh")).toHaveLength(1);
  });

  it("runs the refresh under the Web Lock", async () => {
    const request = vi.fn((_name: string, callback: () => Promise<unknown>) =>
      callback(),
    );
    const client = createWebClient({
      locks: { request } as unknown as LockManager,
    });
    let refreshed = false;
    fakeServer(client.http, (req) => {
      if (req.url === "/auth/refresh") {
        refreshed = true;
        return { status: 200 };
      }
      return { status: refreshed ? 200 : 401 };
    });

    await client.http.get("/chats");
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(
      REFRESH_LOCK_NAME,
      expect.any(Function),
    );
  });

  it("rejects every waiting request when the refresh fails", async () => {
    const onRefreshFailed = vi.fn();
    const client = createWebClient({ onRefreshFailed });
    const requests = fakeServer(client.http, () => ({ status: 401 }));

    const results = await Promise.allSettled([
      client.http.get("/chats"),
      client.http.get("/users/me"),
    ]);

    expect(results.map((r) => r.status)).toEqual(["rejected", "rejected"]);
    expect(requests.filter((r) => r.url === "/auth/refresh")).toHaveLength(1);
    expect(onRefreshFailed).toHaveBeenCalledTimes(1);
    const [error] = onRefreshFailed.mock.calls[0] ?? [];
    expect((results[0] as PromiseRejectedResult).reason).toBe(error);
    expect((results[1] as PromiseRejectedResult).reason).toBe(error);
  });

  it("retries a request only once", async () => {
    const client = createWebClient();
    const requests = fakeServer(client.http, (request) =>
      request.url === "/auth/refresh" ? { status: 200 } : { status: 401 },
    );

    await expect(client.http.get("/chats")).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(requests.map((r) => r.url)).toEqual([
      "/chats",
      "/auth/refresh",
      "/chats",
    ]);
  });

  it("does not refresh after a failed login", async () => {
    const onRefreshFailed = vi.fn();
    const client = createWebClient({ onRefreshFailed });
    const requests = fakeServer(client.http, () => ({ status: 401 }));

    await expect(
      client.login({ phone: "+380", password: "x" }),
    ).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(requests.map((r) => r.url)).toEqual(["/auth/login"]);
    expect(onRefreshFailed).not.toHaveBeenCalled();
  });

  it("returns login and register bodies unchanged and logs out with the cookie", async () => {
    const client = createWebClient();
    const requests = fakeServer(client.http, (request) => ({
      status: 200,
      data: { message: request.url, user: { id: "u1" } },
    }));

    await expect(
      client.login({ phone: "+380", password: "x" }),
    ).resolves.toEqual({
      message: "/auth/login",
      user: { id: "u1" },
    });
    await expect(client.register({ phone: "+380" })).resolves.toEqual({
      message: "/auth/register",
      user: { id: "u1" },
    });
    await expect(client.logout()).resolves.toEqual({
      message: "/auth/logout",
      user: { id: "u1" },
    });
    expect(requests.at(-1)?.data).toBeUndefined();
  });

  it("shares one refresh between axios and refreshSession", async () => {
    const client = createWebClient();
    const refreshReply = deferred<FakeReply>();
    let refreshed = false;
    const requests = fakeServer(client.http, (request) => {
      if (request.url === "/auth/refresh") {
        return refreshReply.promise.then((reply) => {
          refreshed = true;
          return reply;
        });
      }
      return { status: refreshed ? 200 : 401 };
    });

    const viaSocket = client.refreshSession();
    const viaHttp = client.http.get("/chats");
    await vi.waitFor(() =>
      expect(requests.some((r) => r.url === "/chats")).toBe(true),
    );
    refreshReply.resolve({ status: 200 });
    await Promise.all([viaSocket, viaHttp]);
    expect(requests.filter((r) => r.url === "/auth/refresh")).toHaveLength(1);
  });
});

describe("createApiClient uploads", () => {
  it("sends multipart without the JSON content type", async () => {
    const client = createWebClient();
    const requests = fakeServer(client.http, () => ({
      status: 201,
      data: { id: "m1" },
    }));
    const file = new File(["photo"], "cat.png", { type: "image/png" });

    await client.sendMediaFile("chat-1", file, "temp-1", {
      caption: "hi",
      replyToMessageId: "m0",
    });

    const [request] = requests;
    expect(request?.url).toBe("/media-messages/chat-1");
    // Типовий JSON перетворив би FormData на JSON; межу multipart ставить
    // браузер або React Native (адаптери axios знімають Content-Type для FormData).
    expect(request?.headers.get("Content-Type")).not.toMatch(/json/);
    expect(request?.data).toBeInstanceOf(FormData);
    const form = request?.data as FormData;
    expect((form.get("file") as File).name).toBe("cat.png");
    expect(form.get("tempId")).toBe("temp-1");
    expect(form.get("text")).toBe("hi");
    expect(form.get("replyToMessageId")).toBe("m0");
  });

  it("omits empty media fields and reports progress in percent", async () => {
    const client = createWebClient();
    const progress = vi.fn();
    const requests = fakeServer(client.http, (request) => {
      request.onUploadProgress?.({
        loaded: 50,
        total: 200,
        bytes: 50,
        lengthComputable: true,
      });
      return { status: 201 };
    });

    await client.sendMediaFile("chat-1", new File(["x"], "a.txt"), "temp-1", {
      onUploadProgress: progress,
    });

    const form = requests[0]?.data as FormData;
    expect(form.has("text")).toBe(false);
    expect(form.has("replyToMessageId")).toBe(false);
    expect(progress).toHaveBeenCalledWith(25);
  });

  it("uploads voice and video notes with their encryption fields", async () => {
    const client = createWebClient();
    const requests = fakeServer(client.http, () => ({ status: 201 }));
    const blob = new Blob(["note"]);

    await client.sendVoiceMessage("chat-1", blob, "voice.m4a", 1200, "temp-1", {
      encryptionIv: "abcd",
      encryptionVersion: 1,
      keyVersion: 3,
    });
    await client.sendVideoMessage("chat-1", blob, "video.webm", 900, "temp-2");

    const voice = requests[0]?.data as FormData;
    expect(requests[0]?.url).toBe("/voice-messages/chat-1");
    expect((voice.get("file") as File).name).toBe("voice.m4a");
    expect(voice.get("durationMs")).toBe("1200");
    expect(voice.get("tempId")).toBe("temp-1");
    expect(voice.get("encryptionIv")).toBe("abcd");
    expect(voice.get("encryptionVersion")).toBe("1");
    expect(voice.get("keyVersion")).toBe("3");

    const video = requests[1]?.data as FormData;
    expect(requests[1]?.url).toBe("/video-messages/chat-1");
    expect((video.get("file") as File).name).toBe("video.webm");
    expect(video.has("encryptionIv")).toBe(false);
    expect(video.has("encryptionVersion")).toBe(false);
    expect(video.has("keyVersion")).toBe(false);
  });

  it("uploads an avatar under its own name", async () => {
    const client = createWebClient();
    const requests = fakeServer(client.http, () => ({ status: 200 }));

    await client.uploadAvatar(
      new File(["x"], "me.jpg", { type: "image/jpeg" }),
    );

    expect(requests[0]?.url).toBe("/users/me/avatar");
    expect(((requests[0]?.data as FormData).get("file") as File).name).toBe(
      "me.jpg",
    );
  });
});

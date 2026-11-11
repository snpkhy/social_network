import type { AxiosError } from "axios";
import { describe, expect, it, vi } from "vitest";

import { createApiClient } from "./createApiClient";
import { fakeServer, jsonBody, type FakeReply } from "./fakeServer";
import { createTokenAuth, SessionExpiredError } from "./tokenAuth";
import type { AuthTokens, TokenStore } from "./types";
import { nativeFileUploads } from "./uploads";

const pair = (n: number): AuthTokens => ({
  accessToken: `access-${n}`,
  refreshToken: `refresh-${n}`,
  accessTokenExpiresAt: `2026-11-02T12:${String(n).padStart(2, "0")}:00.000Z`,
});

const memoryStore = (initial: AuthTokens | null = null) => {
  let tokens = initial;
  const store = {
    get: vi.fn(async () => tokens),
    set: vi.fn(async (next: AuthTokens) => {
      tokens = next;
    }),
    clear: vi.fn(async () => {
      tokens = null;
    }),
  } satisfies TokenStore;
  return { store, current: () => tokens };
};

const createNativeClient = (
  store: TokenStore,
  onRefreshFailed?: (error: unknown) => void,
) =>
  createApiClient({
    baseURL: "http://10.0.2.2:8000",
    auth: createTokenAuth({ store }),
    uploads: nativeFileUploads,
    ...(onRefreshFailed ? { onRefreshFailed } : {}),
  });

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

/** A server whose current pair is `<valid>`; refresh issues the next pair. */
const tokenServer = (
  http: Parameters<typeof fakeServer>[0],
  state: {
    valid: number;
    accessExpired?: boolean;
    refreshReply?: Promise<FakeReply>;
  },
) =>
  fakeServer(http, async (request) => {
    if (request.url === "/auth/refresh") {
      const body = jsonBody(request) as { refreshToken?: string };
      if (state.refreshReply) return state.refreshReply;
      if (body.refreshToken !== `refresh-${state.valid}`)
        return { status: 401 };
      state.valid += 1;
      state.accessExpired = false;
      return {
        status: 200,
        data: { message: "Refreshed", ...pair(state.valid) },
      };
    }
    const authorized =
      !state.accessExpired &&
      request.headers.get("Authorization") === `Bearer access-${state.valid}`;
    return authorized ? { status: 200, data: request.url } : { status: 401 };
  });

describe("createTokenAuth (iOS / Android)", () => {
  it("logs in with X-Client: mobile, keeps the tokens and returns the rest", async () => {
    const { store, current } = memoryStore();
    const client = createNativeClient(store);
    const requests = fakeServer(client.http, () => ({
      status: 200,
      data: { message: "Logged in", user: { id: "u1" }, ...pair(1) },
    }));

    await expect(
      client.login({ phone: "+380", password: "x" }),
    ).resolves.toEqual({
      message: "Logged in",
      user: { id: "u1" },
    });
    expect(current()).toEqual(pair(1));
    expect(requests[0]?.headers.get("X-Client")).toBe("mobile");
    expect(requests[0]?.withCredentials).toBeFalsy();
  });

  it("refuses a session response without tokens", async () => {
    const { store } = memoryStore();
    const client = createNativeClient(store);
    fakeServer(client.http, () => ({
      status: 200,
      data: { message: "ok", user: {} },
    }));

    await expect(client.register({ phone: "+380" })).rejects.toThrow(
      "Auth response has no tokens",
    );
    expect(store.set).not.toHaveBeenCalled();
  });

  it("sends the access token as Bearer and reads the store once", async () => {
    const { store } = memoryStore(pair(1));
    const client = createNativeClient(store);
    const requests = tokenServer(client.http, { valid: 1 });

    await client.http.get("/chats");
    await client.http.get("/users/me");

    expect(requests.map((r) => r.headers.get("Authorization"))).toEqual([
      "Bearer access-1",
      "Bearer access-1",
    ]);
    expect(requests[0]?.headers.get("X-Client")).toBe("mobile");
    expect(store.get).toHaveBeenCalledTimes(1);
  });

  it("refreshes with the body token once for parallel 401s and retries with the new pair", async () => {
    const { store, current } = memoryStore(pair(1));
    const client = createNativeClient(store);
    const requests = tokenServer(client.http, {
      valid: 1,
      accessExpired: true,
    });

    await expect(
      Promise.all([
        client.http.get("/chats").then((r) => r.data),
        client.http.get("/users/me").then((r) => r.data),
      ]),
    ).resolves.toEqual(["/chats", "/users/me"]);
    const refreshes = requests.filter((r) => r.url === "/auth/refresh");
    expect(refreshes.map(jsonBody)).toEqual([{ refreshToken: "refresh-1" }]);
    expect(requests.at(-1)?.headers.get("Authorization")).toBe(
      "Bearer access-2",
    );
    expect(current()).toEqual(pair(2));
  });

  it("single-flights refreshes of one adapter shared by two clients", async () => {
    const { store } = memoryStore(pair(1));
    const auth = createTokenAuth({ store });
    const make = () =>
      createApiClient({
        baseURL: "http://api",
        auth,
        uploads: nativeFileUploads,
      });
    const first = make();
    const second = make();
    const reply = deferred<FakeReply>();
    const refreshes: unknown[] = [];
    for (const client of [first, second]) {
      fakeServer(client.http, (request) => {
        refreshes.push(jsonBody(request));
        return reply.promise;
      });
    }

    const both = Promise.all([first.refreshSession(), second.refreshSession()]);
    reply.resolve({ status: 200, data: pair(2) });
    await both;
    expect(refreshes).toEqual([{ refreshToken: "refresh-1" }]);
  });

  it("forgets the tokens and reports SessionExpiredError when the API refuses the refresh", async () => {
    const { store, current } = memoryStore(pair(1));
    const onRefreshFailed = vi.fn();
    const client = createNativeClient(store, onRefreshFailed);
    tokenServer(client.http, { valid: 5 });

    const error = await client.http.get("/chats").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SessionExpiredError);
    expect(onRefreshFailed).toHaveBeenCalledWith(error);
    expect(current()).toBeNull();
  });

  it("keeps the tokens when the refresh fails for another reason", async () => {
    const { store, current } = memoryStore(pair(1));
    const onRefreshFailed = vi.fn();
    const client = createNativeClient(store, onRefreshFailed);
    tokenServer(client.http, {
      valid: 5,
      refreshReply: Promise.resolve({ status: 503 }),
    });

    const error = await client.http.get("/chats").catch((e: unknown) => e);

    expect(error).not.toBeInstanceOf(SessionExpiredError);
    expect(onRefreshFailed).toHaveBeenCalledWith(error);
    expect(current()).toEqual(pair(1));
    expect(store.clear).not.toHaveBeenCalled();
  });

  it("does not store a refresh response without tokens", async () => {
    const { store, current } = memoryStore(pair(1));
    const client = createNativeClient(store);
    tokenServer(client.http, {
      valid: 5,
      refreshReply: Promise.resolve({
        status: 200,
        data: { message: "Refreshed" },
      }),
    });

    await expect(client.refreshSession()).rejects.toThrow(
      "Auth response has no tokens",
    );
    expect(current()).toEqual(pair(1));
  });

  it("fails a refresh without a stored session before calling the API", async () => {
    const { store } = memoryStore();
    const client = createNativeClient(store);
    const requests = fakeServer(client.http, () => ({ status: 401 }));

    await expect(client.http.get("/chats")).rejects.toBeInstanceOf(
      SessionExpiredError,
    );
    expect(requests.map((r) => r.url)).toEqual(["/chats"]);
    expect(requests[0]?.headers.has("Authorization")).toBe(false);
  });

  it("retries the store after a failed read instead of treating it as logged out", async () => {
    const { store } = memoryStore(pair(1));
    store.get.mockRejectedValueOnce(new Error("Keychain locked"));
    const client = createNativeClient(store);
    const requests = tokenServer(client.http, { valid: 1 });

    await expect(client.http.get("/chats")).rejects.toThrow("Keychain locked");
    await expect(client.http.get("/chats")).resolves.toMatchObject({
      status: 200,
    });
    expect(requests).toHaveLength(1);
    expect(store.clear).not.toHaveBeenCalled();
  });

  it("logs out with the body token and forgets the session even if the request fails", async () => {
    const { store, current } = memoryStore(pair(1));
    const client = createNativeClient(store);
    const bodies: unknown[] = [];
    fakeServer(client.http, (request) => {
      bodies.push(jsonBody(request));
      return { status: 500 };
    });

    await expect(client.logout()).rejects.toMatchObject({
      response: { status: 500 },
    });
    expect(bodies).toEqual([{ refreshToken: "refresh-1" }]);
    expect(current()).toBeNull();
  });

  it("waits for a running refresh before logging out", async () => {
    const { store, current } = memoryStore(pair(1));
    const client = createNativeClient(store);
    const reply = deferred<FakeReply>();
    const requests = fakeServer(client.http, (request) =>
      request.url === "/auth/refresh" ? reply.promise : { status: 200 },
    );

    const refresh = client.refreshSession();
    const logout = client.logout();
    reply.resolve({ status: 200, data: pair(2) });
    await Promise.all([refresh, logout]);

    expect(requests.map((r) => r.url)).toEqual([
      "/auth/refresh",
      "/auth/logout",
    ]);
    expect(jsonBody(requests[1]!)).toEqual({ refreshToken: "refresh-2" });
    expect(current()).toBeNull();
  });

  it("does not refresh a session that is being logged out", async () => {
    const { store, current } = memoryStore(pair(1));
    const client = createNativeClient(store);
    const reply = deferred<FakeReply>();
    const requests = fakeServer(client.http, () => reply.promise);

    const logout = client.logout();
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    await expect(client.refreshSession()).rejects.toBeInstanceOf(
      SessionExpiredError,
    );
    reply.resolve({ status: 200 });
    await logout;

    expect(requests.map((r) => r.url)).toEqual(["/auth/logout"]);
    expect(current()).toBeNull();
  });

  it("drops the result of a refresh that a new login overtook", async () => {
    const { store, current } = memoryStore(pair(1));
    const client = createNativeClient(store);
    const refreshReply = deferred<FakeReply>();
    fakeServer(client.http, (request) =>
      request.url === "/auth/refresh"
        ? refreshReply.promise
        : { status: 200, data: { user: { id: "u2" }, ...pair(5) } },
    );

    const refresh = client.refreshSession();
    await client.login({ phone: "+380", password: "x" });
    refreshReply.resolve({ status: 200, data: pair(2) });

    await expect(refresh).rejects.toBeInstanceOf(SessionExpiredError);
    expect(current()).toEqual(pair(5));
  });

  it("strips the refresh token from refresh and logout errors", async () => {
    const { store } = memoryStore(pair(1));
    const client = createNativeClient(store);
    let status = 503;
    fakeServer(client.http, () => ({ status }));

    const unavailable = await client.refreshSession().catch((e: unknown) => e);
    status = 401;
    const expired = await client.refreshSession().catch((e: unknown) => e);
    await store.set(pair(1));
    const fresh = createNativeClient(store);
    status = 500;
    fakeServer(fresh.http, () => ({ status }));
    const logoutError = await fresh.logout().catch((e: unknown) => e);

    expect((unavailable as AxiosError).config?.data).toBeUndefined();
    expect(
      ((expired as Error).cause as AxiosError).config?.data,
    ).toBeUndefined();
    expect((logoutError as AxiosError).config?.data).toBeUndefined();
    expect(JSON.stringify([unavailable, expired, logoutError])).not.toContain(
      "refresh-1",
    );
  });

  it("logs out without a request when there is no session", async () => {
    const { store } = memoryStore();
    const client = createNativeClient(store);
    const requests = fakeServer(client.http, () => ({ status: 200 }));

    await expect(client.logout()).resolves.toBeUndefined();
    expect(requests).toHaveLength(0);
    expect(store.clear).toHaveBeenCalled();
  });
});

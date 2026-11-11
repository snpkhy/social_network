import { describe, expect, it, vi } from "vitest";

import { REFRESH_LOCK_NAME, withRefreshLock } from "./refreshLock";

describe("withRefreshLock", () => {
  it("runs the refresh under one cross-tab Web Lock", async () => {
    const request = vi.fn((_name: string, callback: () => Promise<string>) =>
      callback(),
    );
    const locks = { request } as unknown as LockManager;

    await expect(withRefreshLock(locks, async () => "refreshed")).resolves.toBe(
      "refreshed",
    );
    expect(request).toHaveBeenCalledWith(
      REFRESH_LOCK_NAME,
      expect.any(Function),
    );
    expect(REFRESH_LOCK_NAME).toBe("social-network:auth-refresh");
  });

  it("waits for the tab that holds the lock before refreshing", async () => {
    // Мінімальна черга, як у справжньому LockManager: колбеки з одним іменем по одному.
    let tail: Promise<unknown> = Promise.resolve();
    const request = (_name: string, callback: () => Promise<unknown>) => {
      const run = tail.then(callback);
      tail = run.catch(() => undefined);
      return run;
    };
    const locks = { request } as unknown as LockManager;

    const order: string[] = [];
    let releaseFirst!: () => void;
    const first = withRefreshLock(
      locks,
      () =>
        new Promise<void>((resolve) => {
          order.push("first:start");
          releaseFirst = () => {
            order.push("first:end");
            resolve();
          };
        }),
    );
    const second = withRefreshLock(locks, async () => {
      order.push("second");
    });

    await Promise.resolve();
    await Promise.resolve();
    expect(order).toEqual(["first:start"]);
    releaseFirst();
    await Promise.all([first, second]);
    expect(order).toEqual(["first:start", "first:end", "second"]);
  });

  it("falls back to a plain refresh where Web Locks are unavailable", async () => {
    await expect(
      withRefreshLock(undefined, async () => "refreshed"),
    ).resolves.toBe("refreshed");
  });
});

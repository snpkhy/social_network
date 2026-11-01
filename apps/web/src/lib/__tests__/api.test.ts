import { afterEach, describe, expect, it, vi } from 'vitest';
import { withRefreshLock } from '../api';

describe('withRefreshLock', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('runs the refresh under one cross-tab Web Lock', async () => {
    const request = vi.fn((_name: string, callback: () => Promise<string>) => callback());
    vi.stubGlobal('navigator', { locks: { request } });

    await expect(withRefreshLock(async () => 'refreshed')).resolves.toBe('refreshed');
    expect(request).toHaveBeenCalledWith('social-network:auth-refresh', expect.any(Function));
  });

  it('waits for the tab that holds the lock before refreshing', async () => {
    // Мінімальна черга, як у справжньому LockManager: колбеки з одним іменем по одному.
    let tail: Promise<unknown> = Promise.resolve();
    const request = (_name: string, callback: () => Promise<unknown>) => {
      const run = tail.then(callback);
      tail = run.catch(() => undefined);
      return run;
    };
    vi.stubGlobal('navigator', { locks: { request } });

    const order: string[] = [];
    let releaseFirst!: () => void;
    const first = withRefreshLock(
      () =>
        new Promise<void>((resolve) => {
          order.push('first:start');
          releaseFirst = () => {
            order.push('first:end');
            resolve();
          };
        }),
    );
    const second = withRefreshLock(async () => {
      order.push('second');
    });

    await Promise.resolve();
    await Promise.resolve();
    expect(order).toEqual(['first:start']);
    releaseFirst();
    await Promise.all([first, second]);
    expect(order).toEqual(['first:start', 'first:end', 'second']);
  });

  it('falls back to a plain refresh where Web Locks are unavailable', async () => {
    vi.stubGlobal('navigator', {});

    await expect(withRefreshLock(async () => 'refreshed')).resolves.toBe('refreshed');
  });
});

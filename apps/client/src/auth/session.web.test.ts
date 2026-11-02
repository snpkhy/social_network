import { afterEach, describe, expect, it, vi } from 'vitest';
import { endSession, restoreSession } from './session.web';

vi.mock('../config/env', () => ({ API_URL: 'http://api.test' }));

const response = (status: number) => new Response(null, { status });

function stubFetch(...statuses: number[]) {
  const fetchMock = vi.fn();
  for (const status of statuses) {
    fetchMock.mockResolvedValueOnce(response(status));
  }
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const urls = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.map(([url]) => url);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('restoreSession (web)', () => {
  it('is signed in when /users/me answers 200', async () => {
    const fetchMock = stubFetch(200);

    await expect(restoreSession()).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api.test/users/me',
      expect.objectContaining({
        credentials: 'include',
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it('refreshes once on 401 and is signed in when that works', async () => {
    const fetchMock = stubFetch(401, 401, 201);

    await expect(restoreSession()).resolves.toBe(true);
    expect(urls(fetchMock)).toEqual([
      'http://api.test/users/me',
      'http://api.test/users/me',
      'http://api.test/auth/refresh',
    ]);
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://api.test/auth/refresh',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
  });

  it('skips its own refresh when someone else refreshed while it waited', async () => {
    const fetchMock = stubFetch(401, 200);

    await expect(restoreSession()).resolves.toBe(true);
    expect(urls(fetchMock)).not.toContain('http://api.test/auth/refresh');
  });

  it('checks again and refreshes under the shared Web Lock', async () => {
    const fetchMock = stubFetch(401, 401, 201);
    let callsBeforeLock = -1;
    const request = vi.fn((_name: string, cb: () => Promise<unknown>) => {
      callsBeforeLock = fetchMock.mock.calls.length;
      return cb();
    });
    vi.stubGlobal('navigator', { locks: { request } });

    await expect(restoreSession()).resolves.toBe(true);
    expect(request).toHaveBeenCalledWith(
      'social-network:auth-refresh',
      expect.any(Function),
    );
    // Лише перша перевірка — до лока; повторна і refresh — під ним.
    expect(callsBeforeLock).toBe(1);
  });

  it('is signed out when the refresh is rejected', async () => {
    stubFetch(401, 401, 401);

    await expect(restoreSession()).resolves.toBe(false);
  });

  it('throws when the refresh fails on the server side', async () => {
    stubFetch(401, 401, 502);

    await expect(restoreSession()).rejects.toThrow(/502/);
  });

  it('is signed out when the token belongs to a deleted user', async () => {
    const fetchMock = stubFetch(404);

    await expect(restoreSession()).resolves.toBe(false);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('throws on other errors instead of signing out', async () => {
    stubFetch(500);

    await expect(restoreSession()).rejects.toThrow(/500/);
  });
});

describe('endSession (web)', () => {
  it('resolves when the API confirms the logout', async () => {
    const fetchMock = stubFetch(201);

    await expect(endSession()).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api.test/auth/logout',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
  });

  it('throws when the API did not log out, so the app stays signed in', async () => {
    stubFetch(500);

    await expect(endSession()).rejects.toThrow(/500/);
  });
});

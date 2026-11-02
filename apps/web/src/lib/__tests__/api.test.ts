import { afterEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { REFRESH_LOCK_NAME } from '@repo/client-core';
import { api, apiClient } from '../api';

// Відповідає на запити без мережі; `status(url)` — код для кожного запиту.
const answer = (status: (config: InternalAxiosRequestConfig) => number) => {
  const requests: InternalAxiosRequestConfig[] = [];
  apiClient.http.defaults.adapter = async (config) => {
    requests.push(config);
    const code = status(config);
    const response = { data: { url: config.url }, status: code, statusText: '', headers: {}, config };
    if (code >= 400) {
      throw new AxiosError('failed', AxiosError.ERR_BAD_REQUEST, config, null, response);
    }
    return response;
  };
  return requests;
};

describe('web api client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses cookies and never asks for tokens in the body', async () => {
    const requests = answer(() => 200);

    await api.getMe();

    expect(requests[0]?.withCredentials).toBe(true);
    expect(requests[0]?.headers.has('X-Client')).toBe(false);
    expect(requests[0]?.headers.has('Authorization')).toBe(false);
  });

  it('refreshes under the cross-tab Web Lock and retries', async () => {
    const request = vi.fn((_name: string, callback: () => Promise<unknown>) => callback());
    vi.stubGlobal('navigator', { ...navigator, locks: { request } });
    let refreshed = false;
    const requests = answer((config) => {
      if (config.url === '/auth/refresh') {
        refreshed = true;
        return 200;
      }
      return refreshed ? 200 : 401;
    });

    await expect(api.getChats()).resolves.toEqual({ url: '/chats' });

    expect(request).toHaveBeenCalledWith(REFRESH_LOCK_NAME, expect.any(Function));
    expect(requests.map((r) => r.url)).toEqual(['/chats', '/auth/refresh', '/chats']);
    expect(requests[1]?.data).toBeUndefined();
  });

  it('sends the user to the login page when the refresh fails', async () => {
    const location = { pathname: '/home', href: 'http://localhost/home' };
    const original = Object.getOwnPropertyDescriptor(window, 'location');
    Object.defineProperty(window, 'location', { value: location, configurable: true, writable: true });
    answer(() => 401);

    try {
      await expect(api.getChats()).rejects.toBeInstanceOf(AxiosError);
      expect(location.href).toBe('/auth/login');
    } finally {
      if (original) Object.defineProperty(window, 'location', original);
    }
  });
});

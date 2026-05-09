import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_COUNTRY_CODE } from '@/lib/phone/countries';
import { GET } from './route';

function createRequest(headers: Record<string, string>, query: Record<string, string> = {}) {
  return {
    headers: new Headers(headers),
    nextUrl: {
      searchParams: new URLSearchParams(query),
    },
  } as any;
}

describe('GET /api/location/country', () => {
  beforeEach(() => {
    globalThis.__countryDetectionCache = undefined;
    vi.stubGlobal('fetch', vi.fn());
  });

  it('prefers platform country headers without calling the external API', async () => {
    const response = await GET(
      createRequest({
        'x-vercel-ip-country': 'PL',
      }),
    );

    await expect(response.json()).resolves.toEqual({
      countryCode: 'PL',
      detected: true,
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('caches successful lookups by forwarded client IP', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ country_code: 'US' }),
    } as Response);

    const request = createRequest({
      'x-forwarded-for': '8.8.8.8, 10.0.0.1',
      host: 'example.com',
    });

    const firstResponse = await GET(request);
    const secondResponse = await GET(request);

    await expect(firstResponse.json()).resolves.toEqual({
      countryCode: 'US',
      detected: true,
    });
    await expect(secondResponse.json()).resolves.toEqual({
      countryCode: 'US',
      detected: true,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      'https://ipapi.co/8.8.8.8/json/',
      expect.any(Object),
    );
  });

  it('falls back to the server IP in local development', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ country_code: 'UA' }),
    } as Response);

    const response = await GET(
      createRequest({
        host: 'localhost:3001',
      }),
    );

    await expect(response.json()).resolves.toEqual({
      countryCode: 'UA',
      detected: true,
    });
    expect(fetch).toHaveBeenCalledWith(
      'https://ipapi.co/json/',
      expect.any(Object),
    );
  });

  it('falls back to ipinfo when ipapi is rate limited', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: true, reason: 'RateLimited' }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ country: 'PL' }),
      } as Response);

    const response = await GET(
      createRequest({
        host: 'localhost:3001',
      }),
    );

    await expect(response.json()).resolves.toEqual({
      countryCode: 'PL',
      detected: true,
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      'https://ipapi.co/json/',
      expect.any(Object),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      'https://ipinfo.io/json',
      expect.any(Object),
    );
  });

  it('backs off after failed lookups', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      json: async () => ({}),
    } as Response);

    const request = createRequest({
      'x-forwarded-for': '8.8.4.4',
      host: 'example.com',
    });

    const firstResponse = await GET(request);
    const secondResponse = await GET(request);

    await expect(firstResponse.json()).resolves.toEqual({
      countryCode: DEFAULT_COUNTRY_CODE,
      detected: false,
    });
    await expect(secondResponse.json()).resolves.toEqual({
      countryCode: DEFAULT_COUNTRY_CODE,
      detected: false,
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import { DEFAULT_COUNTRY_CODE } from '@repo/client-core';
import { detectCountryByIP } from '../detectCountry';

vi.mock('@/lib/api', () => ({
  api: { getDetectedCountry: vi.fn() },
}));

const browserEdgeFails = () =>
  vi.mocked(fetch).mockResolvedValue({
    ok: false,
    json: async () => ({}),
  } as Response);

describe('detectCountryByIP', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
    vi.mocked(api.getDetectedCountry).mockReset();
  });

  it('returns the cached country without fetching again', async () => {
    window.localStorage.setItem(
      'social-network:detected-country-code:v3',
      JSON.stringify({
        code: 'PL',
        expiresAt: Date.now() + 60_000,
      }),
    );

    const countryCode = await detectCountryByIP();

    expect(countryCode).toBe('PL');
    expect(fetch).not.toHaveBeenCalled();
    expect(api.getDetectedCountry).not.toHaveBeenCalled();
  });

  it('deduplicates concurrent lookups', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ country: 'US' }),
    } as Response);

    const [first, second] = await Promise.all([
      detectCountryByIP(),
      detectCountryByIP(),
    ]);

    expect(first).toBe('US');
    expect(second).toBe('US');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('asks the API when the browser-side lookup fails', async () => {
    browserEdgeFails();
    vi.mocked(api.getDetectedCountry).mockResolvedValue({
      countryCode: 'de',
      detected: true,
    });

    const countryCode = await detectCountryByIP();

    expect(countryCode).toBe('DE');
    expect(api.getDetectedCountry).toHaveBeenCalledWith(false, expect.any(AbortSignal));
    expect(
      JSON.parse(window.localStorage.getItem('social-network:detected-country-code:v3') ?? '{}').code,
    ).toBe('DE');
  });

  it('passes refresh through to the API', async () => {
    browserEdgeFails();
    vi.mocked(api.getDetectedCountry).mockResolvedValue({
      countryCode: 'PL',
      detected: true,
    });

    await detectCountryByIP(true);

    expect(api.getDetectedCountry).toHaveBeenCalledWith(true, expect.any(AbortSignal));
  });

  it('backs off after a failed lookup', async () => {
    browserEdgeFails();
    vi.mocked(api.getDetectedCountry).mockRejectedValue(new Error('Network Error'));

    const firstResult = await detectCountryByIP();
    const secondResult = await detectCountryByIP();

    expect(firstResult).toBe(DEFAULT_COUNTRY_CODE);
    expect(secondResult).toBe(DEFAULT_COUNTRY_CODE);
    expect(api.getDetectedCountry).toHaveBeenCalledTimes(1);
    expect(
      Number(window.localStorage.getItem('social-network:detected-country-retry-at:v3')),
    ).toBeGreaterThan(Date.now());
  });

  it('does not cache fallback country when detection failed', async () => {
    browserEdgeFails();
    vi.mocked(api.getDetectedCountry).mockResolvedValue({
      countryCode: 'UA',
      detected: false,
    });

    const result = await detectCountryByIP();

    expect(result).toBe(DEFAULT_COUNTRY_CODE);
    expect(
      window.localStorage.getItem('social-network:detected-country-code:v3'),
    ).toBeNull();
    expect(
      Number(window.localStorage.getItem('social-network:detected-country-retry-at:v3')),
    ).toBeGreaterThan(Date.now());
  });

  it('uses browser-side country API on localhost before the API', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ country: 'PL' }),
    } as Response);

    const countryCode = await detectCountryByIP();

    expect(countryCode).toBe('PL');
    expect(fetch).toHaveBeenCalledWith(
      'https://api.country.is/',
      expect.any(Object),
    );
    expect(api.getDetectedCountry).not.toHaveBeenCalled();
  });
});

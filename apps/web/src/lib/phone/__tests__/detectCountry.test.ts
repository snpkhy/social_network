import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_COUNTRY_CODE } from '../countries';
import { detectCountryByIP } from '../detectCountry';

describe('detectCountryByIP', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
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

  it('backs off after a failed lookup', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      json: async () => ({}),
    } as Response);

    const firstResult = await detectCountryByIP();
    const secondResult = await detectCountryByIP();

    expect(firstResult).toBe(DEFAULT_COUNTRY_CODE);
    expect(secondResult).toBe(DEFAULT_COUNTRY_CODE);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(
      Number(window.localStorage.getItem('social-network:detected-country-retry-at:v3')),
    ).toBeGreaterThan(Date.now());
  });

  it('does not cache fallback country when detection failed', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ countryCode: 'UA', detected: false }),
    } as Response);

    const firstResult = await detectCountryByIP();
    const secondResult = await detectCountryByIP();

    expect(firstResult).toBe(DEFAULT_COUNTRY_CODE);
    expect(secondResult).toBe(DEFAULT_COUNTRY_CODE);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(
      window.localStorage.getItem('social-network:detected-country-code:v3'),
    ).toBeNull();
    expect(
      Number(window.localStorage.getItem('social-network:detected-country-retry-at:v3')),
    ).toBeGreaterThan(Date.now());
  });

  it('uses browser-side country API on localhost before server fallback', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ country: 'PL' }),
    } as Response);

    const countryCode = await detectCountryByIP();

    expect(countryCode).toBe('PL');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      'https://api.country.is/',
      expect.any(Object),
    );
  });
});

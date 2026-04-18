import { findCountryByCode, DEFAULT_COUNTRY_CODE } from './countries';

/**
 * Detects the user's country via IP geolocation.
 * Returns the ISO country code (e.g. 'UA', 'PL', 'US') or the default.
 * Uses a free, no-auth API. Fails silently to the default country.
 */
export async function detectCountryByIP(): Promise<string> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    const res = await fetch('https://ipapi.co/json/', {
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) return DEFAULT_COUNTRY_CODE;

    const data = await res.json();
    const code = data?.country_code;

    if (code && findCountryByCode(code)) {
      return code;
    }

    return DEFAULT_COUNTRY_CODE;
  } catch {
    return DEFAULT_COUNTRY_CODE;
  }
}

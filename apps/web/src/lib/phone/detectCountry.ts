import { findCountryByCode, DEFAULT_COUNTRY_CODE } from './countries';

const DETECTED_COUNTRY_CACHE_KEY = 'social-network:detected-country-code:v3';
const DETECTED_COUNTRY_RETRY_KEY = 'social-network:detected-country-retry-at:v3';
const COUNTRY_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const COUNTRY_RETRY_TTL_MS = 5 * 60 * 1000;
const BROWSER_GEO_TIMEOUT_MS = 2500;

const IS_DEV = process.env.NODE_ENV === 'development';
const EFFECTIVE_CACHE_TTL_MS = IS_DEV ? 30 * 1000 : COUNTRY_CACHE_TTL_MS;

type CachedCountry = {
  code: string;
  expiresAt: number;
};

let inFlightCountryDetection: Promise<string> | null = null;

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readCachedCountry(storage: Storage): string | null {
  const rawValue = storage.getItem(DETECTED_COUNTRY_CACHE_KEY);
  if (!rawValue) return null;

  try {
    const parsed = JSON.parse(rawValue) as Partial<CachedCountry>;
    const code = parsed.code?.toUpperCase();

    if (
      code &&
      typeof parsed.expiresAt === 'number' &&
      parsed.expiresAt > Date.now() &&
      findCountryByCode(code)
    ) {
      return code;
    }

    storage.removeItem(DETECTED_COUNTRY_CACHE_KEY);
    return null;
  } catch {
    const legacyCode = rawValue.toUpperCase();
    if (findCountryByCode(legacyCode)) {
      writeCachedCountry(storage, legacyCode);
      return legacyCode;
    }
    storage.removeItem(DETECTED_COUNTRY_CACHE_KEY);
    return null;
  }
}

function writeCachedCountry(storage: Storage, code: string): void {
  storage.setItem(
    DETECTED_COUNTRY_CACHE_KEY,
    JSON.stringify({
      code,
      expiresAt: Date.now() + EFFECTIVE_CACHE_TTL_MS,
    } satisfies CachedCountry),
  );
  storage.removeItem(DETECTED_COUNTRY_RETRY_KEY);
}

function readRetryAt(storage: Storage): number | null {
  const rawValue = storage.getItem(DETECTED_COUNTRY_RETRY_KEY);
  if (!rawValue) return null;

  const retryAt = Number(rawValue);
  if (!Number.isFinite(retryAt) || retryAt <= Date.now()) {
    storage.removeItem(DETECTED_COUNTRY_RETRY_KEY);
    return null;
  }
  return retryAt;
}

function writeRetryAt(storage: Storage): void {
  storage.setItem(
    DETECTED_COUNTRY_RETRY_KEY,
    String(Date.now() + COUNTRY_RETRY_TTL_MS),
  );
}

function isLocalOrDevHost(): boolean {
  if (IS_DEV) return true;

  if (typeof window === 'undefined') return false;

  const hostname = window.location?.hostname?.toLowerCase();
  if (!hostname) return false;

  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname === '0.0.0.0' ||
    // Docker internal IPs (172.x.x.x, 192.168.x.x, 10.x.x.x)
    /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(hostname)
  );
}

async function detectCountryFromBrowserEdge(): Promise<string | null> {
  if (typeof window === 'undefined' || !isLocalOrDevHost()) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), BROWSER_GEO_TIMEOUT_MS);

  try {
    const res = await fetch('https://api.country.is/', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) return null;

    const data = (await res.json()) as { country?: string };
    const code = data.country?.toUpperCase();

    return code && findCountryByCode(code) ? code : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchDetectedCountry(refresh = false): Promise<string> {
  const storage = getStorage();

  if (!refresh && storage) {
    const cachedCode = readCachedCountry(storage);
    if (cachedCode) return cachedCode;

    if (readRetryAt(storage)) return DEFAULT_COUNTRY_CODE;
  }

  const browserEdgeCode = await detectCountryFromBrowserEdge();

  if (browserEdgeCode) {
    if (storage) writeCachedCountry(storage, browserEdgeCode);
    return browserEdgeCode;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const url = refresh ? '/api/location/country?refresh=1' : '/api/location/country';
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) {
      if (storage) writeRetryAt(storage);
      return DEFAULT_COUNTRY_CODE;
    }

    const data = (await res.json()) as {
      countryCode?: string;
      detected?: boolean;
    };
    const code = data.countryCode?.toUpperCase();
    const detected = data.detected === true;

    if (code && detected && findCountryByCode(code)) {
      if (storage) writeCachedCountry(storage, code);
      return code;
    }

    if (storage) writeRetryAt(storage);
    return DEFAULT_COUNTRY_CODE;
  } catch {
    if (storage) writeRetryAt(storage);
    return DEFAULT_COUNTRY_CODE;
  } finally {
    clearTimeout(timeout);
  }
}

export function invalidateCountryCache(): void {
  const storage = getStorage();
  if (!storage) return;
  storage.removeItem(DETECTED_COUNTRY_CACHE_KEY);
  storage.removeItem(DETECTED_COUNTRY_RETRY_KEY);
  inFlightCountryDetection = null;
}

export async function detectCountryByIP(refresh = false): Promise<string> {
  if (refresh) {
    inFlightCountryDetection = null;
  }

  if (!inFlightCountryDetection) {
    inFlightCountryDetection = fetchDetectedCountry(refresh).finally(() => {
      inFlightCountryDetection = null;
    });
  }

  return inFlightCountryDetection;
}
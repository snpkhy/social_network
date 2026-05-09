import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { DEFAULT_COUNTRY_CODE, findCountryByCode } from '@/lib/phone/countries';

const SUCCESS_TTL_MS = 24 * 60 * 60 * 1000;
const FAILURE_TTL_MS = 5 * 60 * 1000;
const LOOKUP_TIMEOUT_MS = 3000;
const COUNTRY_HEADERS = [
  'x-vercel-ip-country',
  'cf-ipcountry',
  'cloudfront-viewer-country',
  'fly-client-country',
];

type SuccessCacheEntry = {
  countryCode: string;
  expiresAt: number;
};

type FailureCacheEntry = {
  expiresAt: number;
};

type CountryDetectionCacheStore = {
  successByKey: Map<string, SuccessCacheEntry>;
  failureByKey: Map<string, FailureCacheEntry>;
  inflightByKey: Map<string, Promise<string | null>>;
};

declare global {
  var __countryDetectionCache: CountryDetectionCacheStore | undefined;
}

function getCacheStore(): CountryDetectionCacheStore {
  if (!globalThis.__countryDetectionCache) {
    globalThis.__countryDetectionCache = {
      successByKey: new Map<string, SuccessCacheEntry>(),
      failureByKey: new Map<string, FailureCacheEntry>(),
      inflightByKey: new Map<string, Promise<string | null>>(),
    };
  }

  return globalThis.__countryDetectionCache;
}

function normalizeCountryCode(code: string | null | undefined): string | null {
  const normalized = code?.trim().toUpperCase();

  if (!normalized || !findCountryByCode(normalized)) {
    return null;
  }

  return normalized;
}

function jsonCountry(countryCode: string, maxAge: number, detected: boolean) {
  return NextResponse.json(
    { countryCode, detected },
    {
      headers: {
        'Cache-Control': `private, max-age=${maxAge}`,
      },
    },
  );
}

function normalizeIp(ip: string | null | undefined): string | null {
  if (!ip) {
    return null;
  }

  const trimmed = ip.trim();

  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith('::ffff:')) {
    return trimmed.slice('::ffff:'.length);
  }

  return trimmed;
}

function getPublicClientIp(request: NextRequest): string | null {
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const normalized = normalizeIp(forwarded?.split(',')[0] ?? realIp);

  if (!normalized || isPrivateIp(normalized)) {
    return null;
  }

  return normalized;
}

function isPrivateIp(ip: string): boolean {
  const normalized = ip.toLowerCase();

  if (
    normalized === 'localhost' ||
    normalized === '::1' ||
    normalized === '::' ||
    normalized.startsWith('fc') ||
    normalized.startsWith('fd') ||
    normalized.startsWith('fe80:')
  ) {
    return true;
  }

  if (normalized.includes(':')) {
    return false;
  }

  const octets = normalized.split('.').map(Number);

  if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet))) {
    return true;
  }

  const [first, second] = octets;

  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    first === 169 && second === 254 ||
    first === 172 && second >= 16 && second <= 31 ||
    first === 192 && second === 168
  );
}

function shouldUseServerIpFallback(request: NextRequest): boolean {
  const host = request.headers.get('host')?.toLowerCase() ?? '';

  return (
    host.startsWith('localhost') ||
    host.startsWith('127.0.0.1') ||
    host.startsWith('[::1]') ||
    host.startsWith('0.0.0.0')
  );
}

function getHeaderCountry(request: NextRequest): string | null {
  for (const headerName of COUNTRY_HEADERS) {
    const countryCode = normalizeCountryCode(request.headers.get(headerName));

    if (countryCode) {
      return countryCode;
    }
  }

  return null;
}

async function lookupCountryCode(ip: string | null): Promise<string | null> {
  const ipapiCode = await lookupCountryCodeViaIpapi(ip);

  if (ipapiCode) {
    return ipapiCode;
  }

  return lookupCountryCodeViaIpinfo(ip);
}

async function fetchJsonWithTimeout(url: string): Promise<Response | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);

  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function lookupCountryCodeViaIpapi(ip: string | null): Promise<string | null> {
  const lookupUrl = ip
    ? `https://ipapi.co/${encodeURIComponent(ip)}/json/`
    : 'https://ipapi.co/json/';

  const response = await fetchJsonWithTimeout(lookupUrl);

  if (!response || !response.ok) {
    return null;
  }

  const data = (await response.json()) as { country_code?: string };
  return normalizeCountryCode(data.country_code);
}

async function lookupCountryCodeViaIpinfo(ip: string | null): Promise<string | null> {
  const lookupUrl = ip
    ? `https://ipinfo.io/${encodeURIComponent(ip)}/json`
    : 'https://ipinfo.io/json';

  const response = await fetchJsonWithTimeout(lookupUrl);

  if (!response || !response.ok) {
    return null;
  }

  const data = (await response.json()) as { country?: string };
  return normalizeCountryCode(data.country);
}

export async function GET(request: NextRequest) {
  const headerCountry = getHeaderCountry(request);

  if (headerCountry) {
    return jsonCountry(headerCountry, 60 * 60 * 24, true);
  }

  const publicClientIp = getPublicClientIp(request);
  const cacheKey = publicClientIp ?? 'server';
  const canUseServerFallback = !publicClientIp && shouldUseServerIpFallback(request);
  const lookupIp = publicClientIp ?? (canUseServerFallback ? null : undefined);
  const cacheStore = getCacheStore();
  const now = Date.now();
  const forceRefresh = request.nextUrl.searchParams.get('refresh') === '1';

  if (forceRefresh) {
    cacheStore.successByKey.delete(cacheKey);
    cacheStore.failureByKey.delete(cacheKey);
  }

  const cachedSuccess = cacheStore.successByKey.get(cacheKey);

  if (cachedSuccess && cachedSuccess.expiresAt > now) {
    return jsonCountry(cachedSuccess.countryCode, 60 * 60 * 24, true);
  }

  const cachedFailure = cacheStore.failureByKey.get(cacheKey);

  if (cachedFailure && cachedFailure.expiresAt > now) {
    return jsonCountry(DEFAULT_COUNTRY_CODE, 60 * 5, false);
  }

  if (lookupIp === undefined) {
    return jsonCountry(DEFAULT_COUNTRY_CODE, 60 * 5, false);
  }

  let lookupPromise = cacheStore.inflightByKey.get(cacheKey);

  if (!lookupPromise) {
    lookupPromise = lookupCountryCode(lookupIp).finally(() => {
      cacheStore.inflightByKey.delete(cacheKey);
    });
    cacheStore.inflightByKey.set(cacheKey, lookupPromise);
  }

  try {
    const detectedCountry = await lookupPromise;

    if (detectedCountry) {
      cacheStore.successByKey.set(cacheKey, {
        countryCode: detectedCountry,
        expiresAt: now + SUCCESS_TTL_MS,
      });
      cacheStore.failureByKey.delete(cacheKey);

      return jsonCountry(detectedCountry, 60 * 60 * 24, true);
    }
  } catch {
    // Ignore external lookup failures and fall back to the default country.
  }

  cacheStore.failureByKey.set(cacheKey, {
    expiresAt: now + FAILURE_TTL_MS,
  });

  return jsonCountry(DEFAULT_COUNTRY_CODE, 60 * 5, false);
}

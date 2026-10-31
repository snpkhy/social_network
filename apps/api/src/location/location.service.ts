import { Injectable } from '@nestjs/common';
import type { IncomingHttpHeaders } from 'node:http';
import { isIP } from 'node:net';

export const DEFAULT_COUNTRY_CODE = 'UA';

const SUCCESS_TTL_MS = 24 * 60 * 60 * 1000;
const FAILURE_TTL_MS = 5 * 60 * 1000;
// Два зовнішні запити поспіль мають вкластися в 3 с, які чекає веб-клієнт.
const LOOKUP_TIMEOUT_MS = 1400;
// Кеш у пам'яті процесу API: обмежений, щоб потік фейкових IP не з'їв пам'ять.
const MAX_CACHE_ENTRIES = 10_000;
const SUCCESS_MAX_AGE_SECONDS = 60 * 60 * 24;
const FAILURE_MAX_AGE_SECONDS = 60 * 5;

// Країну вже знає платформа перед API (Vercel, Cloudflare, CloudFront, Fly).
const COUNTRY_HEADERS = [
  'x-vercel-ip-country',
  'cf-ipcountry',
  'cloudfront-viewer-country',
  'fly-client-country',
];

export type CountryDetectionRequest = {
  headers: IncomingHttpHeaders;
  remoteAddress?: string;
  refresh: boolean;
};

export type CountryDetectionResult = {
  countryCode: string;
  detected: boolean;
  maxAgeSeconds: number;
};

const firstHeader = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

// `XX` — так Cloudflare позначає невідому країну.
function normalizeCountryCode(code: string | null | undefined): string | null {
  const normalized = code?.trim().toUpperCase();
  return normalized && /^[A-Z]{2}$/.test(normalized) && normalized !== 'XX'
    ? normalized
    : null;
}

// Лише справжня IP-адреса стає ключем кешу чи частиною URL зовнішнього запиту.
function normalizeIp(ip: string | null | undefined): string | null {
  const trimmed = ip?.trim();
  if (!trimmed) {
    return null;
  }
  const unmapped = trimmed.startsWith('::ffff:')
    ? trimmed.slice('::ffff:'.length)
    : trimmed;
  return isIP(unmapped) ? unmapped : null;
}

function isPrivateIp(ip: string): boolean {
  const normalized = ip.toLowerCase();

  if (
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
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168)
  );
}

// Map зберігає порядок вставки: при переповненні спершу прибираємо прострочене,
// далі найстаріші записи.
function remember<T extends { expiresAt: number }>(
  cache: Map<string, T>,
  key: string,
  value: T,
): void {
  cache.delete(key);
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const now = Date.now();
    for (const [cachedKey, entry] of cache) {
      if (entry.expiresAt <= now) {
        cache.delete(cachedKey);
      }
    }
    for (const cachedKey of cache.keys()) {
      if (cache.size < MAX_CACHE_ENTRIES) {
        break;
      }
      cache.delete(cachedKey);
    }
  }
  cache.set(key, value);
}

@Injectable()
export class LocationService {
  private readonly successByKey = new Map<
    string,
    { countryCode: string; expiresAt: number }
  >();
  private readonly failureByKey = new Map<string, { expiresAt: number }>();
  private readonly inflightByKey = new Map<string, Promise<string | null>>();

  async detectCountry(
    request: CountryDetectionRequest,
  ): Promise<CountryDetectionResult> {
    const headerCountry = this.getHeaderCountry(request.headers);
    if (headerCountry) {
      return this.success(headerCountry);
    }

    const publicClientIp = this.getPublicClientIp(request);
    const cacheKey = publicClientIp ?? 'server';
    // Без публічного IP (локальна розробка) зовнішній сервіс визначає країну за IP сервера.
    const canUseServerFallback =
      !publicClientIp && this.isLocalHost(request.headers);
    const lookupIp =
      publicClientIp ?? (canUseServerFallback ? null : undefined);
    const now = Date.now();

    if (request.refresh) {
      this.successByKey.delete(cacheKey);
      this.failureByKey.delete(cacheKey);
    }

    const cachedSuccess = this.successByKey.get(cacheKey);
    if (cachedSuccess && cachedSuccess.expiresAt > now) {
      return this.success(cachedSuccess.countryCode);
    }

    const cachedFailure = this.failureByKey.get(cacheKey);
    if (
      (cachedFailure && cachedFailure.expiresAt > now) ||
      lookupIp === undefined
    ) {
      return this.failure();
    }

    let lookupPromise = this.inflightByKey.get(cacheKey);
    if (!lookupPromise) {
      lookupPromise = this.lookupCountryCode(lookupIp).finally(() => {
        this.inflightByKey.delete(cacheKey);
      });
      this.inflightByKey.set(cacheKey, lookupPromise);
    }

    try {
      const detectedCountry = await lookupPromise;
      if (detectedCountry) {
        remember(this.successByKey, cacheKey, {
          countryCode: detectedCountry,
          expiresAt: now + SUCCESS_TTL_MS,
        });
        this.failureByKey.delete(cacheKey);
        return this.success(detectedCountry);
      }
    } catch {
      // Збій зовнішнього сервісу — падаємо на країну за замовчуванням.
    }

    remember(this.failureByKey, cacheKey, { expiresAt: now + FAILURE_TTL_MS });
    return this.failure();
  }

  private success(countryCode: string): CountryDetectionResult {
    return {
      countryCode,
      detected: true,
      maxAgeSeconds: SUCCESS_MAX_AGE_SECONDS,
    };
  }

  private failure(): CountryDetectionResult {
    return {
      countryCode: DEFAULT_COUNTRY_CODE,
      detected: false,
      maxAgeSeconds: FAILURE_MAX_AGE_SECONDS,
    };
  }

  private getHeaderCountry(headers: IncomingHttpHeaders): string | null {
    for (const headerName of COUNTRY_HEADERS) {
      const countryCode = normalizeCountryCode(
        firstHeader(headers[headerName]),
      );
      if (countryCode) {
        return countryCode;
      }
    }
    return null;
  }

  // Проксі-заголовки першими; без них — IP самого з'єднання (телефони ходять в API напряму).
  private getPublicClientIp(request: CountryDetectionRequest): string | null {
    const forwarded = firstHeader(request.headers['x-forwarded-for']);
    const realIp = firstHeader(request.headers['x-real-ip']);
    const normalized = normalizeIp(
      forwarded?.split(',')[0] ?? realIp ?? request.remoteAddress,
    );

    if (!normalized || isPrivateIp(normalized)) {
      return null;
    }
    return normalized;
  }

  private isLocalHost(headers: IncomingHttpHeaders): boolean {
    const host = firstHeader(headers.host)?.toLowerCase() ?? '';
    return (
      host.startsWith('localhost') ||
      host.startsWith('127.0.0.1') ||
      host.startsWith('[::1]') ||
      host.startsWith('0.0.0.0')
    );
  }

  private async lookupCountryCode(ip: string | null): Promise<string | null> {
    const ipapiCode = await this.lookupJson<{ country_code?: string }>(
      ip
        ? `https://ipapi.co/${encodeURIComponent(ip)}/json/`
        : 'https://ipapi.co/json/',
    ).then((data) => normalizeCountryCode(data?.country_code));

    if (ipapiCode) {
      return ipapiCode;
    }

    return this.lookupJson<{ country?: string }>(
      ip
        ? `https://ipinfo.io/${encodeURIComponent(ip)}/json`
        : 'https://ipinfo.io/json',
    ).then((data) => normalizeCountryCode(data?.country));
  }

  private async lookupJson<T>(url: string): Promise<T | null> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      return response.ok ? ((await response.json()) as T) : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }
}

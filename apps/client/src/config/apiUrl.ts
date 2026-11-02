/**
 * Перевіряє базову адресу API з env і прибирає кінцевий `/`.
 * Адресу ніколи не зашиваємо в код і не зберігаємо (план §3.7).
 */
export function resolveApiUrl(raw: string | undefined): string {
  const value = raw?.trim();
  if (!value) {
    throw new Error(
      'EXPO_PUBLIC_API_URL is not set. Copy apps/client/.env.example to apps/client/.env ' +
        '(Android emulator: http://10.0.2.2:8000).',
    );
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`EXPO_PUBLIC_API_URL is not a valid URL: "${value}"`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`EXPO_PUBLIC_API_URL must be http(s): "${value}"`);
  }
  return value.replace(/\/+$/, '');
}

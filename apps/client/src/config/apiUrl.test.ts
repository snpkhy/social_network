import { describe, expect, it } from 'vitest';
import { resolveApiUrl } from './apiUrl';

describe('resolveApiUrl', () => {
  it('keeps a valid URL and drops trailing slashes', () => {
    expect(resolveApiUrl('http://10.0.2.2:8000')).toBe('http://10.0.2.2:8000');
    expect(resolveApiUrl(' https://api.example.com// ')).toBe(
      'https://api.example.com',
    );
  });

  it('rejects a missing or empty value', () => {
    expect(() => resolveApiUrl(undefined)).toThrow(/is not set/);
    expect(() => resolveApiUrl('   ')).toThrow(/is not set/);
  });

  it('rejects values that are not http(s) URLs', () => {
    expect(() => resolveApiUrl('localhost:8000')).toThrow(/must be http/);
    expect(() => resolveApiUrl('not a url')).toThrow(/not a valid URL/);
    expect(() => resolveApiUrl('ftp://example.com')).toThrow(/must be http/);
  });
});

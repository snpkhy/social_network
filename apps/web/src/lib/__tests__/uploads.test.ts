import { afterEach, describe, expect, it, vi } from 'vitest';

async function loadResolver(apiUrl: string) {
  vi.stubEnv('NEXT_PUBLIC_API_URL', apiUrl);
  vi.resetModules();
  const { resolveUploadUrl } = await import('../uploads');
  return resolveUploadUrl;
}

describe('resolveUploadUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('resolves API upload paths against NEXT_PUBLIC_API_URL', async () => {
    const resolve = await loadResolver('https://api.example.com');
    expect(resolve('/uploads/avatars/u1-1.png')).toBe('https://api.example.com/uploads/avatars/u1-1.png');
    expect(resolve('/uploads/voice/c1/f.bin')).toBe('https://api.example.com/uploads/voice/c1/f.bin');
  });

  it('does not double the slash when the API URL ends with one', async () => {
    const resolve = await loadResolver('http://localhost:8003/');
    expect(resolve('/uploads/media/c1/f.jpg')).toBe('http://localhost:8003/uploads/media/c1/f.jpg');
  });

  it('keeps absolute URLs written before the migration unchanged', async () => {
    const resolve = await loadResolver('https://api.example.com');
    expect(resolve('http://localhost:8000/uploads/media/c1/f.jpg')).toBe('http://localhost:8000/uploads/media/c1/f.jpg');
    expect(resolve('https://cdn.other.example/a.png')).toBe('https://cdn.other.example/a.png');
  });

  it('keeps local previews and other values unchanged', async () => {
    const resolve = await loadResolver('https://api.example.com');
    expect(resolve('blob:http://localhost:3000/123#photo.jpg')).toBe('blob:http://localhost:3000/123#photo.jpg');
    expect(resolve('//evil.example/uploads/x.png')).toBe('//evil.example/uploads/x.png');
    expect(resolve('/auth/logout')).toBe('/auth/logout');
    expect(resolve('')).toBe('');
  });
});

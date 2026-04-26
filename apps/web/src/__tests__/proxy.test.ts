import { beforeEach, describe, expect, it, vi } from 'vitest';
import { proxy } from '../proxy';

const { redirectMock, nextMock } = vi.hoisted(() => ({
  redirectMock: vi.fn((url: URL) => ({
    type: 'redirect',
    url: url.toString(),
  })),
  nextMock: vi.fn(() => ({ type: 'next' })),
}));

vi.mock('next/server', () => ({
  NextResponse: {
    redirect: redirectMock,
    next: nextMock,
  },
}));

function createRequest(
  pathname: string,
  cookies: Record<string, string> = {},
) {
  return {
    cookies: {
      get: (name: string) =>
        cookies[name] ? { value: cookies[name] } : undefined,
    },
    nextUrl: { pathname },
    url: `http://localhost:3001${pathname}`,
  } as any;
}

describe('proxy', () => {
  beforeEach(() => {
    redirectMock.mockClear();
    nextMock.mockClear();
  });

  it('allows protected routes when refresh token is present', () => {
    const result = proxy(
      createRequest('/home', { refresh_token: 'refresh-token' }),
    );

    expect(nextMock).toHaveBeenCalledTimes(1);
    expect(redirectMock).not.toHaveBeenCalled();
    expect(result).toEqual({ type: 'next' });
  });

  it('redirects protected routes when auth cookies are missing', () => {
    const result = proxy(createRequest('/home'));

    expect(redirectMock).toHaveBeenCalledTimes(1);
    expect(nextMock).not.toHaveBeenCalled();

    const redirectUrl = redirectMock.mock.calls[0][0] as URL;
    expect(redirectUrl.pathname).toBe('/auth/login');
    expect(redirectUrl.searchParams.get('redirect')).toBe('/home');
    expect(result).toEqual({
      type: 'redirect',
      url: 'http://localhost:3001/auth/login?redirect=%2Fhome',
    });
  });

  it('allows public routes without cookies', () => {
    const result = proxy(createRequest('/auth/login'));

    expect(nextMock).toHaveBeenCalledTimes(1);
    expect(redirectMock).not.toHaveBeenCalled();
    expect(result).toEqual({ type: 'next' });
  });
});

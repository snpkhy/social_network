import { DEFAULT_COUNTRY_CODE, LocationService } from './location.service';

describe('LocationService', () => {
  let service: LocationService;
  let fetchMock: jest.Mock;

  const ok = (body: unknown) => ({
    ok: true,
    json: () => Promise.resolve(body),
  });
  const notOk = () => ({ ok: false, json: () => Promise.resolve({}) });

  beforeEach(() => {
    service = new LocationService();
    fetchMock = jest.fn();
    global.fetch = fetchMock;
  });

  it('prefers platform country headers without calling the external API', async () => {
    await expect(
      service.detectCountry({
        headers: { 'x-vercel-ip-country': 'PL' },
        refresh: false,
      }),
    ).resolves.toMatchObject({ countryCode: 'PL', detected: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('caches successful lookups by forwarded client IP', async () => {
    fetchMock.mockResolvedValue(ok({ country_code: 'US' }));
    const request = {
      headers: { 'x-forwarded-for': '8.8.8.8, 10.0.0.1', host: 'example.com' },
      refresh: false,
    };

    await service.detectCountry(request);
    await expect(service.detectCountry(request)).resolves.toMatchObject({
      countryCode: 'US',
      detected: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://ipapi.co/8.8.8.8/json/',
      expect.any(Object),
    );
  });

  it('uses the connection address when there are no proxy headers', async () => {
    fetchMock.mockResolvedValue(ok({ country_code: 'DE' }));

    await expect(
      service.detectCountry({
        headers: { host: 'api.example.com' },
        remoteAddress: '::ffff:93.184.216.34',
        refresh: false,
      }),
    ).resolves.toMatchObject({ countryCode: 'DE', detected: true });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://ipapi.co/93.184.216.34/json/',
      expect.any(Object),
    );
  });

  it('falls back to the server IP in local development', async () => {
    fetchMock.mockResolvedValue(ok({ country_code: 'UA' }));

    await expect(
      service.detectCountry({
        headers: { host: 'localhost:8000' },
        remoteAddress: '::1',
        refresh: false,
      }),
    ).resolves.toMatchObject({ countryCode: 'UA', detected: true });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://ipapi.co/json/',
      expect.any(Object),
    );
  });

  it('does not look up a private address on a non-local host', async () => {
    await expect(
      service.detectCountry({
        headers: { host: 'api.example.com' },
        remoteAddress: '10.0.0.5',
        refresh: false,
      }),
    ).resolves.toEqual({
      countryCode: DEFAULT_COUNTRY_CODE,
      detected: false,
      maxAgeSeconds: 300,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('falls back to ipinfo when ipapi fails', async () => {
    fetchMock
      .mockResolvedValueOnce(notOk())
      .mockResolvedValueOnce(ok({ country: 'PL' }));

    await expect(
      service.detectCountry({
        headers: { host: 'localhost:8000' },
        refresh: false,
      }),
    ).resolves.toMatchObject({ countryCode: 'PL', detected: true });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'https://ipinfo.io/json',
      expect.any(Object),
    );
  });

  it('backs off after failed lookups', async () => {
    fetchMock.mockResolvedValue(notOk());
    const request = {
      headers: { 'x-forwarded-for': '8.8.4.4', host: 'example.com' },
      refresh: false,
    };

    await service.detectCountry(request);
    await expect(service.detectCountry(request)).resolves.toMatchObject({
      countryCode: DEFAULT_COUNTRY_CODE,
      detected: false,
    });
    // ipapi + ipinfo for the first request only.
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('ignores values that are not IP addresses', async () => {
    await expect(
      service.detectCountry({
        headers: {
          'x-forwarded-for': ':' + 'ab'.repeat(4000),
          host: 'example.com',
        },
        refresh: false,
      }),
    ).resolves.toMatchObject({ detected: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('treats the Cloudflare unknown-country code as no header', async () => {
    fetchMock.mockResolvedValue(ok({ country_code: 'SE' }));

    await expect(
      service.detectCountry({
        headers: { 'cf-ipcountry': 'XX', 'x-forwarded-for': '8.8.8.8' },
        refresh: false,
      }),
    ).resolves.toMatchObject({ countryCode: 'SE', detected: true });
  });

  it('prefers x-forwarded-for over x-real-ip and the connection address', async () => {
    fetchMock.mockResolvedValue(ok({ country_code: 'US' }));

    await service.detectCountry({
      headers: { 'x-forwarded-for': '8.8.8.8', 'x-real-ip': '1.1.1.1' },
      remoteAddress: '93.184.216.34',
      refresh: false,
    });
    await service.detectCountry({
      headers: { 'x-real-ip': '1.1.1.1' },
      remoteAddress: '93.184.216.34',
      refresh: false,
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://ipapi.co/8.8.8.8/json/',
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'https://ipapi.co/1.1.1.1/json/',
      expect.any(Object),
    );
  });

  it('shares one lookup between parallel requests for the same IP', async () => {
    fetchMock.mockResolvedValue(ok({ country_code: 'US' }));
    const request = {
      headers: { 'x-forwarded-for': '8.8.8.8' },
      refresh: false,
    };

    await Promise.all([
      service.detectCountry(request),
      service.detectCountry(request),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('looks up again on refresh', async () => {
    fetchMock.mockResolvedValue(ok({ country_code: 'US' }));
    const request = {
      headers: { 'x-forwarded-for': '8.8.8.8' },
      refresh: false,
    };

    await service.detectCountry(request);
    await service.detectCountry({ ...request, refresh: true });

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

import { get } from '../../api';
import { SERVER_DATE_URL } from '../constants';
import { getServerTimeZoneMismatch } from '../serverTimeService';

jest.mock('../../api', () => ({
  get: jest.fn(),
}));

// getTimezoneOffset is minutes behind UTC, so UTC+05:30 reports -330.
const browserAt = (utcOffsetMinutes: number): Date => {
  const now = new Date('2026-06-15T10:00:00Z');
  jest.spyOn(now, 'getTimezoneOffset').mockReturnValue(-utcOffsetMinutes);
  return now;
};

describe('serverTimeService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should call /cgi-bin/systemdate, skipping the login redirect', async () => {
    (get as jest.Mock).mockResolvedValue({
      date: '06/15/26 03:30:00 PM IST',
      offset: '+0530',
    });

    await getServerTimeZoneMismatch(browserAt(330));

    expect(SERVER_DATE_URL).toBe('/cgi-bin/systemdate');
    expect(get).toHaveBeenCalledWith(SERVER_DATE_URL, {
      skipAuthRedirect: true,
    });
  });

  it('should resolve with null when the offsets match', async () => {
    (get as jest.Mock).mockResolvedValue({
      date: '06/15/26 03:30:00 PM IST',
      offset: '+0530',
    });

    await expect(getServerTimeZoneMismatch(browserAt(330))).resolves.toBeNull();
  });

  it('should resolve with null for a zero offset on a UTC browser', async () => {
    (get as jest.Mock).mockResolvedValue({ date: 'x', offset: '+0000' });

    await expect(getServerTimeZoneMismatch(browserAt(0))).resolves.toBeNull();
  });

  it('should report the server time and the browser time on a mismatch', async () => {
    (get as jest.Mock).mockResolvedValue({
      date: '06/15/26 03:30:00 PM IST',
      offset: '+0530',
    });
    const now = browserAt(0);

    const result = await getServerTimeZoneMismatch(now);

    expect(result).toEqual({
      serverTime: '06/15/26 03:30:00 PM IST',
      browserTime: expect.stringContaining(now.toLocaleString()),
    });
  });

  it('should name the browser time zone as the legacy login did', async () => {
    (get as jest.Mock).mockResolvedValue({ date: 'x', offset: '+0530' });
    const now = browserAt(0);
    jest
      .spyOn(now, 'toString')
      .mockReturnValue(
        'Mon Jun 15 2026 10:00:00 GMT+0000 (Coordinated Universal Time)',
      );

    const result = await getServerTimeZoneMismatch(now);

    expect(result?.browserTime).toBe(
      `${now.toLocaleString()} Coordinated Universal Time`,
    );
  });

  it('should accept an offset written with a colon', async () => {
    (get as jest.Mock).mockResolvedValue({ date: 'x', offset: '+05:30' });

    await expect(getServerTimeZoneMismatch(browserAt(330))).resolves.toBeNull();
    await expect(
      getServerTimeZoneMismatch(browserAt(0)),
    ).resolves.not.toBeNull();
  });

  it('should handle a negative offset', async () => {
    (get as jest.Mock).mockResolvedValue({ date: 'x', offset: '-0300' });

    await expect(
      getServerTimeZoneMismatch(browserAt(-180)),
    ).resolves.toBeNull();
    await expect(
      getServerTimeZoneMismatch(browserAt(180)),
    ).resolves.not.toBeNull();
  });

  it('should use the current time when none is given', async () => {
    (get as jest.Mock).mockResolvedValue({ date: 'x', offset: '+0000' });

    await expect(getServerTimeZoneMismatch()).resolves.toBeDefined();
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['garbage', 'IST'],
    ['out of format', '530'],
    ['not a string', 530],
  ])('should resolve with null when the offset is %s', async (_, offset) => {
    (get as jest.Mock).mockResolvedValue({ date: 'x', offset });

    await expect(getServerTimeZoneMismatch(browserAt(0))).resolves.toBeNull();
  });

  it('should resolve with null when the body is not JSON, as when the CGI is not executed', async () => {
    (get as jest.Mock).mockResolvedValue(
      '#!/bin/sh\necho "{ \\"offset\\": ..."',
    );

    await expect(getServerTimeZoneMismatch(browserAt(0))).resolves.toBeNull();
  });

  it('should resolve with null when the body is empty or null', async () => {
    (get as jest.Mock).mockResolvedValue(null);

    await expect(getServerTimeZoneMismatch(browserAt(0))).resolves.toBeNull();
  });

  it('should resolve with null when the request fails', async () => {
    (get as jest.Mock).mockRejectedValue(new Error('Network Error'));

    await expect(getServerTimeZoneMismatch(browserAt(0))).resolves.toBeNull();
  });

  it('should report an empty server time when the response has an offset but no date', async () => {
    (get as jest.Mock).mockResolvedValue({ offset: '+0530' });

    const result = await getServerTimeZoneMismatch(browserAt(0));

    expect(result?.serverTime).toBe('');
  });
});

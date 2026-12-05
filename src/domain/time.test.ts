import { afterEach, describe, expect, it } from 'vitest';
import {
  formatDate,
  formatDateTime,
  formatEyebrowDate,
  localDay,
  localDaysBetween,
  localStamp,
  localStampSeconds,
} from './time';

// Local-time constructor: the expectations hold in any time zone because the helpers read local parts.
const moment = new Date(2026, 11, 4, 18, 42, 5);

describe('time helpers', () => {
  it('formatDateTime reads "4 Dec 2026, 18:42"', () => {
    expect(formatDateTime(moment.getTime())).toBe('4 Dec 2026, 18:42');
  });

  it('formatDate reads "4 Dec 2026"', () => {
    expect(formatDate(moment.getTime())).toBe('4 Dec 2026');
  });

  it('formatEyebrowDate reads "Friday 4 Dec"', () => {
    expect(formatEyebrowDate(moment.getTime())).toBe('Friday 4 Dec');
  });

  it('localDay reads "2026-12-04"', () => {
    expect(localDay(moment)).toBe('2026-12-04');
  });

  it('localStamp reads "2026-12-04-1842"', () => {
    expect(localStamp(moment)).toBe('2026-12-04-1842');
  });

  it('localStampSeconds reads "2026-12-04-184205"', () => {
    expect(localStampSeconds(moment)).toBe('2026-12-04-184205');
  });

  it('zero-pads single-digit parts', () => {
    const early = new Date(2026, 0, 5, 3, 7, 9);
    expect(localDay(early)).toBe('2026-01-05');
    expect(localStampSeconds(early)).toBe('2026-01-05-030709');
  });

  it('uses the local calendar day just after local midnight', () => {
    const justAfterMidnight = new Date(2026, 11, 4, 0, 5, 0);
    expect(localDay(justAfterMidnight)).toBe('2026-12-04');
  });
});

describe('localDaysBetween', () => {
  const originalZone = process.env.TZ;

  afterEach(() => {
    if (originalZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = originalZone;
    }
  });

  it('is 0 for the same instant and for two instants on the same local day', () => {
    const t = new Date(2026, 11, 4, 18, 42).getTime();
    expect(localDaysBetween(t, t)).toBe(0);
    expect(
      localDaysBetween(
        new Date(2026, 11, 4, 0, 1).getTime(),
        new Date(2026, 11, 4, 23, 59).getTime(),
      ),
    ).toBe(0);
  });

  it('is 1 from 23:59 to 00:01 the next local day', () => {
    const then = new Date(2026, 11, 3, 23, 59).getTime();
    const now = new Date(2026, 11, 4, 0, 1).getTime();
    expect(localDaysBetween(then, now)).toBe(1);
  });

  it('counts calendar days, not 24-hour blocks, across the spring DST change', () => {
    process.env.TZ = 'Europe/Rome';
    // 2026-03-29 has 23 hours in Europe/Rome.
    const then = new Date(2026, 2, 28, 12, 0).getTime();
    const now = new Date(2026, 2, 30, 12, 0).getTime();
    expect(localDaysBetween(then, now)).toBe(2);
    expect(
      localDaysBetween(
        new Date(2026, 2, 28, 23, 30).getTime(),
        new Date(2026, 2, 29, 23, 30).getTime(),
      ),
    ).toBe(1);
  });

  it('counts calendar days, not 24-hour blocks, across the autumn DST change', () => {
    process.env.TZ = 'Europe/Rome';
    // 2026-10-25 has 25 hours in Europe/Rome.
    const then = new Date(2026, 9, 24, 12, 0).getTime();
    const now = new Date(2026, 9, 26, 12, 0).getTime();
    expect(localDaysBetween(then, now)).toBe(2);
    expect(
      localDaysBetween(
        new Date(2026, 9, 25, 0, 30).getTime(),
        new Date(2026, 9, 26, 0, 30).getTime(),
      ),
    ).toBe(1);
  });
});

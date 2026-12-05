import { describe, expect, it } from 'vitest';
import { bodyweightOnOrBefore, localDateIn } from './bodyweight';

const ENTRIES = [
  { measuredAt: Date.parse('2026-12-03T08:00:00Z'), weightCentikg: 8_240 },
  { measuredAt: Date.parse('2026-11-20T08:00:00Z'), weightCentikg: 8_200 },
];

describe('bodyweightOnOrBefore', () => {
  it('uses the latest entry on or before the session date', () => {
    expect(bodyweightOnOrBefore(ENTRIES, '2026-12-01', 'UTC')).toEqual({
      weightCentikg: 8_200,
      known: true,
      measuredAt: ENTRIES[1]?.measuredAt,
    });
  });

  it('uses the earliest entry for a session older than every entry', () => {
    expect(bodyweightOnOrBefore(ENTRIES, '2026-11-01', 'UTC').weightCentikg).toBe(8_200);
  });

  it('includes an entry dated on the session day', () => {
    expect(bodyweightOnOrBefore(ENTRIES, '2026-12-03', 'UTC').weightCentikg).toBe(8_240);
  });

  it('uses the newest entry for a session after every entry', () => {
    expect(bodyweightOnOrBefore(ENTRIES, '2027-01-15', 'UTC').weightCentikg).toBe(8_240);
  });

  it('is 0 and not known with no entries', () => {
    expect(bodyweightOnOrBefore([], '2026-12-01', 'UTC')).toEqual({
      weightCentikg: 0,
      known: false,
      measuredAt: null,
    });
  });

  it("reads each entry's date in the session's own time zone", () => {
    // 2026-12-04T23:30Z is already 5 Dec in Tokyo, so it is not on or before 4 Dec there.
    const lateEntry = [{ measuredAt: Date.parse('2026-12-04T23:30:00Z'), weightCentikg: 8_300 }];
    const earlier = { measuredAt: Date.parse('2026-12-01T12:00:00Z'), weightCentikg: 8_100 };
    expect(
      bodyweightOnOrBefore([earlier, ...lateEntry], '2026-12-04', 'Asia/Tokyo').weightCentikg,
    ).toBe(8_100);
    expect(
      bodyweightOnOrBefore([earlier, ...lateEntry], '2026-12-04', 'Europe/London').weightCentikg,
    ).toBe(8_300);
  });
});

describe('localDateIn', () => {
  const instant = Date.parse('2026-12-04T23:30:00Z');

  it('is the calendar date in the given zone', () => {
    expect(localDateIn(instant, 'Europe/London')).toBe('2026-12-04');
    expect(localDateIn(instant, 'Asia/Tokyo')).toBe('2026-12-05');
  });

  it('falls back to the device zone for an invalid zone name without throwing', () => {
    expect(() => localDateIn(instant, 'Not/AZone')).not.toThrow();
    expect(localDateIn(instant, 'Not/AZone')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

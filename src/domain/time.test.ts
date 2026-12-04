import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatDateTime,
  formatEyebrowDate,
  localDay,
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

import { describe, expect, it } from 'vitest';
import { relativeDay } from './relative';

describe('relativeDay', () => {
  it.each([
    [0, 'today'],
    [1, 'yesterday'],
    [2, '2 days ago'],
    [13, '13 days ago'],
    [14, '2 weeks ago'],
    [59, '8 weeks ago'],
    [60, '2 months ago'],
    [400, '13 months ago'],
  ])('relativeDay(%i) reads %j', (days, expected) => {
    expect(relativeDay(days)).toBe(expected);
  });

  it('reads "today" for a negative number (clock moved back)', () => {
    expect(relativeDay(-3)).toBe('today');
  });
});

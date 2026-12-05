import { describe, expect, it } from 'vitest';
import { formatSessionClock, sessionDurationSeconds } from './sessionClock';

describe('sessionDurationSeconds', () => {
  it('is whole seconds, floored', () => {
    expect(sessionDurationSeconds(1_000, 1_000)).toBe(0);
    expect(sessionDurationSeconds(0, 59_999)).toBe(59);
    expect(sessionDurationSeconds(0, 3_723_400)).toBe(3723);
  });

  it('is 0 for an end before the start', () => {
    expect(sessionDurationSeconds(5_000, 1_000)).toBe(0);
  });
});

describe('formatSessionClock', () => {
  it('uses m:ss below an hour', () => {
    expect(formatSessionClock(0)).toBe('0:00');
    expect(formatSessionClock(5)).toBe('0:05');
    expect(formatSessionClock(599)).toBe('9:59');
    expect(formatSessionClock(3599)).toBe('59:59');
  });

  it('uses h:mm:ss from an hour on', () => {
    expect(formatSessionClock(3600)).toBe('1:00:00');
    expect(formatSessionClock(3661)).toBe('1:01:01');
    expect(formatSessionClock(36_000)).toBe('10:00:00');
  });

  it('clamps negatives and floors fractions', () => {
    expect(formatSessionClock(-3)).toBe('0:00');
    expect(formatSessionClock(59.9)).toBe('0:59');
  });
});
